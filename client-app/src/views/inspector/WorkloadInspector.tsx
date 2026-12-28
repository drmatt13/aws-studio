import { AgentGatewayBindings } from "../AgentGatewayBindings";
import {
  inspectorHeaderClasses,
  inspectorNoteClasses,
} from "../../inspector-ui";

import type { ReactNode } from "react";
import type {
  ModelEdge,
  ModelRoute,
  ModelTarget,
  ModelWorkflow,
  Placement,
} from "../../../shared/model";
import { gatewaysOf } from "../../../shared/gateways";
import { removalForConnection } from "../../access";
import { drawnAs } from "../../drawn-as";
import { sourceEditBlocked } from "../../editing-state";
import { routeIcon, targetIcon } from "../../icons";
import { targetIssues } from "../../issues";
import { ROLE_LABEL, editorLink } from "../../lookup";
import { useStudio } from "../../studio";
import { buttonClasses } from "../../ui/Button";
import { cx } from "../../ui/classes";
import { Description } from "../Description";
import { TargetDeploymentControls, TargetKind } from "../Deployment";
import { EntityName } from "../EntityName";
import { BooleanField, FieldRow } from "../FieldRow";
import { HttpRoutes } from "../HttpRoutes";
import { IssueNotice } from "../IssueNotice";
import { CustomResourceTrigger } from "../CustomResourceTrigger";
import { DottedName, FormGroup, InspectorDisclosure, InspectorFact, InspectorFacts, InspectorKind, InspectorSection } from "../InspectorUI";
import { LambdaGatewayBindings } from "../LambdaGatewayBindings";
import { PlacementControl, placementEditable } from "../NetworkControls";
import { RouteStatus } from "../RouteStatus";
import { OwnershipStatus } from "../ResourceStatus";
import { Ownership } from "../Ownership";
import { ResourceLogs } from "../ResourceLogs";
import { InputRequirementControls } from "../RequiredInputs";
import { Tags } from "../Tags";
import { Triggers } from "../Triggers";
import { ImplementationRepair, WorkloadRemoval, WorkloadSources } from "../WorkloadActions";
import { WorkloadPermissions, WorkloadConfigurationAccess } from "../WorkloadPermissions";
import { Written } from "../Written";
import { Relations } from "./InspectorRelations";

/**
 * What a placement means for egress. Beside its own selects the VPC and subnet are already in
 * view, so they are restated only for a read-only placement or, as the saved placement, while a
 * different one is staged.
 */
function PlacementNotes({
  placement,
  restate,
}: {
  readonly placement: Placement;
  readonly restate: "never" | "plain" | "saved";
}) {
  const prefix = restate === "saved" ? "Saved placement: " : "";
  if (placement.kind !== "vpc")
    return (
      <p className={inspectorNoteClasses}>
        {prefix}
        {placement.reason}
      </p>
    );
  const out = [placement.egress.ipv4 ? "IPv4" : null, placement.egress.ipv6 ? "IPv6" : null].filter(
    Boolean,
  );
  return (
    <>
      <p className={inspectorNoteClasses}>
        {restate === "never"
          ? placement.reason
          : `${prefix}VPC ${placement.networkId}, ${placement.subnet} subnet. ${placement.reason}`}
      </p>
      <p className={inspectorNoteClasses}>
        {out.length > 0
          ? `Outbound ${out.join(" and ")} traffic leaves this subnet.`
          : "Nothing leaves this subnet except through the network's endpoints."}
        {placement.dualStack ? " The workload calls AWS dual-stack endpoints." : ""}
      </p>
    </>
  );
}

function ProductionPlacement({ target, embedded = false, className }: { readonly target: ModelTarget; readonly embedded?: boolean; readonly className?: string }) {
  const { draft } = useStudio();
  const compute = target.compute;
  return (
    <InspectorDisclosure title="Production placement" embedded={embedded} className={className} status={draft.placement(target.ref) ? "modified" : undefined}>
      {placementEditable(target) ? (
        <PlacementControl
          target={target}
          help={
            <PlacementNotes
              placement={target.placement}
              restate={draft.placement(target.ref) ? "saved" : "never"}
            />
          }
        />
      ) : (
        <div className="grid gap-1">
          <PlacementNotes placement={target.placement} restate="plain" />
        </div>
      )}
      {compute.kind === "container" ? (
        <p className={cx(inspectorNoteClasses, "mt-3")}>
          {compute.cpu} CPU units, {compute.memoryMiB} MiB, {compute.architecture}
          {compute.port ? `, port ${compute.port}` : ""}.
        </p>
      ) : null}
    </InspectorDisclosure>
  );
}

function ApiAuthControl({ target }: { readonly target: ModelTarget }) {
  const { snapshot, model } = useStudio();
  const fact = model.fields[target.ref]?.find((fact) => fact.field === "http.auth");
  if (!fact) return null;
  return (
    <BooleanField
      target={target}
      fact={fact}
      editability={snapshot.source.editability[target.ref]?.[fact.field]}
      description="Uses the API's Cognito user pool to admit signed-in callers. Handler-side token checks still apply."
    />
  );
}

function LocalReplayControl({ target }: { readonly target: ModelTarget }) {
  const { snapshot, model } = useStudio();
  const fact = model.fields[target.ref]?.find((fact) => fact.field === "events.localReplay");
  if (!fact) return null;
  return (
    <BooleanField
      target={target}
      fact={fact}
      editability={snapshot.source.editability[target.ref]?.[fact.field]}
      description="Captures AWS invocations in development through DevLambdaReplayStack and replays them against the local handler. Production runs the handler in AWS. Review Changes updates the config and handler wrapper together."
    />
  );
}

interface StepNode {
  readonly kind: string;
  readonly id: string;
  readonly invokes?: string;
  readonly target?: string;
  readonly operation?: string;
  readonly completion?: string;
  readonly reference?: { readonly kind: string; readonly id: string };
  readonly steps?: readonly StepNode[];
  readonly branches?: readonly StepNode[];
  readonly names?: readonly string[];
  readonly rules?: readonly { readonly then: StepNode }[];
  readonly otherwise?: StepNode;
  readonly body?: StepNode;
  readonly handler?: StepNode;
  readonly maxConcurrency?: number;
  readonly policy?: { readonly retries: number };
  readonly error?: string;
}

function children(node: StepNode): readonly StepNode[] {
  return [
    ...(node.steps ?? []),
    ...(node.branches ?? []),
    ...(node.rules?.map((rule) => rule.then) ?? []),
    ...(node.otherwise ? [node.otherwise] : []),
    ...(node.body ? [node.body] : []),
    ...(node.handler ? [node.handler] : []),
  ];
}

function detail(node: StepNode): string {
  switch (node.kind) {
    case "invocation":
      return `${node.invokes}:${node.target}${node.completion === "callback" ? ", waits for a callback" : ""}`;
    case "integration":
      return `${node.reference?.kind}:${node.reference?.id} ${node.operation}`;
    case "map":
      return `up to ${node.maxConcurrency} at once`;
    case "parallel":
      return node.names ? node.names.join(", ") : `${node.branches?.length ?? 0} branches`;
    case "retry":
      return `${node.policy?.retries} retries`;
    case "fail":
      return node.error ?? "";
    default:
      return "";
  }
}

function Steps(props: { readonly workflow: ModelWorkflow }) {
  const rows: { depth: number; node: StepNode }[] = [];
  const visit = (node: StepNode, depth: number) => {
    rows.push({ depth, node });
    for (const child of children(node)) visit(child, depth + 1);
  };
  visit(props.workflow.root as StepNode, 0);
  return (
    <InspectorDisclosure title="Steps">
      <ul className="list-none m-0 p-0 text-caption" data-slot="steps">
        {rows.map(({ depth, node }) => (
          <li className="py-0.5 px-0" key={node.id} style={{ paddingLeft: depth * 14 }}>
            <code>{props.workflow.names[node.id] ?? node.id}</code>{" "}
            <span className="text-graphite" data-slot="step-kind">
              {detail(node)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-0 mb-2 text-caption text-graphite">
        State names are what the local runner's history and Step Functions call each step.
      </p>
    </InspectorDisclosure>
  );
}

export function TargetView(props: { readonly target: ModelTarget }) {
  const { snapshot, model, draft, draftState } = useStudio();
  const { target } = props;
  const facts = model.fields[target.ref] ?? [];
  const editability = snapshot.source.editability[target.ref] ?? {};
  const workflow = model.workflows.find((candidate) => candidate.ref === target.ref);
  const compute = target.compute;
  const buildFields = new Set([
    "lambda.architecture",
    "lambda.packaging",
    "lambda.runtime",
    "lambda.bundling.minify",
    "lambda.bundling.sourceMap",
  ]);
  const settingOrder = ["lambda.memorySize", "lambda.timeoutSeconds", "lambda.logRetentionDays", "lambda.reservedConcurrentExecutions", "lambda.provisionedConcurrentExecutions"];
  const trigger = facts.find(fact => fact.field === "trigger");
  const runsOnce = trigger !== undefined && draft.effective(target.ref, trigger) === "manual";
  // Deployments never call a run-once function. Keep a switch that is still on reachable, because it blocks saving.
  const hookFacts = facts.filter(fact => fact.field.startsWith("productionHooks."));
  const productionHooks = runsOnce && !hookFacts.some(fact => draft.effective(target.ref, fact) === true) ? [] : hookFacts;
  const settings = facts
    .filter(
      (fact) =>
        !buildFields.has(fact.field) &&
        !fact.field.endsWith("subnet") &&
        fact.field !== "deploy" &&
        fact.field !== "trigger" &&
        fact.field !== "http.auth" &&
        !fact.field.startsWith("productionHooks.") &&
        fact.field !== "events.localReplay",
    )
    .sort(
      (a, b) =>
        (settingOrder.indexOf(a.field) < 0 ? 99 : settingOrder.indexOf(a.field)) -
        (settingOrder.indexOf(b.field) < 0 ? 99 : settingOrder.indexOf(b.field)),
    );
  const routes = target.kind === "lambda" ? model.routes.filter(route => route.target === target.ref) : [];
  const routeIds = new Set(routes.map(route => route.id));
  const hasHttpSettings = routes.some(route => route.kind === "http") || facts.some((fact) => fact.field === "http.auth");
  const toolGateways = target.role === "tool"
    ? new Set<string>(gatewaysOf(model).filter(gateway => gateway.protocol === "agentcore" && gateway.tools.includes(target.id)).map(gateway => gateway.id))
    : undefined;
  const hasReplay = facts.some((fact) => fact.field === "events.localReplay");
  const settingChanges = draftState.entries.filter(
    (entry) => (entry.kind === "field" && entry.intent.target === target.ref) ||
      (entry.kind === "operation" && entry.operation.kind === "deploy" && entry.operation.target === target.ref) ||
      (entry.kind === "route" && routeIds.has(entry.route)) ||
      (entry.kind === "placement" && entry.edit.target === target.ref) ||
      (entry.kind === "gatewayConfiguration" && (
        entry.operation.kind === "agentGateways" && entry.operation.target === target.ref
          || entry.operation.kind === "removeGatewayRoute" && routeIds.has(entry.operation.route)
          || entry.operation.kind === "gatewayTools" && toolGateways && (toolGateways.has(entry.operation.gateway) || entry.operation.tools.includes(target.id))
      )),
  );
  const buildChanges = draftState.entries.filter((entry) => entry.kind === "field" && entry.intent.target === target.ref && buildFields.has(entry.intent.field));
  return (
    <>
      <header className={inspectorHeaderClasses}>
        <TargetKind target={target}>{ROLE_LABEL[target.role]}</TargetKind>
        <EntityName
          entity={target.ref}
          fallback={target.title}
          icon={targetIcon(target)}
          reference={target.ref}
        />
        <OwnershipStatus entity={target.ref} />
        <WorkloadSources target={target} />
        <IssueNotice issues={targetIssues(target, model.diagnostics)} />
        <ImplementationRepair target={target} />
      </header>
      <Description entity={target.ref} />
      <Tags entity={target.ref} />
      <Ownership entity={target.ref} />
      <ResourceLogs selected={target.ref} />
      <WorkloadPermissions key={`permissions:${target.ref}`} target={target} />
      <InspectorDisclosure
        title="Settings"
        status={settingChanges.length
          ? settingChanges.some((entry) => entry.error) || draft.concurrencyError(target.ref)
            ? "invalid" : "modified"
          : undefined}
      >
        <TargetDeploymentControls target={target} />
        {trigger ? <CustomResourceTrigger key={target.ref} target={target} fact={trigger} editability={editability.trigger} /> : null}
        {productionHooks.length ? (
          <FormGroup title="Production stack hooks">
            <div className="min-w-0">
              {productionHooks.map(fact => (
                <FieldRow key={fact.field} target={target} fact={fact} editability={editability[fact.field]} />
              ))}
              {!target.lanes.prod ? <p className={inspectorNoteClasses}>Hooks are inactive while this function is disabled for production.</p> : null}
            </div>
          </FormGroup>
        ) : null}
        {target.kind === "agent" ? <FormGroup title="AgentCore gateways"><AgentGatewayBindings target={target} /></FormGroup> : null}
        {target.kind === "lambda" ? <LambdaGatewayBindings target={target} /> : null}
        {hasHttpSettings ? (
          <FormGroup title="HTTP routing and access">
            <div className="min-w-0">
              <HttpRoutes target={target} embedded />
              <ApiAuthControl target={target} />
            </div>
          </FormGroup>
        ) : null}
        {settings.length ? (
          <FormGroup title="Runtime and capacity">
            <div className="min-w-0">
              {settings.map((fact) => (
                <FieldRow
                  key={fact.field}
                  target={target}
                  fact={fact}
                  editability={editability[fact.field]}
                />
              ))}
            </div>
          </FormGroup>
        ) : null}
        {hasReplay ? (
          <FormGroup title="Development">
            <div className="min-w-0"><LocalReplayControl target={target} /></div>
          </FormGroup>
        ) : null}
        {compute.kind === "lambda" ? (
            <InspectorDisclosure
              title="Build and runtime"
              embedded
              className={advancedGroupClasses}
              status={buildChanges.length ? buildChanges.some((entry) => entry.error) ? "invalid" : "modified" : undefined}
            >
              {/* Read-only build facts share the header's label column, then the editable fields. */}
              <InspectorFacts className="mb-3" data-slot="lambda-build">
                <InspectorFact label="Implementation">
                  {compute.implementation === "container"
                    ? "Container image"
                    : compute.implementation === "python"
                      ? "Python"
                      : "TypeScript"}
                </InspectorFact>
                <InspectorFact label="Handler">
                  <code>{compute.packaging === "container" ? "Dockerfile CMD" : compute.handler}</code>
                </InspectorFact>
                {compute.packaging === "container" ? (
                  <InspectorFact label="Runtime">Defined by the Dockerfile</InspectorFact>
                ) : null}
              </InspectorFacts>
              {facts
                .filter((fact) => buildFields.has(fact.field) && !fact.field.endsWith("subnet"))
                .map((fact) => (
                  <FieldRow
                    key={fact.field}
                    target={target}
                    fact={fact}
                    editability={editability[fact.field]}
                  />
                ))}
            </InspectorDisclosure>
          ) : null}
        <ProductionPlacement target={target} embedded className={advancedGroupClasses} />
      </InspectorDisclosure>
      {target.role === "event" ? <Triggers key={`triggers:${target.ref}`} target={target} /> : null}
      {workflow ? <Steps workflow={workflow} /> : null}
      <Relations id={target.ref} />
      {target.kind !== "workflow" || target.requirementRules?.length ? (
        <TargetEnvironment target={target} />
      ) : null}
      <WorkloadRemoval key={target.ref} target={target} />
    </>
  );
}

function EnvironmentBindingAction({
  target,
  edge,
  name,
  grouped = false,
}: {
  readonly target: ModelTarget;
  readonly edge?: ModelEdge;
  readonly name: string;
  readonly grouped?: boolean;
}) {
  const { snapshot, model, draft, draftState, live } = useStudio();
  const remove = edge && removalForConnection(target, edge, model, snapshot.source);
  const pending =
    remove &&
    draftState.entries.find(
      (entry) =>
        entry.kind === "operation" &&
        entry.operation.kind === "connection" &&
        !entry.operation.enabled &&
        entry.operation.target === target.ref &&
        entry.operation.connection === remove.connection &&
        entry.operation.destination === remove.destination &&
        entry.operation.variable === remove.variable,
    );
  const source =
    edge?.bindingSetting?.source ?? edge?.source ?? snapshot.source.entities[target.ref]?.value;
  const disabled = sourceEditBlocked({ draftState, draft, model, live });
  if (!remove)
    return source ? (
      <a
        className={cx(buttonClasses({ variant: "link" }), "text-caption")}
        href={editorLink(snapshot.repositoryRoot, source)}
      >
        Open declaration
      </a>
    ) : null;
  return (
    <span className="flex flex-wrap items-center gap-3" data-slot="access-actions">
      {pending ? (
        <>
          <span className="text-caption text-graphite">Removal staged</span>
          <button
            className={cx(buttonClasses({ variant: "link" }), "text-caption")}
            disabled={disabled}
            onClick={() => draft.discardOperation(pending.key)}
            aria-label={`Undo removal of ${name}`}
          >
            Undo removal
          </button>
        </>
      ) : (
        <button
          className={cx(buttonClasses({ variant: "link" }), "text-caption")}
          disabled={disabled}
          onClick={() => draft.stageOperation(remove)}
          aria-label={grouped ? "Remove identifiers for the user pool" : `Remove mapping for ${name}`}
        >
          Remove{grouped ? " identifiers" : " mapping"}
        </button>
      )}
    </span>
  );
}

function TargetEnvironment({ target }: { readonly target: ModelTarget }) {
  const { model, snapshot, draftState } = useStudio();
  const changes = draftState.entries.filter(entry => entry.kind === "resource" && entry.form.requirements[target.ref] !== undefined);
  const counterpart = snapshot.models[model.mode === "dev" ? "prod" : "dev"].targets.find(item => item.ref === target.ref);
  const environment = [...new Map([...(counterpart?.environment ?? []), ...target.environment].map(entry => [entry.name, entry])).values()];
  const secrets = [...new Map([...(counterpart?.secrets ?? []), ...target.secrets].map(entry => [entry.name, entry])).values()];
  const mapped = new Set([...environment.flatMap(entry => entry.value.kind === "reference" ? [entry.value.resource] : []), ...secrets.map(entry => entry.resource)]);
  const requirementsOnly = [...new Set([...(target.requirementRules ?? []), ...(counterpart?.requirementRules ?? [])].flatMap(rule => rule.require))].filter(id => !mapped.has(id));
  const edges = model.edges.filter((edge) => edge.from === target.ref);
  const pool = target.environment.filter((entry) => entry.via === "userPool");
  const poolEdges = edges.filter(
    (edge) =>
      edge.relation === "env" &&
      pool.some(
        (entry) =>
          entry.name === edge.label &&
          entry.value.kind === "reference" &&
          entry.value.resource === edge.to,
      ),
  );
  const poolEdge =
    poolEdges.find(
      (edge) =>
        removalForConnection(target, edge, model, snapshot.source)?.connection === "userPool",
    ) ?? poolEdges[0];
  return (
    <InspectorDisclosure
      title="Configuration and inputs"
      count={environment.length + secrets.length + requirementsOnly.length}
      status={changes.length ? changes.some(entry => entry.error) ? "invalid" : "modified" : undefined}
      contentClassName="grid min-w-0 gap-3"
    >
      <WorkloadConfigurationAccess target={target} />
      {/* An empty list takes no space, so the access block above it ends the disclosure. */}
      <div className="text-caption grid grid-cols-[minmax(0,1fr)] gap-0 empty:hidden" data-slot="env">
        {pool.length ? (
          <div className={envRowClasses} data-slot="env-row">
            <strong className="font-medium">User-pool identifiers</strong>
            {pool.map((entry) => (
              <div key={entry.name} className="grid min-w-0 gap-0.5">
                <code className="wrap-anywhere">{entry.name}</code>
                <code className="text-graphite wrap-anywhere">
                  <DottedName>
                    {entry.value.kind === "reference"
                      ? entry.value.display
                      : JSON.stringify(entry.value.value)}
                  </DottedName>
                </code>
              </div>
            ))}
            <EnvironmentBindingAction
              target={target}
              edge={poolEdge}
              name="User-pool identifiers"
              grouped
            />
          </div>
        ) : null}
        {environment
          .filter((entry) => entry.via !== "userPool")
          .map((entry) => {
            const edge = edges.find(
              (edge) =>
                edge.relation === "env" &&
                edge.label === entry.name &&
                entry.value.kind === "reference" &&
                edge.to === entry.value.resource,
            );
            return (
              <EnvRow
                key={entry.name}
                name={entry.name}
                requirement={entry.value.kind === "reference" ? <InputRequirementControls target={target} resourceId={entry.value.resource} /> : undefined}
                value={
                  entry.value.kind === "literal"
                    ? JSON.stringify(entry.value.value)
                    : entry.value.display
                }
                action={
                  entry.via === "agentcore" ? <span className="text-caption text-graphite">Generated by the framework from selected gateways.</span> : entry.value.kind === "reference" ? (
                    <EnvironmentBindingAction target={target} edge={edge} name={entry.name} />
                  ) : undefined
                }
              />
            );
          })}
        {secrets.map((secret) => (
          <EnvRow
            key={secret.name}
            name={secret.name}
            requirement={<InputRequirementControls target={target} resourceId={secret.resource} />}
            value={`${secret.display}, at startup`}
            action={
              <EnvironmentBindingAction
                target={target}
                edge={edges.find(
                  (edge) =>
                    edge.relation === "secret" &&
                    edge.label === secret.name &&
                    edge.to === secret.resource,
                )}
                name={secret.name}
              />
            }
          />
        ))}
        {requirementsOnly.map(id => <EnvRow key={id} name={id.slice("resource:".length)} value="Required input" requirement={<InputRequirementControls target={target} resourceId={id} />} />)}
      </div>
    </InspectorDisclosure>
  );
}

/**
 * Settings' advanced groups are rows of one ruled list that closes the disclosure: 16 px and a rule
 * after the settings above, a rule between the groups, and no rule when a group opens Settings.
 * As direct children, the last group ends Settings with the disclosure rhythm (8 px closed).
 */
const advancedGroupClasses =
  "mt-4 border-t border-rule first:mt-0 first:border-t-0 [[data-inspector-disclosure]+&]:mt-0";

const envRowClasses =
  "grid min-w-0 justify-items-start gap-1 border-b border-rule py-2.5 first:pt-0 last:border-b-0 last:pb-0";

function EnvRow(props: {
  readonly name: string;
  readonly value: string;
  readonly action?: ReactNode;
  readonly requirement?: ReactNode;
}) {
  return (
    <div className={envRowClasses} data-slot="env-row">
      <code className="font-medium wrap-anywhere">{props.name}</code>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-graphite">
        <code className="min-w-0 wrap-anywhere">
          <DottedName>{props.value}</DottedName>
        </code>
        {props.action}
      </span>
      {props.requirement}
    </div>
  );
}

const routeKind = (route: ModelRoute) =>
  route.kind === "http"
    ? "HTTP route"
    : route.kind === "service"
      ? "Service mount"
      : route.kind === "webSocket"
        ? "WebSocket route key"
        : "Agent route";

export function RouteView(props: { readonly route: ModelRoute }) {
  const { snapshot, index, model, select, draft, draftState } = useStudio();
  const { route } = props;
  const target = index.targets.get(route.target);
  const auth = target && model.fields[target.ref]?.find((fact) => fact.field === "http.auth");
  const authChange = target && auth ? draft.field(target.ref, auth) : undefined;
  const authenticated = target && auth ? draft.effective(target.ref, auth) === true : route.auth;
  const deploymentChanges = target ? draftState.entries.filter(entry =>
    (entry.kind === "operation" && entry.operation.kind === "deploy" && entry.operation.target === target.ref) ||
    (entry.kind === "field" && entry.intent.target === target.ref && entry.intent.field === "deploy")
  ) : [];
  const settingChanges = [...deploymentChanges, ...(authChange ? [authChange] : [])];
  return (
    <>
      <header className={inspectorHeaderClasses}>
        {target ? (
          <TargetKind target={target} route={route}>{routeKind(route)}</TargetKind>
        ) : (
          <InspectorKind>{routeKind(route)}</InspectorKind>
        )}
        <EntityName
          entity={route.id}
          fallback={route.browserPath ?? route.path}
          icon={routeIcon(route)}
          reference={route.origin}
        />
        <RouteStatus route={route} />
        <Written
          placement="header"
          location={snapshot.source.entities[route.id]?.key}
          label="Declared in"
        />
      </header>
      <Description entity={route.id} />
      <Tags entity={target?.ref ?? route.id} route />
      <Ownership entity={route.id} />
      {/* What serves the route and which requests it answers read as facts on the header's
          label column; access and path guidance follow as supporting notes. */}
      <InspectorSection title="Routing" data-slot="route-routing" contentClassName="grid min-w-0 gap-3">
        <InspectorFacts>
          <InspectorFact label="Served by">
            <button
              className={buttonClasses({ variant: "link" })}
              onClick={() => select(drawnAs(model)[route.id])}
            >
              {route.kind === "agent"
                ? (index.targets.get(route.target)?.id ?? route.target)
                : route.kind === "webSocket"
                  ? "WebSocket API"
                  : "HTTP API"}
            </button>
          </InspectorFact>
          {route.methods ? (
            <InspectorFact label="Methods">
              {route.methods === "*" ? "Every method" : route.methods.join(", ")}
            </InspectorFact>
          ) : null}
        </InspectorFacts>
        <div className="grid min-w-0 gap-2">
          <p className={inspectorNoteClasses}>
            {authenticated
              ? route.kind === "webSocket"
                ? "The $connect authorizer admits the connection."
                : "The gateway admits signed-in users only. The handler still checks the user itself if it needs one."
              : "Open to any caller."}
          </p>
          <p className={inspectorNoteClasses}>
            The public path keeps its existing deployment target. Update application call sites and
            external callers that use the old path separately.
          </p>
        </div>
      </InspectorSection>
      <ResourceLogs selected={route.id} />
      {target ? (
        <InspectorDisclosure title="Settings" status={settingChanges.length ? settingChanges.some(entry => entry.error) ? "invalid" : "modified" : undefined}>
          <TargetDeploymentControls target={target} route />
          {(route.kind === "http" || route.kind === "service") && auth ? <FormGroup title="HTTP access"><ApiAuthControl target={target} /></FormGroup> : null}
        </InspectorDisclosure>
      ) : null}
      <Relations id={route.id} />
      {target ? <TargetEnvironment target={target} /> : null}
    </>
  );
}
