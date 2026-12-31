import { gatewayModels } from "../shared/gateways";
import { frameworkManagedIds } from "../shared/framework-management";
import assert from "./support/assert";
import { createSnapshotFixture } from "./support/source-fixture";
import { existsSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import type { Mode, ModeModel, ModelResource, Snapshot } from "../shared/model";
import { SnapshotBuilder } from "../server/snapshot";
import { catalogAvailability } from "../src/deployment";
import { indexModel } from "../src/lookup";
import { resourceIssues } from "../src/issues";
import { buildScene, kindText, type Scene } from "../src/scene/build";
import { groupHoverDetails, groupHoverEntries, groupHoverLines, nodeHoverFacts, propHoverFacts, type HoverFacts } from "../src/scene/hover";

/**
 * The hover label says where each environment deploys an item and whether the
 * framework owns it. It reads both models, so the Dev/Prod switch never changes it.
 */

const repositoryRoot = path.resolve(__dirname, "..", "..");
let builder: SnapshotBuilder;
let fixture: ReturnType<typeof createSnapshotFixture>;
let snapshot: Snapshot;

before(async () => {
  fixture = createSnapshotFixture();
  builder = new SnapshotBuilder(fixture.root);
  snapshot = (await builder.refresh()).snapshot;
});
after(async () => { try { await builder?.dispose(); } finally { fixture?.dispose(); } });

const indexes = (models: Readonly<Record<Mode, ModeModel>> = snapshot.models) => ({ dev: indexModel(models.dev), prod: indexModel(models.prod) });

function sceneOf(mode: Mode): Scene {
  return buildScene(snapshot.models[mode], { resourceAvailability: catalogAvailability(snapshot.models), layoutModels: Object.values(snapshot.models) });
}

function factsOf(id: string, mode: Mode = "dev", models?: Readonly<Record<Mode, ModeModel>>): HoverFacts {
  const scene = sceneOf(mode);
  const node = scene.nodes.find((candidate) => candidate.id === (scene.representatives[id] ?? id));
  if (id.startsWith("route:")) return nodeHoverFacts({ ...scene.nodes[0]!, id, entity: "route" }, indexes(models));
  assert.ok(node, `${id} stands in the ${mode} landscape`);
  return nodeHoverFacts(node, indexes(models));
}

const WEB_SOCKET_ROLES = new Set(["webSocket", "webSocketAuthorizer"]);

/** Pin an explicitly dev-only (local-only) workload without depending on this machine’s input files. */
function webSocketInDevelopmentOnly(): Record<Mode, ModeModel> {
  const pin = (mode: Mode): ModeModel => ({ ...snapshot.models[mode], targets: snapshot.models[mode].targets.map((target) =>
    WEB_SOCKET_ROLES.has(target.role) ? { ...target, lanes: { ...target.lanes, local: true, cloud: false, dev: false, prod: false } } : target) });
  return { dev: pin("dev"), prod: pin("prod") };
}

const labels = (facts: HoverFacts) => facts.places.map((place) => `${place.env}: ${place.where}`);

test("the label is the same whichever environment the map shows", () => {
  const prod = new Map(sceneOf("prod").nodes.map((node) => [node.id, node]));
  const shared = sceneOf("dev").nodes.filter((node) => prod.has(node.id));
  assert.ok(shared.length > 20);
  for (const node of shared) assert.deepEqual(nodeHoverFacts(node, indexes()), nodeHoverFacts(prod.get(node.id)!, indexes()), node.id);
});

test("a workload deployed to both environments shows a Dev label and a Prod label", () => {
  assert.deepEqual(labels(factsOf("lambda:sign-out")), ["dev: Your machine", "prod: AWS Lambda · outside the VPC"]);
  assert.deepEqual(labels(factsOf("lambda:graphql-api")), ["dev: Your machine", "prod: AWS Lambda · private subnet"]);
  assert.deepEqual(labels(factsOf("lambda:cognito-post-confirmation-trigger")), ["dev: Your machine + AWS Lambda · private subnet", "prod: AWS Lambda · private subnet"]);
});

test("WebSocket handlers run on your machine in development and are built only by the prod AWS graph", () => {
  const handlers = (mode: Mode) => snapshot.models[mode].targets.filter(item => WEB_SOCKET_ROLES.has(item.role));
  assert.ok(handlers("dev").length > 0);
  for (const target of handlers("dev")) assert.deepEqual([target.lanes.local, target.lanes.dev], [true, false], target.ref);
  for (const target of handlers("prod")) assert.equal(target.lanes.prod, true, target.ref);
  assert.deepEqual(labels(factsOf("lambda:ws-authorizer")), ["dev: Your machine", "prod: AWS Lambda · outside the VPC"]);
});

test("a workload deployed to one environment shows only that label", () => {
  assert.deepEqual(labels(factsOf("lambda:ws-authorizer", "dev", webSocketInDevelopmentOnly())), ["dev: Your machine"]);
  assert.deepEqual(labels(factsOf("task:db-migrate")), ["prod: Amazon ECS · public subnet"]);
  assert.equal(factsOf("task:db-migrate").notDeployed, undefined);
});

test("a route follows its target's lanes and names the front door it deploys behind", () => {
  assert.deepEqual(labels(factsOf("route:http:/sign-out")), ["dev: Your machine", "prod: API Gateway HTTP API"]);
  assert.deepEqual(labels(factsOf("route:ws:$connect")), ["dev: Your machine", "prod: API Gateway WebSocket API"]);
  assert.deepEqual(labels(factsOf("route:ws:$connect", "dev", webSocketInDevelopmentOnly())), ["dev: Your machine"]);
  assert.deepEqual(labels(factsOf("route:agent:/chat/example")), ["dev: Your machine", "prod: AgentCore Runtime"]);
});

test("containers, workflows and agents name their AWS service", () => {
  assert.equal(factsOf("task:invocation-test-task").places[1]?.where, "Amazon ECS · public subnet");
  const workflow = "workflow:invocation-test-workflow";
  const fromStarter = factsOf(workflow);
  if (snapshot.models.prod.targets.find(target => target.ref === workflow)?.lanes.deploy === "local-only") {
    assert.deepEqual(labels(fromStarter), ["dev: Your machine"], "the writer starter keeps the example workflow local");
    const inProduction = (model: ModeModel): ModeModel => ({ ...model, targets: model.targets.map(target =>
      target.ref === workflow ? { ...target, lanes: { ...target.lanes, cloud: true, prod: true } } : target) });
    assert.equal(factsOf(workflow, "dev", { dev: inProduction(snapshot.models.dev), prod: inProduction(snapshot.models.prod) }).places.find(place => place.env === "prod")?.where, "AWS Step Functions");
  } else assert.equal(fromStarter.places.find(place => place.env === "prod")?.where, "AWS Step Functions");
  assert.equal(factsOf("agent:example-agent").places[1]?.where, "AgentCore Runtime");
});

test("framework-managed resources are flagged and application declarations are not", () => {
  const database = factsOf("database:application");
  assert.deepEqual(labels(database), ["dev: Your machine · Docker Compose", "prod: Amazon RDS · isolated subnet"]);
  assert.equal(database.frameworkManaged, false);
  for (const id of ["resource:rds", "resource:rds.database", "local:postgres"]) assert.deepEqual(factsOf(id), database);
  assert.deepEqual(labels(factsOf("framework-stack:DevLambdaReplayStack")), ["dev: CloudFormation stack"]);
  for (const id of ["framework-stack:DevLambdaReplayStack", "framework-stack:FrontendWebsiteS3Stack"]) assert.equal(factsOf(id).frameworkManaged, true, id);
  const declaresGateways = existsSync(path.join(fixture.root, "framework-config/workloads/api-gateways.ts"));
  for (const id of ["gateway:http", "gateway:websocket"]) assert.equal(factsOf(id).frameworkManaged, !declaresGateways, id);
  assert.deepEqual(labels(factsOf("gateway:http")), ["dev: Your machine", "prod: API Gateway HTTP API"]);
  assert.equal(factsOf("resource:openaiApiKey").frameworkManaged, false);
  assert.deepEqual(labels(factsOf("resource:openaiApiKey")), ["dev: AWS Secrets Manager", "prod: AWS Secrets Manager"]);
  const index = indexes();
  for (const mode of ["dev", "prod"] as const) {
    const expected = frameworkManagedIds(snapshot.models[mode]);
    const scene = sceneOf(mode);
    for (const node of scene.nodes) {
      assert.equal(node.roleIcon === "managed" || !!node.frameworkManaged, expected.has(node.id), `${mode}: ${node.id} has its ownership lock`);
      assert.equal(nodeHoverFacts(node, index).frameworkManaged, expected.has(node.id), `${mode}: ${node.id} hover agrees`);
    }
    // Fixtures follow their VPC declaration, which this repository leaves developer managed.
    for (const prop of scene.props) {
      assert.equal(!!prop.frameworkManaged, expected.has(prop.id), `${mode}: ${prop.id} follows its VPC's owner`);
      assert.equal(propHoverFacts(snapshot.models, prop.id).frameworkManaged, expected.has(prop.id), prop.id);
    }
  }
});

test("a stack missing from the CDK app is explained by its issue, not repeated as a deployment reason", () => {
  assert.deepEqual(factsOf("resource:referenceExamples"), { places: [], frameworkManaged: false });
  const stack = snapshot.models.dev.resources.find(resource => resource.id === "resource:referenceExamples")!;
  assert.deepEqual(resourceIssues(stack).map(issue => [issue.severity, issue.title]), [["warning", "Not created in application.ts"]]);
  assert.deepEqual(resourceIssues(stack)[0]!.details, [
    "stacks.referenceExamples declares ReferenceExampleStack, but cdk-app/lib/application.ts never creates it, so it is not synthesized or deployed.",
  ], "names the catalog entry, the class and the file");
  assert.equal(resourceIssues(stack)[0]!.remedy,
    "In that file, add new ReferenceExampleStack(app, stackId(\"ReferenceExampleStack\"), { env: stackEnv }) under \"Your application stacks go here\".",
    "names the line to add");
});

test("the combined CDK environment names both files from either physical selection", () => {
  const places = (["dev", "prod"] as const).map(env => ({ env, where: `Local file · cdk-app/.env.${env}` }));
  for (const mode of ["dev", "prod"] as const) {
    assert.deepEqual(factsOf(`envfile:${mode}`), { places, frameworkManaged: true });
    assert.deepEqual(factsOf(`envfile:${mode}`, mode === "dev" ? "prod" : "dev"), factsOf(`envfile:${mode}`));
  }
});

test("an input or input group lights every environment whose graph declares it", () => {
  const modes = ["dev", "prod"] as const;
  const inputs = snapshot.models.dev.resources.filter((resource) => resource.kind === "input" || resource.kind === "group");
  assert.ok(inputs.length > 0);
  for (const resource of inputs) {
    const held = modes.filter((mode) => snapshot.models[mode].resources.some((candidate) => candidate.id === resource.id && !candidate.absent));
    const facts = factsOf(resource.id);
    assert.deepEqual(facts.places.map((place) => place.env), held, resource.id);
    assert.equal(facts.notDeployed, undefined, resource.id);
  }
  const modelProvider = factsOf("resource:langgraph.modelProvider");
  assert.ok(modelProvider.places.length > 0, "a declared input is no longer shown as deployed nowhere");
});

test("a type line never repeats the name above it, and names the catalog entry a stack's class name hides", () => {
  for (const mode of ["dev", "prod"] as const) {
    const scene = sceneOf(mode);
    for (const node of scene.nodes) assert.notEqual(node.kindLabel.split(", ").slice(1).join(", "), node.label, `${mode} ${node.id}`);
    const type = (id: string) => { const node = scene.nodes.find(candidate => candidate.id === id)!; return kindText(node.kindLabel, node.label); };
    assert.equal(type("database:application"), "PostgreSQL database");
    assert.equal(type("resource:cognito"), "Stack · stacks.cognito");
    assert.equal(type("framework-stack:DevLambdaReplayStack"), "Stack", "a framework stack has no catalog entry to name");
    assert.equal(type("resource:openaiApiKey"), "Secret · OPENAI_API_KEY");
    // The same fixtures stand in every VPC under the same names; the type line tells them apart.
    for (const prop of scene.props) {
      const network = snapshot.models[mode].networks!.find(candidate => prop.id.startsWith(`prop:vpc:${candidate.id}:`))!;
      const vpc = `${network.name ?? network.id} VPC`;
      const endpoint = prop.id.split(":endpoint:")[1];
      assert.equal(kindText(prop.kindLabel ?? ""), endpoint ? `${network.gatewayEndpoints.includes(endpoint) ? "Gateway" : "Interface"} endpoint · ${vpc}` : vpc, prop.id);
    }
    assert.ok(scene.props.some(prop => prop.id.includes(":endpoint:")), "the sweep reaches an endpoint");
  }
});

test("an input group's hover counts its entries per graph and names what reads them and what they feed", () => {
  assert.deepEqual(factsOf("resource:langgraph"), { places: [{ env: "dev", where: "4 inputs · cdk-app/.env.dev" }, { env: "prod", where: "4 inputs · cdk-app/.env.prod" }], frameworkManaged: false });
  assert.deepEqual(factsOf("resource:client").places, [{ env: "dev", where: "3 inputs · cdk-app/.env.dev" }], "development-only URLs light only Dev");
  const model = snapshot.models.dev;
  const group = (id: string, from = model) => from.resources.find((resource) => resource.id === id)!;
  assert.deepEqual(groupHoverLines(group("resource:langgraph"), model, indexModel(model)), {
    lines: ["Read by example-agent."], notes: [] });
  assert.deepEqual(groupHoverLines(group("resource:client"), model, indexModel(model)).lines,
    ["Maps apiPort, webSocketPort and studioUrl into Client environment."]);
  // Missing states now belong to entry details across both graphs, not selected-mode prose.
  const missing = { ...model, resources: model.resources.map((resource) => resource.id === "resource:langgraph.openaiModelId" ? { ...resource, inputRequirement: { ...resource.inputRequirement!, required: true, status: "missing" as const } } : resource) };
  assert.deepEqual(groupHoverLines(group("resource:langgraph", missing), missing, indexModel(missing)).notes, []);
});

test("group hover entries keep individual availability across mixed and nested declarations", () => {
  const group = snapshot.models.dev.resources.find(resource => resource.id === "resource:langgraph")!;
  const dev = snapshot.models.dev;
  const prod = { ...snapshot.models.prod, resources: snapshot.models.prod.resources.map(resource => resource.id === `${group.id}.modelProvider` ? { ...resource, absent: true } : resource) };
  const prodOnly = { id: `${group.id}.nested.key`, parent: `${group.id}.nested`, path: [...group.path, "nested", "key"], kind: "secret" as const, absent: false };
  const entries = groupHoverEntries(group, indexes({ dev, prod: { ...prod, resources: [...prod.resources, prodOnly] } }));
  assert.deepEqual(entries.find(entry => entry.label === "modelProvider")?.availability, { dev: true, prod: false });
  assert.deepEqual(entries.find(entry => entry.label === "openaiModelId")?.availability, { dev: true, prod: true });
  // Its unlit Dev pill says it is undeclared there, so its only status needs no environment qualifier.
  assert.deepEqual(entries.at(-1), { id: prodOnly.id, label: "nested.key", availability: { dev: false, prod: true }, details: [
    { text: "Value status unavailable.", kind: "detail" },
  ] });
  assert.deepEqual(groupHoverEntries(group, indexes({ dev: { ...dev, resources: [] }, prod: { ...prod, resources: [] } })), []);
});

const groupFixture = { id: "resource:settings", kind: "group", path: ["settings"], absent: false } as const;
function inputFixture(name: string, mode: Mode, status: "configured" | "default" | "missing" | "optional" | "unknown", extra: Partial<ModelResource> = {}): ModelResource {
  const resource = `${groupFixture.id}.${name}`;
  return {
    id: resource, kind: "input", path: ["settings", ...name.split(".")], parent: name.includes(".") ? `${groupFixture.id}.${name.slice(0, name.lastIndexOf("."))}` : groupFixture.id,
    fromEnv: name.toUpperCase().replaceAll(".", "_"),
    default: "DEFAULT_VALUE_MUST_NEVER_APPEAR_IN_A_TOOLTIP",
    inputRequirement: { resource, name: name.toUpperCase().replaceAll(".", "_"), mode, file: `cdk-app/.env.${mode}`, required: status === "missing", status, reasons: ["PRIVATE_REQUIREMENT_REASON_MUST_NOT_BE_PROJECTED"] },
    ...extra,
    absent: extra.absent ?? false,
  };
}
function groupIndexes(dev: readonly ModelResource[], prod: readonly ModelResource[]) {
  return indexes({ dev: { ...snapshot.models.dev, resources: [groupFixture, ...dev] }, prod: { ...snapshot.models.prod, resources: [groupFixture, ...prod] } });
}

test("group statuses retain differences across both environments without projecting input values", () => {
  const index = groupIndexes(
    [inputFixture("provider", "dev", "configured"), inputFixture("model", "dev", "default"), inputFixture("optional", "dev", "optional"), inputFixture("nested.secret", "dev", "configured", { kind: "secret", absent: true })],
    [inputFixture("provider", "prod", "missing"), inputFixture("model", "prod", "unknown"), inputFixture("optional", "prod", "configured"), inputFixture("nested.secret", "prod", "configured", { kind: "secret" })],
  );
  const entries = groupHoverEntries(groupFixture, index);
  assert.deepEqual(entries.find(entry => entry.label === "provider")?.details, [{ text: "PROVIDER is unset in cdk-app/.env.prod, and no default stands in.", kind: "detail", tone: "error", modes: ["prod"] }]);
  assert.deepEqual(entries.find(entry => entry.label === "model")?.details, [
    { text: "Uses the declaration default.", kind: "detail", modes: ["dev"] },
    { text: "Value status unavailable.", kind: "detail", modes: ["prod"] },
  ]);
  assert.deepEqual(entries.find(entry => entry.label === "optional")?.details, [{ text: "Not set · optional.", kind: "detail", modes: ["dev"] }]);
  assert.deepEqual(entries.find(entry => entry.label === "nested.secret"), { id: "resource:settings.nested.secret", label: "nested.secret", availability: { dev: false, prod: true } }, "absence is the unlit pill, not a repeated sentence");
  assert.deepEqual(groupHoverDetails(groupFixture, index), []);
  assert.doesNotMatch(JSON.stringify(entries), /DEFAULT_VALUE_MUST_NEVER|PRIVATE_REQUIREMENT_REASON/);
});

test("shared group statuses appear once while environment-specific exceptions stay with their entry", () => {
  const index = groupIndexes(
    [inputFixture("first", "dev", "default"), inputFixture("second", "dev", "default")],
    [inputFixture("first", "prod", "default"), inputFixture("second", "prod", "missing")],
  );
  assert.deepEqual(groupHoverDetails(groupFixture, index), [{ text: "Every entry uses its declaration default.", kind: "detail", modes: ["dev"] }]);
  const entries = groupHoverEntries(groupFixture, index);
  assert.deepEqual(entries[0]!.details, [{ text: "Uses the declaration default.", kind: "detail", modes: ["prod"] }]);
  assert.deepEqual(entries[1]!.details, [{ text: "SECOND is unset in cdk-app/.env.prod, and no default stands in.", kind: "detail", tone: "error", modes: ["prod"] }]);
  const both = groupIndexes(
    [inputFixture("first", "dev", "default"), inputFixture("second", "dev", "default")],
    [inputFixture("first", "prod", "default"), inputFixture("second", "prod", "default")],
  );
  assert.ok(groupHoverEntries(groupFixture, both).every(entry => !entry.details));
  assert.deepEqual(groupHoverDetails(groupFixture, both), [{ text: "Every entry uses its declaration default.", kind: "detail" }], "a status every environment shares needs no qualifier");
  const developmentOnly = groupIndexes([inputFixture("first", "dev", "default"), inputFixture("second", "dev", "optional")], []);
  assert.deepEqual(groupHoverEntries(groupFixture, developmentOnly).map(entry => entry.details), [
    [{ text: "Uses the declaration default.", kind: "detail" }],
    [{ text: "Not set · optional.", kind: "detail" }],
  ], "a single-environment group's statuses are not qualified by the only environment that declares it");
});

test("empty groups and shared unset, absent or unverified states stay explicit without repeated prose", () => {
  assert.deepEqual(groupHoverDetails(groupFixture, groupIndexes([], [])), []);
  const states = [
    { status: "optional" as const, text: "Every entry is unset and optional.", extra: {} },
    { status: "unknown" as const, text: "Value status is unavailable for every entry.", extra: {} },
    // Unlit pills already say that no entry is declared.
    { status: "configured" as const, text: undefined, extra: { absent: true } },
  ];
  for (const { status, text, extra } of states) {
    const index = groupIndexes([inputFixture("a", "dev", status, extra), inputFixture("b", "dev", status, extra)], [inputFixture("a", "prod", status, extra), inputFixture("b", "prod", status, extra)]);
    assert.deepEqual(groupHoverDetails(groupFixture, index), text ? [{ text, kind: "detail" }] : []);
    assert.ok(groupHoverEntries(groupFixture, index).every(entry => !entry.details));
  }
});

test("every resource's pills follow the graphs that hold it, whatever its kind", () => {
  const modes = ["dev", "prod"] as const;
  const seen = new Set<string>();
  for (const mode of modes) for (const node of sceneOf(mode).nodes.filter((candidate) => candidate.entity === "resource")) {
    // A stack nothing in the CDK app references is held by its graph but deployed by neither.
    const deployed = modes.filter((each) => {
      const resource = snapshot.models[each].resources.find((candidate) => candidate.id === node.id);
      return !!resource && !resource.absent && !(resource.kind === "stack" && resource.stackUsage?.status === "unreferenced");
    });
    assert.deepEqual(factsOf(node.id, mode).places.map((place) => place.env), deployed, `${mode}: ${node.id}`);
    seen.add(snapshot.models[mode].resources.find((candidate) => candidate.id === node.id)?.kind ?? "?");
  }
  for (const kind of ["stack", "secret", "input", "group", "envFile"]) assert.ok(seen.has(kind), `the sweep reaches a ${kind}`);
  const database = snapshot.models.prod.managedDatabase!;
  const writer = database.resource;
  const directWriter = database.provisioning === "framework" ? "prod: Amazon RDS" : "prod: Amazon RDS · isolated subnet";
  assert.deepEqual(labels(nodeHoverFacts({ id: writer, entity: "resource" }, indexes())), [directWriter]);
  assert.deepEqual(labels(factsOf(writer)), ["dev: Your machine · Docker Compose", "prod: Amazon RDS · isolated subnet"]);
});

test("a workload no environment deploys has no environment labels and no extra reason", () => {
  const off = (mode: Mode): ModeModel => ({ ...snapshot.models[mode], targets: snapshot.models[mode].targets.map((target) =>
    target.ref === "lambda:sign-out" ? { ...target, lanes: { ...target.lanes, local: false, cloud: false, dev: false, prod: false } } : target) });
  const node = sceneOf("dev").nodes.find((candidate) => candidate.id === "lambda:sign-out")!;
  assert.deepEqual(nodeHoverFacts(node, { dev: indexModel(off("dev")), prod: indexModel(off("prod")) }), { places: [], frameworkManaged: false });
  // The same holds for a target one environment's graph no longer holds.
  const gone = (mode: Mode): ModeModel => ({ ...snapshot.models[mode], targets: snapshot.models[mode].targets.filter((target) => target.ref !== "lambda:sign-out") });
  assert.deepEqual(nodeHoverFacts(node, { dev: indexModel(gone("dev")), prod: indexModel(gone("prod")) }), { places: [], frameworkManaged: false });
});

test("every node has facts, and network fixtures follow their VPC's owner and whether production builds it", () => {
  const index = indexes();
  for (const mode of ["dev", "prod"] as const) for (const node of sceneOf(mode).nodes) {
    const facts = nodeHoverFacts(node, index);
    assert.ok(facts.places.every((place) => place.where.length > 0), `${mode} ${node.id}`);
    assert.ok(!facts.notDeployed || facts.places.length === 0, `${mode} ${node.id}: a reason only when nothing deploys it`);
  }
  assert.deepEqual(propHoverFacts(snapshot.models, "prop:vpc:application:internet-gateway"), { places: [{ env: "prod", where: "AWS VPC" }], frameworkManaged: false });
  const unbuilt = { ...snapshot.models, prod: { ...snapshot.models.prod, networks: [{ ...snapshot.models.prod.networks![0]!, builtInProd: false }] } };
  assert.deepEqual(propHoverFacts(unbuilt, "prop:vpc:application:internet-gateway"), { places: [], notDeployed: "Not built: nothing is placed in the VPC", frameworkManaged: false });
  // A VPC declared managedBy: "framework" locks its fixtures.
  const framework = { ...snapshot.models, prod: { ...snapshot.models.prod, ownership: { ...snapshot.models.prod.ownership, "prop:vpc:application:internet-gateway": { managedBy: "framework" as const, basis: "inherited" as const, from: "island:vpc:application" } } } };
  assert.equal(propHoverFacts(framework, "prop:vpc:application:internet-gateway").frameworkManaged, true);
});
