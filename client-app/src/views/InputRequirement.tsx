import {
  inspectorActionGroupClasses,
  inspectorSectionClasses,
  inspectorTitleClasses,
  inspectorHeaderClasses,
} from "../inspector-ui";

import { InspectorKind, InspectorSummary } from "./InspectorUI";
import { buttonClasses } from "../ui/Button";
import { cx } from "../ui/classes";
import type { InputRequirement } from "../../shared/deployment-inputs";
import type { Mode, ModelEdge, ModelResource } from "../../shared/model";
import { editorLink, endpointLabel, indexModel, titleOf } from "../lookup";
import { useStudio } from "../studio";
import { openEnvironmentVariable } from "../environment-variable-link";
import { Written } from "./Written";
import { connectionDisabledEndpoints, type Availability } from "../deployment";
import { edgeAvailability } from "../connections";
import { connectionDescriptionId } from "../../shared/descriptions";
import { Description } from "./Description";
import { connectionTitle, presentRelationship, REQUIRED_MISSING } from "../connection-presentation";
import { deploymentReadinessIssues, requirementIssue } from "../issues";
import { noticeClasses } from "../ui/Surface";
import { AuthorizationDetails } from "./Authorization";
import { IssueNotice } from "./IssueNotice";

/** A missing value is an issue in the shared notice; a satisfied requirement is a neutral note. */
export function RequirementNotice({
  requirement,
  input,
  className = "my-2.5",
}: {
  requirement?: InputRequirement;
  /** The resource the requirement names. */
  input?: ModelResource;
  /** Placement only; a gap container passes an empty string. */
  className?: string;
}) {
  if (!requirement?.required) return null;
  const issue = requirementIssue(requirement, input);
  if (issue) return <IssueNotice issues={[issue]} className={className} />;
  return (
    <div className={noticeClasses({ tone: "neutral", className })} role="note" data-slot="input-requirement">
      <strong>Required input</strong>
      <p className="mt-1 mb-0 text-caption">
        <code>{requirement.name}</code> is required for{" "}
        {requirement.mode === "dev" ? "Development" : "Production"}.
        {requirement.status === "default"
          ? " A declaration default currently supplies it."
          : requirement.status === "unknown"
            ? " Its value could not be checked. Fix the configuration or file read error first."
            : ` Supplied by ${requirement.file}.`}
      </p>
      {requirement.reasons.map((reason) => (
        <p className="mt-1 mb-0 text-caption text-graphite" key={reason}>
          {reason}
        </p>
      ))}
    </div>
  );
}

/** The two places that can set a requirement's value, one press away from the message that names them. */
export function RequirementActions({ requirement, input }: { readonly requirement: InputRequirement; readonly input?: ModelResource }) {
  const { select, mode, setMode, draft } = useStudio();
  return (
    <div className="flex flex-wrap items-center gap-2 empty:hidden" data-slot="resource-actions">
      <button
        className={buttonClasses({ variant: "quiet" })}
        onClick={() => openEnvironmentVariable(select, requirement.mode, requirement.name)}
      >
        Edit .env.{requirement.mode}
      </button>
      <button
        className={buttonClasses({ variant: "quiet" })}
        onClick={() => draft.requestNavigation(() => {
          if (mode !== requirement.mode) setMode(requirement.mode);
          select(requirement.resource);
        })}
      >
        {input?.kind === "secret" ? "Open secret settings" : "Open parameter settings"}
      </button>
    </div>
  );
}

/** Source-line labels in the header's vocabulary ("Declared in", "Cataloged in"), never raw roles. */
const EVIDENCE_LABELS = {
  declared: "Declared in",
  derived: "Derived from",
  field: "Field in",
  assigned: "Assigned in",
  linked: "Linked in",
  catalog: "Cataloged in",
  wired: "Wired in",
} as const;

/** From and To, omitting an end the surrounding heading already names (a bundle member's shared endpoint). */
export function ConnectionEndpoints({
  from,
  to,
  except,
  compact = false,
}: {
  readonly from: string;
  readonly to: string;
  readonly compact?: boolean;
  readonly except?: { readonly from: string; readonly to: string };
}) {
  const { index, select } = useStudio();
  const rows = (
    [
      ["From", from],
      ["To", to],
    ] as const
  ).filter(([direction, id]) => except?.[direction === "From" ? "from" : "to"] !== id);
  if (!rows.length) return null;
  // Header facts: the shared 88 px label column and 24 px caption pitch of `InspectorFacts`,
  // with each pair kept in its own row element.
  return (
    <dl
      className={cx(
        "mx-0 grid grid-cols-[88px_minmax(0,1fr)] items-baseline gap-x-3 text-caption text-graphite",
        compact ? "my-0" : "mt-1 mb-0",
      )}
      data-slot="connection-endpoints"
    >
      {rows.map(([direction, id]) => (
        <div className="col-span-2 grid grid-cols-subgrid items-baseline" key={direction}>
          <dt className="min-w-0 wrap-anywhere">{direction}</dt>
          <dd className="m-0 flex min-h-6 min-w-0 items-center text-ink">
            <button className={buttonClasses({ variant: "link", className: "wrap-anywhere" })} onClick={() => select(id)}>
              {endpointLabel(index, id)}
            </button>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ConnectionView({
  edge,
  onlyIn,
  availability,
}: {
  edge: ModelEdge;
  onlyIn?: Mode;
  availability?: Availability;
}) {
  const { snapshot, index } = useStudio();
  return (
    <>
      <header className={inspectorHeaderClasses} data-slot="connection-header">
        <InspectorKind
          environments={{ availability: availability ?? edgeAvailability(edge, snapshot.models) }}
        >
          {edge.inputRequirement ? "Input connection" : "Connection"}
        </InspectorKind>
        <h2 className={inspectorTitleClasses}>{connectionTitle(edge, index)}</h2>
        <ConnectionEndpoints from={edge.from} to={edge.to} />
        <RequirementIssue requirement={edge.inputRequirement} input={index.resources.get(edge.inputRequirement?.resource ?? "")} />
        <IssueNotice issues={deploymentReadinessIssues(edge.readinessIssues)} />
      </header>
      <Description entity={connectionDescriptionId(edge)} connection />
      <section
        className={cx(
          inspectorSectionClasses,
          "has-[>[data-slot=connection-details]:empty]:hidden",
        )}
      >
        <ConnectionDetails edge={edge} onlyIn={onlyIn} description={false} issue={false} />
      </section>
    </>
  );
}

/** A connection's own issue, as the last element of its header; nothing when its requirement is met. */
function RequirementIssue({ requirement, input }: { readonly requirement?: InputRequirement; readonly input?: ModelResource }) {
  const issue = requirementIssue(requirement, input);
  return issue ? <IssueNotice issues={[issue]} /> : null;
}

/**
 * A bundled connection row leads with its own description and issue; a lone connection's sit
 * under and in the header instead (`description` and `issue` false).
 */
export function ConnectionDetails({
  edge,
  onlyIn,
  description = true,
  issue = true,
  compact = false,
  contextMode,
}: {
  edge: ModelEdge;
  onlyIn?: Mode;
  description?: boolean;
  issue?: boolean;
  compact?: boolean;
  contextMode?: Mode;
}) {
  const { index: currentIndex, select, snapshot, mode: currentMode, draft } = useStudio();
  const mode = contextMode ?? currentMode;
  const index = contextMode && contextMode !== currentMode ? indexModel(snapshot.models[contextMode]) : currentIndex;
  const descriptionId = connectionDescriptionId(edge);
  const requirement = edge.inputRequirement;
  const resource = requirement
    ? snapshot.models[requirement.mode].resources.find((item) => item.id === requirement.resource)
    : undefined;
  const disabledEndpoints = connectionDisabledEndpoints(index, mode, edge);
  const disabled = onlyIn !== undefined || disabledEndpoints.length > 0;
  const environment = mode === "dev" ? "Development" : "Production";
  const presentation = presentRelationship(edge, index);
  const lines = presentation.lines.filter((line) => !requirement || line !== REQUIRED_MISSING);
  // One 12 px rhythm between every block; no block brings its own margin.
  return (
    <div className="grid min-w-0 gap-3" data-slot="connection-details">
      {description ? (
        <details
          className="min-w-0"
          key={descriptionId}
          data-slot="connection-description"
        >
          <InspectorSummary className="cursor-pointer text-caption text-graphite">
            {draft.description(descriptionId).trim() ? "Description" : "Add description"}
          </InspectorSummary>
          <Description entity={descriptionId} connection inline />
        </details>
      ) : null}
      {disabled ? (
        <div
          className="px-3 py-2.5 border border-rule border-l-[3px] border-l-faint rounded-md bg-[light-dark(var(--field),rgba(141,159,183,.06))] text-caption"
          role="note"
          aria-label="Connection deployment status"
          data-slot="connection-availability"
        >
          <strong className="inline-block text-graphite">Disabled in {environment}</strong>
          {onlyIn ? (
            <p className="my-1.5">
              This connection exists only in {onlyIn === "dev" ? "Development" : "Production"}.
            </p>
          ) : null}
          {disabledEndpoints.length ? (
            <>
              <p className="my-1.5">Both endpoints must be enabled in this environment.</p>
              <ul className="mt-1.5 mb-0 pl-4.5">
                {disabledEndpoints.map((id) => (
                  <li key={id}>
                    <button
                      className={buttonClasses({ variant: "link" })}
                      onClick={() => select(id)}
                    >
                      {titleOf(index, id)}
                    </button>{" "}
                    is not enabled in {environment}.
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
      {issue || !requirementIssue(requirement) ? <RequirementNotice requirement={requirement} input={resource} className="" /> : null}
      {lines.length ? (
        <div className="grid gap-2">
          {lines.map((line) => (
            <p className="m-0 text-caption" key={line}>
              {line}
            </p>
          ))}
        </div>
      ) : null}
      {edge.authorization ? (
        <details className="min-w-0" data-slot="connection-authorization">
          <InspectorSummary className="cursor-pointer text-caption text-graphite">
            Permissions
          </InspectorSummary>
          <AuthorizationDetails authorization={edge.authorization} />
        </details>
      ) : null}
      {requirement && !requirement.required ? (
        <p className="m-0 text-caption text-graphite">
          Optional in this environment.
          {requirement.status === "default"
            ? " A parameter default supplies it."
            : requirement.status === "configured"
              ? " An environment value is configured."
              : ""}
        </p>
      ) : null}
      {requirement ? (
        // Heading and its explanation 4 px apart, then the actions with their qualifying note. A missing
        // value's own notice already says where to set it.
        <div className="grid min-w-0 gap-3" data-slot="requirement-guidance">
          {requirement.status !== "missing" ? <div className="grid gap-1">
          <h3 className="m-0 text-label font-semibold text-balance">
            Manage this input
          </h3>
          <p className="m-0 text-caption">
            Set a non-blank value in <code>{requirement.file}</code>
            {resource?.kind === "secret"
              ? ". Secret values stay in the local environment file and never belong in a source-code default."
              : ", or define a default on the parameter."}
          </p>
          </div> : null}
          <div className={inspectorActionGroupClasses}>
          <RequirementActions requirement={requirement} input={resource} />
          <p className="m-0 text-caption text-graphite">
            Review and apply your draft to update this connection. Saving does not deploy
            infrastructure or upload a secret.
          </p>
          </div>
        </div>
      ) : null}
      {edge.detail?.trim() || edge.evidence?.length || edge.source ? (
        <details
          className="group/configuration min-w-0"
          data-slot="connection-configuration"
        >
          <InspectorSummary className="cursor-pointer text-caption text-graphite group-open/configuration:mb-2">
            Configuration
          </InspectorSummary>
          <div className="grid min-w-0 gap-2">
          {edge.detail?.trim() ? <p className="m-0 text-caption">{edge.detail}</p> : null}
          {edge.provenance === "derived" ? (
            <p className="m-0 text-caption text-graphite">
              Derived from the linked declaration.
            </p>
          ) : null}
          {edge.provenance === "source" ? (
            <p className="m-0 text-caption text-graphite">
              Inferred from source; deployment and runtime behavior are not verified.
            </p>
          ) : null}
          {edge.evidence?.length ? (
            <div className="mt-2 grid gap-3" data-slot="connection-evidence">
              {edge.evidence.map((item) => (
                <div key={`${item.role}:${item.location.file}:${item.location.start}`}>
                  <Written
                    placement="evidence"
                    location={item.location}
                    label={EVIDENCE_LABELS[item.role]}
                  />
                  {item.excerpt ? (
                    <a
                      className="block text-meta wrap-anywhere text-graphite no-underline hover:text-ink hover:underline"
                      href={editorLink(snapshot.repositoryRoot, item.location)}
                      data-slot="evidence-line"
                    >
                      <code>
                        <span className="text-graphite">{item.location.line}</span> {item.excerpt}
                      </code>
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          ) : edge.source ? (
            <Written location={edge.source} />
          ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
