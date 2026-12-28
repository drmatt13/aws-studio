import { validateTags, sameTags, validateManagedBy, sameManagedBy, type DeclarationTags, type ManagedBy } from "./tags";
export * from "./tags";

let deferInvocationAvailability = false;
/**
 * Synchronous source inspection may retain unfinished invocation connections.
 * Only lane/condition availability is deferred; identities, auth and cycles remain
 * strict. The scope ends before returning, including on failure. Runtime, generators
 * and CDK use the strict default, independently of Studio's disposable evaluator.
 */
export function withDeferredInvocationAvailability<T>(inspect: () => T & (T extends PromiseLike<unknown> ? never : unknown)): T {
  const previous = deferInvocationAvailability;
  deferInvocationAvailability = true;
  try { return inspect(); }
  finally { deferInvocationAvailability = previous; }
}
import {
  CUSTOM_RESOURCE_SOURCE_ROOT,
  EVENT_SOURCE_ROOT,
  LAMBDA_SOURCE_ROOT,
  TASK_SOURCE_ROOT,
  defaultComputeDirectory,
} from "./conventions";
import { validateCustomResourceProductionHooks, validateCustomResourceTrigger, type CustomResourceProductionHooks, type CustomResourceTrigger } from "./custom-resources";
export {
  CUSTOM_RESOURCE_HOOK_FIELDS,
  CUSTOM_RESOURCE_OPERATIONS,
  CUSTOM_RESOURCE_OUTPUT_PREFIX,
  CUSTOM_RESOURCE_TRIGGERS,
  type CustomResourceEvent,
  type CustomResourceOperation,
  type CustomResourceProductionHooks,
  type CustomResourceTrigger,
} from "./custom-resources";
import { isDeploySettingEnabled, assertDeploySetting, deployKey, deployFits, DEV_GRAPH_ROLES } from "./deploy";
import {
  getAgentBrowserRoutes,
  getDefaultAgentDirectory,
  getDefaultToolDirectory,
  getToolDeploySetting,
  getAgentTools,
  getGateways,
  validateAgentCoreConfig,
  type AgentTargetDefinition,
  type FrameworkAgents,
  type FrameworkTools,
  type FrameworkGateways,
  type ToolLambdaTargetDefinition,
} from "./agentcore";
import type { DeployScope, DeploySetting, DeployLane } from "./deploy";
import { LAMBDA_SOURCE_DIRECTORY_BY_ID } from "@repo/framework-generated/target-ids";
import type {
  EventLambdaId,
  LambdaSourceDirectory,
  ServiceSourceDirectory,
  TaskSourceDirectory,
  TaskTargetId,
  WorkflowTargetId,
  AgentTargetId,
} from "@repo/framework-generated/target-ids";
import {
  composeResourceCatalogs,
  formatResourceReference,
  isSecretArnReference,
  isResourceReference,
  listResourceDeclarations,
  listCdkResourceDeclarations,
  listCdkResourceGroupDeclarations,
  resolveResourceReference,
} from "./resources";
import { isInvocationBinding } from "./resources";
import { assertFrameworkUserPool, USER_POOL_DECLARATION_EXAMPLE, USER_POOL_ENVIRONMENT, userPoolDelivery, type FrameworkUserPool } from "./user-pool";
import { resolveDatabasePool, type DatabasePoolSettings } from "../database-pool";
import { APPLICATION_DATABASE_GROUP, applicationDatabaseGroup, assertDatabaseReference, assertDatabaseSettingInputs, isFrameworkDatabase, type DatabaseReference } from "./database";
import type { CloudRequirement, ResolvedCloudRequirement } from "./requirements";
import { assertJsonArguments, isCdkResource, isGroupMember, resourceAttributeKey, type CdkResource, type NativeGrantBinding } from "./cdk-resources";
import { resourceAccess, type ResourceAccessBinding } from "./resource-access";
export * from "./resource-access";
import { accessResourceReference, isWorkloadArnReference, managedPolicy, normalizeCloudAccessStatement, type ManagedPolicyBinding } from "./iam-access";
export * from "./iam-access";
import { normalizeWorkflow } from "./workflows";
import {
  CONTAINER_SUBNETS,
  LAMBDA_SUBNETS,
  hasEndpoint,
  interfaceEndpointsMonthlyCost,
  formatMonthlyCost,
  isFrameworkNetwork,
  NETWORK_PRICES,
  resolveNetwork,
  networkRegistry,
  subnetEgress,
  type ContainerSubnet,
  type EndpointService,
  type FrameworkNetwork,
  type LambdaSubnet,
} from "./network";
import type {
  NormalizedWorkflow,
  WorkflowDefinition,
  WorkflowStepTarget,
} from "./workflows";
import type {
  AnyResourceCatalog,
  CloudAccessStatement,
  CloudMode,
  InvocationBinding,
  InvokesAgentBinding,
  CompletesCallbackBinding,
  Connectable,
  ConnectsToBinding,
  ReadSecretBinding,
  ResourceBinding,
  RunsTaskBinding,
  StartsWorkflowBinding,
  ResourceDeclarationGroup,
  InputCatalog,
  StackCatalog,
  ResourceKind,
  ResourceReference,
  SecretHandle,
  ResourceResolver,
  SecretResourceReference,
  StringResourceReference,
} from "./resources";

export * from "./resources";
export * from "../database-pool";
export * from "./database";
export * from "./requirements";
export * from "./secret-bindings";
export * from "./cdk-resources";
export * from "./resource-manifest";
export * from "./workflows";
export * from "./agentcore";
export * from "./workflow-semantics";
export * from "./workflow-asl";
export * from "./network";
export * from "./private-dns";
import { validatePrivateHostedZones, type FrameworkPrivateHostedZone } from "./private-dns";
export * from "./user-pool";
export * from "./triggers";
import { normalizeFailureDestinations, normalizeTriggers, type EventFailureDestination, type EventTrigger, type NormalizedFailureDestination, type NormalizedTrigger } from "./triggers";
// Named rather than `export *`: reading a deploy token is the framework's job,
// so `isDeploySettingEnabled` stays internal to the package.
export { DEPLOY_SETTINGS, deployInputsFrom, deployLanes, deployKey } from "./deploy";
export type { DeployScope, DeploySetting, DeployToken, DeployCondition, DeployInputs, DeployLane } from "./deploy";

export {
  EVENT_LAMBDA_IDS,
  AGENT_TARGET_IDS,
  type AgentTargetId,
  LAMBDA_SOURCE_DIRECTORIES,
  LAMBDA_SOURCE_DIRECTORY_BY_ID,
  LAMBDA_TARGET_IDS,
  SERVICE_SOURCE_DIRECTORIES,
  SERVICE_TARGET_IDS,
  TASK_SOURCE_DIRECTORIES,
  TASK_TARGET_IDS,
  WORKFLOW_TARGET_IDS,
  type EventLambdaId,
  type LambdaSourceDirectory,
  type LambdaTargetId,
  type ServiceSourceDirectory,
  type ServiceTargetId,
  type TaskSourceDirectory,
  type TaskTargetId,
  type WorkflowTargetId,
} from "@repo/framework-generated/target-ids";

export const HTTP_METHODS = [
  "DELETE",
  "GET",
  "HEAD",
  "OPTIONS",
  "PATCH",
  "POST",
  "PUT",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

// ---------------------------------------------------------------------------
// Canonical target identity
//
// A route is what the outside world calls; a target is what the framework
// builds, registers and invokes. They are deliberately separate: renaming a
// public route must not rename a Lambda, invalidate a persisted replay
// envelope, or change which directory a runner loads.
// ---------------------------------------------------------------------------

export type LambdaTarget = `lambda:${string}`;
export type ServiceTarget = `service:${string}`;
export type TaskTarget = `task:${string}`;
export type WorkflowTarget = `workflow:${string}`;
export type AgentTarget = `agent:${string}`;
export type TargetReference =
  | LambdaTarget
  | ServiceTarget
  | TaskTarget
  | WorkflowTarget
  | AgentTarget;

export type TargetKind = "lambda" | "service" | "task" | "workflow" | "agent";

/**
 * Kinds built from a source directory.
 *
 * A workflow is authored entirely in the config — its graph is the declaration
 * and its steps are other targets — so it is the one kind with nothing on disk
 * to resolve, build, or sweep for an adjacent contract.
 */
export type SourcedTargetKind = "lambda" | "service" | "task" | "agent";

export interface ParsedTargetReference {
  readonly kind: TargetKind;
  readonly id: string;
  readonly reference: TargetReference;
}

/** How a target is reached, which is also what makes two declarations of one id a conflict. */
export type TargetRole =
  | "http"
  | "webSocket"
  | "webSocketAuthorizer"
  | "event"
  | "customResource"
  | "tool"
  | "agent"
  | "service"
  | "task"
  | "workflow";

// ---------------------------------------------------------------------------
// Source locations
//
// Compute implementations use repository-relative forward-slash paths beneath
// compute/. URL paths are a separate contract. Filesystem containment belongs
// to the Node-only aws-studio/config/source boundary.
// ---------------------------------------------------------------------------

/** Repository-relative implementation directory under compute/. */
export type ComputeDirectory = `compute/${string}`;
/** Retained source-type name; it never denotes a public URL. */
export type FrameworkDirectory = ComputeDirectory;
/** Public HTTP route or service mount. */
export type UrlPath = `/${string}`;

export {
  COMPUTE_SOURCE_ROOT,
  COMPUTE_SOURCE_ROOTS,
  CUSTOM_RESOURCE_SOURCE_ROOT,
  defaultComputeDirectory,
  HTTP_SOURCE_ROOT,
  WEBSOCKET_SOURCE_ROOT,
  EVENT_SOURCE_ROOT,
  LAMBDA_SOURCE_ROOT,
  LAMBDA_SOURCE_ROOTS,
  SERVICE_SOURCE_ROOT,
  TASK_SOURCE_ROOT,
} from "./conventions";

/**
 * Known directories autocomplete; any other valid framework path is still
 * accepted, so a directory added in the same edit as its config entry does not
 * have to wait for a successful generation first.
 */
export type SuggestedLambdaDirectory =
  | LambdaSourceDirectory
  | (FrameworkDirectory & {});
export type SuggestedServiceDirectory =
  | ServiceSourceDirectory
  | (FrameworkDirectory & {});
export type SuggestedTaskDirectory =
  | TaskSourceDirectory
  | (FrameworkDirectory & {});

/**
 * Declared event ids autocomplete; any other id is still accepted, so a handler
 * added in the same edit as the stack that triggers it does not have to wait for
 * a successful generation first. An id nothing built is reported when it is
 * looked up, naming the ids that exist.
 */
export type SuggestedEventId = EventLambdaId | (string & {});

/**
 * Declared task and workflow ids autocomplete where an invocation binding or a
 * workflow step names one; any other id is still accepted, so a target added in
 * the same edit as its caller does not have to wait for a generation first.
 * Normalization is authoritative either way — an id nothing declares is an
 * error naming the ids that exist.
 */
export type SuggestedTaskId = TaskTargetId | (string & {});
export type SuggestedWorkflowId = WorkflowTargetId | (string & {});

/** Agent ids autocomplete without requiring regeneration before a new caller can name one. */
export type SuggestedAgentId = AgentTargetId | (string & {});

/** Where a `tasks` entry that declares no `directory` looks for its container. */
function getDefaultTaskDirectory(id: string): FrameworkDirectory {
  return defaultComputeDirectory("task", id);
}

/**
 * Where an `events` entry that declares no `directory` looks for its handler.
 *
 * The generated map is consulted first, so a handler filed anywhere under the
 * event grouping directory is found by its id alone. The convention path is the
 * fallback, which is what lets a directory added in the same edit as its entry
 * resolve before the next generation runs — `resolveFrameworkDirectory` still
 * proves it exists. Only entries under the event group are accepted, so a bare
 * event id can never quietly resolve to an HTTP handler's directory.
 */
function getDefaultEventDirectory(id: string): FrameworkDirectory {
  const filed = (
    LAMBDA_SOURCE_DIRECTORY_BY_ID as Readonly<Record<string, string | undefined>>
  )[id];
  return filed?.startsWith(`${EVENT_SOURCE_ROOT}/`)
    ? (filed as FrameworkDirectory)
    : defaultComputeDirectory("event", id);
}

function getDefaultCustomResourceDirectory(id: string): FrameworkDirectory {
  const filed = (LAMBDA_SOURCE_DIRECTORY_BY_ID as Readonly<Record<string, string | undefined>>)[id];
  return filed?.startsWith(`${CUSTOM_RESOURCE_SOURCE_ROOT}/`)
    ? (filed as FrameworkDirectory)
    : defaultComputeDirectory("customResource", id);
}

const TARGET_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TARGET_PATTERN =
  /^(lambda|service|task|workflow|agent):([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const DIRECTORY_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;

/**
 * Validates and canonicalizes an authored directory without touching disk.
 *
 * Malformed locations are rejected rather than reinterpreted: a path quietly
 * rewritten here is a path that resolves differently in CDK, the local runner
 * and the container builder.
 */
export function normalizeFrameworkDirectory(
  directory: unknown,
  origin: string,
): FrameworkDirectory {
  if (typeof directory !== "string" || directory.length === 0) {
    throw new Error(
      `${origin} must declare a "directory" such as "${LAMBDA_SOURCE_ROOT}/sign-in", relative to the repository under compute/.`,
    );
  }
  if (directory.includes("\\")) {
    throw new Error(
      `${origin} directory "${directory}" uses backslashes. Framework paths always use forward slashes so Windows and Linux agree.`,
    );
  }
  if (/^[A-Za-z]:/.test(directory) || directory.startsWith("//")) {
    throw new Error(
      `${origin} directory "${directory}" looks like a drive or UNC path. Use a repository-relative path such as "compute/http/sign-in".`,
    );
  }
  if (!directory.startsWith("compute/")) {
    throw new Error(
      `${origin} directory "${directory}" must start with "compute/" and be relative to the repository, with no leading slash.`,
    );
  }
  if (directory !== directory.trim() || /\s/.test(directory)) {
    throw new Error(`${origin} directory "${directory}" must not contain whitespace.`);
  }
  if (directory.endsWith("/")) {
    throw new Error(`${origin} directory "${directory}" must not end with a slash.`);
  }

  for (const segment of directory.split("/")) {
    if (segment.length === 0) {
      throw new Error(
        `${origin} directory "${directory}" contains an empty path segment.`,
      );
    }
    if (segment === "." || segment === "..") {
      throw new Error(
        `${origin} directory "${directory}" contains a "${segment}" segment. Declare the location directly instead of traversing.`,
      );
    }
    if (!DIRECTORY_SEGMENT_PATTERN.test(segment)) {
      throw new Error(
        `${origin} directory "${directory}" has an unsupported path segment "${segment}".`,
      );
    }
  }

  return directory as FrameworkDirectory;
}

/** The default target id for a directory: its final segment. */
export function getDirectoryTargetId(directory: FrameworkDirectory): string {
  const segments = directory.split("/");
  return segments[segments.length - 1] ?? "";
}

// ---------------------------------------------------------------------------
// Lambda build + deploy configuration
// ---------------------------------------------------------------------------

export const LAMBDA_ARCHITECTURES = ["arm64", "x86_64"] as const;
export type LambdaArchitecture = (typeof LAMBDA_ARCHITECTURES)[number];

export const LAMBDA_PACKAGING = ["zip", "container"] as const;
export type LambdaPackaging = (typeof LAMBDA_PACKAGING)[number];

export const NODE_LAMBDA_RUNTIMES = ["nodejs24", "nodejs22"] as const;
export const PYTHON_LAMBDA_RUNTIMES = ["python3.13", "python3.12"] as const;
export const LAMBDA_RUNTIMES = [
  ...NODE_LAMBDA_RUNTIMES,
  ...PYTHON_LAMBDA_RUNTIMES,
] as const;
export type NodeLambdaRuntime = (typeof NODE_LAMBDA_RUNTIMES)[number];
export type PythonLambdaRuntime = (typeof PYTHON_LAMBDA_RUNTIMES)[number];
export type LambdaRuntime = (typeof LAMBDA_RUNTIMES)[number];

/** esbuild options for a zip-packaged Node Lambda. */
export interface LambdaBundlingOptions {
  /** Minify the emitted JavaScript bundle. Inherits `defaults.lambda.bundling.minify`. */
  readonly minify?: boolean;
  /** Emit a source map beside the JavaScript bundle. Inherits the framework default. */
  readonly sourceMap?: boolean;
}

/** Baseline every Lambda inherits. Per-target fields override these. */
export interface LambdaDefaults {
  /** Managed runtime used by zip-packaged Lambdas. */
  readonly runtime: LambdaRuntime;
  /** `zip` bundles source; `container` builds the target directory's Dockerfile. */
  readonly packaging: LambdaPackaging;
  /** CPU architecture used by both zip and container Lambda deployments. */
  readonly architecture: LambdaArchitecture;
  /** Default memory allocation in megabytes. */
  readonly memorySize: number;
  /** Default invocation timeout in seconds. */
  readonly timeoutSeconds: number;
  /** Default esbuild behavior for zip-packaged Node Lambdas. */
  readonly bundling: LambdaBundlingOptions;
  /**
   * Days CloudWatch keeps each function's logs: one of CloudWatch's retention
   * values (1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, …). Defaults to 30.
   */
  readonly logRetentionDays?: number;
  /**
   * Where every Lambda runs unless its section or entry says otherwise.
   *
   * - "none": outside the VPC, with the whole internet. The default.
   * - "private": the network's private subnets, leaving as
   *   the selected VPC declaration allows — IPv6 through its egress-only
   *   gateway, IPv4 only with its NAT gateway — plus its endpoints.
   * - "isolated": the isolated subnets, which reach the database and the
   *   network's endpoints and nothing else.
   *
   * `database: true` puts a Lambda that inherits "none" in "private".
   */
  readonly subnet?: LambdaSubnet;
}

/** The retention periods CloudWatch Logs accepts, in days. */
export const CLOUDWATCH_LOG_RETENTION_DAYS = [
  1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1096, 1827,
  2192, 2557, 2922, 3288, 3653,
] as const;

/** Build overrides shared by http, webSocket, and events Lambdas. */
export interface LambdaTargetDefinition {
  readonly tags?: DeclarationTags;
  /** "framework" keeps AWS Studio from changing this declaration; absent means developer managed. */
  readonly managedBy?: ManagedBy;
  /** Imported VPC declaration; never inherited from defaults. */
  readonly vpc?: FrameworkNetwork;
  /** Override the managed runtime. Invalid for `packaging: "container"`. */
  readonly runtime?: LambdaRuntime;
  /** Override whether this target is deployed from a zip or container image. */
  readonly packaging?: LambdaPackaging;
  /** Override the Lambda CPU architecture. */
  readonly architecture?: LambdaArchitecture;
  /** Override memory allocation in megabytes. Must be positive. */
  readonly memorySize?: number;
  /** Override the invocation timeout in seconds. Must be positive. */
  readonly timeoutSeconds?: number;
  /** Override individual esbuild defaults for a zip-packaged Node Lambda. */
  readonly bundling?: LambdaBundlingOptions;
  /** Override how many days CloudWatch keeps this function's logs. */
  readonly logRetentionDays?: number;
  /**
   * Reserve and cap this function's concurrent executions. Omitted disables
   * the reservation; zero deliberately throttles every invocation. Per-function
   * only, never inherited from defaults.
   */
  readonly reservedConcurrentExecutions?: number;
  /**
   * Keep this many execution environments ready on a published version behind
   * the framework's invocation alias. Must be at least one and cannot exceed
   * reservedConcurrentExecutions when that limit is configured. Omitted disables
   * provisioned concurrency. Per-function only; AWS charges for this capacity.
   */
  readonly provisionedConcurrentExecutions?: number;
  /**
   * Where this Lambda runs: "none" (outside the VPC), "private" or "isolated".
   * See {@link LambdaDefaults.subnet}.
   */
  readonly subnet?: LambdaSubnet;
  /**
   * Override the runtime's conventional *exported handler* name. This never
   * names a directory — {@link LambdaSourceSpec.directory} does that.
   * @default "lambdaHandler" for Node, "lambda_function.lambda_handler" for Python
   */
  readonly handler?: string;
}

/** Where a Lambda's implementation lives, and — when the directory name is not the answer — who it is. */
export interface LambdaSourceSpec {
  /**
   * Implementation directory, relative to the repository and contained to compute/.
   * Nested locations are supported.
   * @example "compute/http/sign-in"
   */
  readonly directory: SuggestedLambdaDirectory;
  /**
   * Stable target id. Defaults to the directory's final segment, which is what
   * keeps registry keys, replay envelopes and environment prefixes unchanged
   * when a route is renamed. Declare it when two directories share a basename,
   * or to keep an identity while moving the source.
   */
  readonly id?: string;
}

/** An HTTP Lambda: where it lives, which methods it answers, and how it is built. */
export type HttpLambdaTargetDefinition<Catalog = AnyResourceCatalog> =
  LambdaTargetDefinition &
    TargetEnvironment<Catalog> &
    LambdaSourceSpec &
    HttpBindingSpec & {
      /** Use the entry key by default, supply another path, or leave the Lambda unbound. */
      readonly route?: UrlPath | false;
      /** The app-owned HTTP gateway that carries this route. Defaults to "http". */
      readonly gateway?: string;
      /** Register HEAD on this route using the same handler and authorization as GET. */
      readonly head?: boolean;
      /** Where this function and its HTTP route are deployed. */
      readonly deploy?: DeploySetting;
      /** What this function needs in order to run in AWS. */
      readonly cloud?: HttpCloudSettings<Catalog>;
    };

/** A WebSocket Lambda, plus — on `$connect` — the authorizer guarding the handshake. */
export type WebSocketLambdaTargetDefinition<Catalog = AnyResourceCatalog> =
  LambdaTargetDefinition &
    TargetEnvironment<Catalog> &
    LambdaSourceSpec & {
      readonly route?: WebSocketRouteName | false;
      readonly gateway?: string;
      /**
       * Request authorizer for this route. Only `$connect` can carry one: API
       * Gateway authorizes the handshake, not the messages that follow.
       */
      readonly authorizer?: WebSocketAuthorizerSpec<Catalog>;
      /** Where this function and its WebSocket role are deployed. */
      readonly deploy?: DeploySetting;
      /** What this function needs in order to run in AWS. */
      readonly cloud?: WebSocketCloudSettings<Catalog>;
    };

/** A Lambda invoked through native AWS wiring, keyed by its stable target id. */
export interface EventLambdaTargetDefinition<Catalog = AnyResourceCatalog>
  extends LambdaTargetDefinition, TargetEnvironment<Catalog> {
  /** Deployment policy; native trigger owners omit disabled functions. */
  readonly deploy?: DeploySetting;
  /**
   * Implementation directory. Defaults to where the handler named by this
   * entry's key is filed under `compute/events`, so declare
   * it only to build an event from a source kept somewhere else.
   */
  readonly directory?: SuggestedLambdaDirectory;
  /** What the function needs in AWS. */
  readonly cloud?: EventCloudSettings<Catalog>;
  /** Capture AWS invocations for local replay under this target's own id. */
  readonly localReplay?: true;
  readonly triggers?: readonly EventTrigger[];
  /** Where failed asynchronous invocations go once Lambda stops retrying them. */
  readonly onFailure?: EventFailureDestination;
}

/** A Lambda run by the deployment lifecycle, or once on request from Studio. */
export interface CustomResourceLambdaTargetDefinition<Catalog = AnyResourceCatalog>
  extends LambdaTargetDefinition, TargetEnvironment<Catalog> {
  readonly directory?: SuggestedLambdaDirectory;
  readonly deploy?: DeploySetting;
  readonly cloud?: EventCloudSettings<Catalog>;
  /**
   * `"manual"` functions run once when you choose Run in Studio, and never as part of a
   * lifecycle test or deployment. They need `deploy: "local-only"`.
   *
   * @default "lifecycle"
   */
  readonly trigger?: CustomResourceTrigger;
  readonly productionHooks?: CustomResourceProductionHooks;
}

// ---------------------------------------------------------------------------
// Local task facilities. A service's local container is Compose's: generated
// from its declaration and docker-compose.yml's x-framework-service, or declared
// there by hand.
// ---------------------------------------------------------------------------

/** Local facilities a service can ask for. Each one is an adapter, not a permission. */
export const LOCAL_SERVICE_RESOURCES = [
  "awsCredentials",
] as const;
export type LocalServiceResource = (typeof LOCAL_SERVICE_RESOURCES)[number];

/**
 * Environment names the framework owns for a local service container.
 *
 * A service may not redeclare one: the value comes from the resolved port or
 * from a requested resource, and two answers to the same name is a
 * misconfiguration rather than an override.
 */
export const RESERVED_LOCAL_ENVIRONMENT_KEYS = [
  "AWS_PROFILE",
  "AWS_REGION",
  "AWS_SDK_LOAD_CONFIG",
  "PORT",
  "PRIMARY_DATABASE_URL",
  "PRIMARY_DATABASE_AUTH",
  "PRIMARY_DATABASE_READ_URLS",
  "PRIMARY_DATABASE_READER_FALLBACK",
  "PRIMARY_DATABASE_POOL_OPTIONS",
] as const;

/**
 * What `database: true` hands a workload, in both lanes: the connection URL,
 * which never carries a password in AWS, and how to authenticate ("iam" in
 * AWS, absent locally). Read by `databaseConnection()`.
 */
export const DATABASE_ENVIRONMENT_KEYS = ["PRIMARY_DATABASE_URL", "PRIMARY_DATABASE_AUTH", "PRIMARY_DATABASE_READ_URLS", "PRIMARY_DATABASE_READER_FALLBACK", "PRIMARY_DATABASE_POOL_OPTIONS", "PRIMARY_DATABASE_RESOURCE_ID"] as const;

/**
 * The migration owner and legacy shared login. The master user RDS requires
 * is never a workload's login.
 */
export const DATABASE_LOGIN = "app_user";
export const DATABASE_RUNTIME_LOGIN = "app_runtime";

/**
 * Compose service names the framework's own local infrastructure holds.
 *
 * Checked for every declaration, enabled or not, so turning a service back on
 * can never collide with the database or a dev server after the fact.
 */
export const RESERVED_LOCAL_SERVICE_NAMES = [
  "local-api-dev-server",
  "local-invocation-runner",
  "local-ws-dev-server",
  "pgadmin",
  "postgres",
  "prisma-migrate",
] as const;

// ---------------------------------------------------------------------------
// Cloud deployment contract
//
// What a target needs from the rest of the system in order to *run in AWS*:
// its runtime environment, the resources it reads, the permissions those reads
// require, and the identity its deployed resource keeps. Declared beside the
// target rather than in a CDK table, so adding a workload is a config entry.
//
// These are runtime values, not build inputs. CDK carries an unresolved id or
// ARN into CloudFormation as a token, so a value need not exist while an asset
// is being built — which is why none of this is copied into Docker ARG/ENV or
// esbuild `define`.
//
// This section is about *deployed* workloads. A local Lambda keeps its
// dev-server environment. A service projects its target environment into both
// the deployed task and its local container.
// ---------------------------------------------------------------------------

/** Container CPU architecture. The same two values a Lambda has. */
export type ContainerArchitecture = LambdaArchitecture;

/** What every task and service inherits unless it declares its own. */
export interface ContainerDefaults {
  /** Architecture for every task and service that does not declare its own. */
  readonly architecture?: ContainerArchitecture;
  /**
   * Where every task and service runs unless it declares its own. Fargate
   * always runs in the VPC, so the choice is which subnet:
   *
   * - "public": a public subnet and a public IPv4 address per running task
   *   (about $3.65 a month while it runs), no inbound rules. The default.
   * - "private": a private subnet. Fargate pulls the image over IPv4, so
   *   the selected VPC declaration needs its NAT gateway, or the "ecr.api",
   *   "ecr.dkr" and "logs" interface endpoints.
   */
  readonly subnet?: ContainerSubnet;
}

/** A `CfnOutput` carrying one of a target's deployed values. */
export interface CloudOutputSpec {
  /** Output construct id. Stable: changing it changes the output. */
  readonly id: string;
  /** Appended to `<stackName>:` to form a cross-stack export name. */
  readonly exportName?: string;
}

/** Outputs a deployed Lambda can publish. */
export interface LambdaCloudOutputs {
  readonly arn?: CloudOutputSpec;
}

/** Outputs a deployed service can publish. */
export interface ServiceCloudOutputs {
  readonly url?: CloudOutputSpec;
}

/**
 * Outputs a deployed task definition can publish.
 *
 * Nothing is published by default, and no internal caller reads one: a binding
 * resolves through the registered handle, never by scraping an export. These
 * exist for a consumer outside this application's graph.
 */
export interface TaskCloudOutputs {
  readonly taskDefinitionArn?: CloudOutputSpec;
}

/** Outputs a deployed state machine can publish. */
export interface WorkflowCloudOutputs {
  readonly arn?: CloudOutputSpec;
}

/**
 * Environment names Lambda reserves for its own runtime. Setting one is
 * rejected by the service, so it is rejected here where the config is read.
 * @see https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html
 */
export const RESERVED_LAMBDA_ENVIRONMENT_KEYS = [
  "AWS_ACCESS_KEY",
  "AWS_ACCESS_KEY_ID",
  "AWS_DEFAULT_REGION",
  "AWS_EXECUTION_ENV",
  "AWS_LAMBDA_FUNCTION_MEMORY_SIZE",
  "AWS_LAMBDA_FUNCTION_NAME",
  "AWS_LAMBDA_FUNCTION_VERSION",
  "AWS_LAMBDA_INITIALIZATION_TYPE",
  "AWS_LAMBDA_LOG_GROUP_NAME",
  "AWS_LAMBDA_LOG_STREAM_NAME",
  "AWS_LAMBDA_RUNTIME_API",
  "AWS_REGION",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SECRET_KEY",
  "AWS_SESSION_TOKEN",
  "LAMBDA_RUNTIME_DIR",
  "LAMBDA_TASK_ROOT",
  "_AWS_XRAY_DAEMON_ADDRESS",
  "_AWS_XRAY_DAEMON_PORT",
  "_HANDLER",
  "_X_AMZN_TRACE_ID",
] as const;

/**
 * Environment names the ECS factory owns for a deployed service.
 *
 * Lambda supplies its own region and has no port; a Fargate task has both, and
 * the framework sets them — the port from the one resolver local Compose
 * generation also reads, so the two environments cannot disagree.
 */
export const RESERVED_SERVICE_CLOUD_ENVIRONMENT_KEYS = [
  "AWS_REGION",
  "PORT",
] as const;

/**
 * Environment names the ECS factory owns for a deployed task.
 *
 * A task has no port to publish, so the service list's `PORT` is deliberately
 * absent: reserving it would reject a container that legitimately configures
 * one of its own.
 */
export const RESERVED_TASK_CLOUD_ENVIRONMENT_KEYS = ["AWS_REGION"] as const;

/**
 * The one input channel a launched task receives, as JSON.
 *
 * Identical for a direct `runTask`, a workflow's ECS step and a local
 * container, so a task reads its input the same way in every lane. Reserved
 * against declared environment and startup secrets, because a declaration that
 * set it would be silently replaced at launch.
 */
export const FRAMEWORK_TASK_INPUT_ENVIRONMENT = "FRAMEWORK_TASK_INPUT";

/**
 * ECS caps the *complete serialized overrides* object, not just the input, so
 * the budget is checked against the encoded overrides rather than the payload.
 * @see https://docs.aws.amazon.com/AmazonECS/latest/APIReference/API_RunTask.html
 */
export const ECS_OVERRIDES_CHARACTER_LIMIT = 8192;

/** Lambda's total environment budget, which injected descriptors count against. */
export const LAMBDA_ENVIRONMENT_BYTE_LIMIT = 4096;

/**
 * Environment prefixes the framework writes invocation descriptors under.
 *
 * A declaration may not use them: the name is derived from a target id, so an
 * authored variable sharing it would be overwritten by the projection that owns
 * it — silently in one lane and not the other.
 */
export const FRAMEWORK_DESCRIPTOR_PREFIXES = [
  "FRAMEWORK_TASK_",
  "FRAMEWORK_WORKFLOW_",
  "FRAMEWORK_AGENT_",
] as const;

/**
 * What an agent's Runtime adapter is told about itself — which agent it is and
 * where its Gateway answers. Owned by the framework like a descriptor.
 */
export const FRAMEWORK_AGENTCORE_ENVIRONMENT_PREFIX = "FRAMEWORK_AGENTCORE_";

/**
 * The descriptor document version CDK writes and the runtime helper reads.
 *
 * Declared here as well as in `aws-studio/runtime/invocation`, because the two halves
 * are written separately: CDK and local startup produce descriptors against
 * this module, and the deployed reader parses them against its own copy.
 * `aws-studio/runtime/invocation` does not import this module, keeping the
 * configuration machinery out of an invocation consumer's bundle. The replay
 * entry point separately reads the generated replay manifest directly.
 */
export const INVOCATION_DESCRIPTOR_VERSION = 1;

/** The environment name a target id's descriptor arrives under. */
export function descriptorEnvironmentName(
  kind: "task" | "workflow" | "agent",
  id: string,
): string {
  const prefix =
    kind === "task" ? "FRAMEWORK_TASK_" : kind === "workflow" ? "FRAMEWORK_WORKFLOW_" : "FRAMEWORK_AGENT_";
  return `${prefix}${id.replace(/-/g, "_").toUpperCase()}`;
}

/** Whether a name belongs to the framework's own invocation projection. */
export function isFrameworkOwnedEnvironmentName(name: string): boolean {
  return (
    name === FRAMEWORK_TASK_INPUT_ENVIRONMENT ||
    name.startsWith(FRAMEWORK_AGENTCORE_ENVIRONMENT_PREFIX) ||
    FRAMEWORK_DESCRIPTOR_PREFIXES.some((prefix) => name.startsWith(prefix))
  );
}

/** The workload environment shared by deployed and local execution. */
export interface TargetEnvironment<Catalog = AnyResourceCatalog> {
  readonly tags?: DeclarationTags;
  /** "framework" keeps AWS Studio from changing this declaration; absent means developer managed. */
  readonly managedBy?: ManagedBy;
  readonly environment?: Readonly<Record<string, string | StringResourceReference<Catalog>>>;
  /**
   * This workload uses the application's database, the one framework.config.ts
   * names as `database`.
   *
   * In a production deployment a Lambda moves into the network's private
   * subnets for it (or stays in the isolated ones it declares), joins the
   * security group the database admits, may log in
   * as the database's IAM login and nothing else, and is handed
   * `PRIMARY_DATABASE_URL` with no password in it. Locally it is handed the
   * Compose Postgres instead, using ordinary local networking. Either way the
   * handler calls `getDatabase(databaseConnection())` and never sees a
   * password or a secret.
   *
   * A Lambda without it runs outside the VPC, with the whole internet,
   * unless it declares a `subnet`.
   */
  readonly database?: true | DatabaseAccess;
  /**
   * This workload is handed the application's user pool, the one
   * framework.config.ts names as `userPool`: USER_POOL_ID and
   * USER_POOL_CLIENT_ID, in both lanes, from the same references. Declare it on
   * a handler that verifies a signed-in user — `authenticated()`,
   * `getAuthenticatedSession()`, `verifyCognitoIdToken()` — or calls Cognito
   * itself. Two identifiers and no permission: a Cognito API that needs IAM is
   * still granted explicitly, as `stacks.cognito.userPool.grant(...)`.
   *
   * Separate from a route's `auth: true`, which says who its gateway admits
   * and nothing about its handler. A tool or agent with `auth: true` verifies
   * the caller itself, so it is handed the pool without declaring this.
   */
  readonly userPool?: true;
}

/** Optional reader preference and direct writer access, never implicit query routing. */
export interface DatabaseAccess {
  readonly readers?: true;
  readonly readerFallback?: "refuse";
  readonly connection?: "application" | "direct";
  /** Operator-only database schema migrations for a split-v1 managed writer. */
  readonly role?: "migrator";
  readonly pool?: DatabasePoolSettings;
}

export interface ServiceEnvironment<Catalog = AnyResourceCatalog> extends TargetEnvironment<Catalog> {
  /**
   * Secrets the container is started with: the ECS agent injects the value in
   * AWS, and Compose passes it straight through locally.
   *
   * The key is this container's environment name, and the value is a secret
   * from the catalog. The two are deliberately separate — the variable a
   * container reads is a fact about the container, and the variable you author
   * in cdk-app/.env.<mode> is a fact about the secret — so one secret can reach two
   * containers under two names without being declared twice.
   *
   * Where the value itself comes from is the catalog's business: a
   * `input.secret("NAME")` you author, or a secret field on a stack.
   * Neither reaches a CloudFormation template.
   */
  readonly secrets?: Readonly<Record<string, SecretResourceReference<Catalog>>>;
}

export interface ResolvedTargetEnvironment {
  readonly environment: Readonly<Record<string, string | ResourceReference>>;
  readonly secrets: Readonly<Record<string, ResourceReference>>;
}

export interface ResolvedTargetSettings extends ResolvedTargetEnvironment {
  readonly cloud: ResolvedCloudTarget;
}

/** Deployment capabilities shared by targets, with corresponding local bindings and requirement checks. */
export interface CloudTargetSettings<Catalog = AnyResourceCatalog> {
  /**
   * CDK construct id within the owning stack, used to derive CloudFormation
   * logical ids. Defaults to the target id in PascalCase. Preserve it when
   * moving source so deployed resource identities do not change incidentally.
   */
  readonly constructId?: string;
  /**
   * Native grants and invocation capabilities. AWS attaches permissions to this
   * target's role; local execution supplies the corresponding invocation
   * descriptors. Secret delivery is declared through environment or secrets.
   */
  readonly bindings?: readonly ResourceBinding<Catalog>[];
  /** Permissions with no capability of their own, as typed IAM statements. */
  readonly access?: readonly CloudAccessStatement[];
  /**
   * Inputs this workload needs when it deploys or starts in the local lane.
   *
   * Declared here rather than on the catalog because a requirement belongs to
   * its consumer: an API key one service needs for one provider must not block
   * a deployment that disabled the service, or one that uses another provider.
   * Evaluated only for active workloads in the selected graph or local launch.
   */
  readonly requirements?: readonly CloudRequirement<Catalog>[];
}

/** Cloud settings for a Lambda behind the HTTP API. */
export interface HttpCloudSettings<Catalog = AnyResourceCatalog>
  extends CloudTargetSettings<Catalog> {
  readonly outputs?: LambdaCloudOutputs;
  /** Publish committed application changes to this application's WebSocket API. */
  readonly manageConnections?: true;
}

/** Cloud settings for a Lambda connected through native AWS triggers. */
export interface EventCloudSettings<Catalog = AnyResourceCatalog>
  extends CloudTargetSettings<Catalog> {
  readonly outputs?: LambdaCloudOutputs;
}

/** Cloud settings for a WebSocket Lambda or its authorizer. */
export interface WebSocketCloudSettings<Catalog = AnyResourceCatalog>
  extends CloudTargetSettings<Catalog> {
  readonly outputs?: LambdaCloudOutputs;
  /**
   * Push messages back to connected clients.
   *
   * Grants `execute-api:ManageConnections`, scoped to the API and stage this
   * route is served by. The policy is owned by the WebSocket API stack: the
   * API already depends on this handler through its integration, so granting
   * from the handler's own stack would close the cycle. The management
   * endpoint itself comes from the invocation's request context, which is why
   * no API id has to be injected as environment.
   */
  readonly manageConnections?: true;
}

/** Cloud settings for a container service on Fargate. */
export interface ServiceCloudSettings<Catalog = AnyResourceCatalog>
  extends CloudTargetSettings<Catalog> {
  readonly outputs?: ServiceCloudOutputs;
  /** Task CPU units. Defaults to 256. Must pair with a supported memory size. */
  readonly cpu?: number;
  /** Task memory in MiB. Defaults to 512. */
  readonly memoryMiB?: number;
  /** Tasks to run. Defaults to 1. */
  readonly desiredCount?: number;
  /**
   * Put the service's load balancer on the internet. Defaults to false: the
   * load balancer is internal and the HTTP API reaches it over a VPC link, so
   * the route's `auth: true` is the only way in — exactly as locally. A public
   * load balancer answers anyone who has its address, which is why it cannot
   * be combined with `auth: true`.
   */
  readonly publicLoadBalancer?: boolean;
  /**
   * Which subnet the tasks run in. Fargate always runs in the VPC. Inherits
   * defaults.container.subnet, falling back to "public".
   *
   * "public": a public subnet, with a public IPv4 address per running task and
   * no inbound rules. "private": a private subnet, which starts the task through
   * the network's NAT gateway or its "ecr.api", "ecr.dkr" and "logs" interface
   * endpoints. See the selected VPC declaration.
   */
  readonly subnet?: ContainerSubnet;
  readonly vpc?: FrameworkNetwork;
  /**
   * Image and task architecture, kept in step with each other. Inherits
   * defaults.container.architecture, falling back to x86_64.
   */
  readonly architecture?: ContainerArchitecture;
  /** Named Dockerfile stage to build. Defaults to the final stage. */
  readonly buildTarget?: string;
}

/**
 * Cloud settings for a container that runs to completion on Fargate.
 *
 * Deliberately the service vocabulary minus everything that describes a
 * maintained process: no port, health path, desired count or load balancer. A
 * v1 task is one essential Linux container, one invocation per launch, running
 * its Dockerfile's command.
 */
export interface TaskCloudSettings<Catalog = AnyResourceCatalog>
  extends CloudTargetSettings<Catalog> {
  readonly outputs?: TaskCloudOutputs;
  /** Task CPU units. Defaults to 256. Must pair with a supported memory size. */
  readonly cpu?: number;
  /** Task memory in MiB. Defaults to 512. */
  readonly memoryMiB?: number;
  /**
   * Which subnet the tasks run in. Fargate always runs in the VPC. Inherits
   * defaults.container.subnet, falling back to "public".
   *
   * "public": a public subnet, with a public IPv4 address per running task and
   * no inbound rules. "private": a private subnet, which starts the task through
   * the network's NAT gateway or its "ecr.api", "ecr.dkr" and "logs" interface
   * endpoints. See the selected VPC declaration.
   */
  readonly subnet?: ContainerSubnet;
  readonly vpc?: FrameworkNetwork;
  /**
   * Image and task architecture. Inherits defaults.container.architecture,
   * falling back to x86_64. Pins the local build and ECS runtime platform
   * to the same explicit architecture, independent of the build host.
   */
  readonly architecture?: ContainerArchitecture;
  /** Named Dockerfile stage to build. Defaults to the final stage. */
  readonly buildTarget?: string;
}

/** Cloud settings for a Step Functions state machine. */
export interface WorkflowCloudSettings {
  readonly constructId?: string;
  readonly outputs?: WorkflowCloudOutputs;
}

/** Supported Fargate CPU units, each with the memory sizes it allows. */
const FARGATE_CPU_MEMORY: ReadonlyMap<
  number,
  { readonly min: number; readonly max: number; readonly step: number }
> = new Map([
  [256, { min: 512, max: 2048, step: 512 }],
  [512, { min: 1024, max: 4096, step: 1024 }],
  [1024, { min: 2048, max: 8192, step: 1024 }],
  [2048, { min: 4096, max: 16384, step: 1024 }],
  [4096, { min: 8192, max: 30720, step: 1024 }],
  [8192, { min: 16384, max: 61440, step: 4096 }],
  [16384, { min: 32768, max: 122880, step: 8192 }],
]);

/** A resolved task's cloud settings, with every default folded in. */
export interface ResolvedTaskCloudSettings {
  readonly vpc?: FrameworkNetwork;
  readonly cpu: number;
  readonly memoryMiB: number;
  readonly subnet: ContainerSubnet;
  /** Always concrete: local build platform and ECS runtime platform agree. */
  readonly architecture: ContainerArchitecture;
  readonly buildTarget?: string;
}

/** A resolved service's cloud settings, with every default folded in. */
export interface ResolvedServiceCloudSettings {
  readonly vpc?: FrameworkNetwork;
  readonly cpu: number;
  readonly memoryMiB: number;
  readonly desiredCount: number;
  readonly publicLoadBalancer: boolean;
  readonly subnet: ContainerSubnet;
  readonly architecture: ContainerArchitecture;
  readonly buildTarget?: string;
}

/**
 * A target's cloud settings with defaults folded in and declarations
 * canonicalized, which is both what CDK builds from and what two routes
 * sharing one target have to agree about.
 */
/** One binding as normalization stores it: authored data plus derived names. */
export type ResolvedBinding =
  | ReadSecretBinding
  | ResourceAccessBinding
  | ManagedPolicyBinding
  | NativeGrantBinding
  | (RunsTaskBinding & { readonly environment: string })
  | (StartsWorkflowBinding & { readonly environment: string })
  | (InvokesAgentBinding & { readonly environment: string })
  | CompletesCallbackBinding
  | ConnectsToBinding;

/** The network edges among a target's bindings, in declaration order. */
export function getConnectsToBindings(
  bindings: readonly ResolvedBinding[],
): readonly ConnectsToBinding[] {
  return bindings.filter(
    (binding): binding is ConnectsToBinding => binding.capability === "connectsTo",
  );
}

function isDatabaseOperatorTask(target: NormalizedTarget): boolean {
  return target.kind === "task" && (target.environment.DATABASE_REVIEW_WRITER_IDENTITY === "1"
    || getConnectsToBindings(target.cloud.bindings).some(connection => connection.role === "migrator"));
}

export function getAgentInvocationBindings(bindings: readonly ResolvedBinding[]): readonly (InvokesAgentBinding & { readonly environment: string })[] {
  return bindings.filter((binding): binding is InvokesAgentBinding & { readonly environment: string } => binding.capability === "invokesAgent");
}

/** The callback completions among a target's bindings, in declaration order. */
export function getCallbackBindings(
  bindings: readonly ResolvedBinding[],
): readonly CompletesCallbackBinding[] {
  return bindings.filter(
    (binding): binding is CompletesCallbackBinding =>
      binding.capability === "completesCallback",
  );
}

/** The secret reads among a target's bindings, in declaration order. */
export function getSecretBindings(
  bindings: readonly ResolvedBinding[],
): readonly ReadSecretBinding[] {
  return bindings.filter(
    (binding): binding is ReadSecretBinding => binding.capability === "readSecret",
  );
}

/** The invocation edges among a target's bindings, in declaration order. */
export function getInvocationBindings(
  bindings: readonly ResolvedBinding[],
): readonly (InvocationBinding & { readonly environment: string })[] {
  return bindings.filter(
    (binding): binding is InvocationBinding & { readonly environment: string } =>
      isInvocationBinding(binding),
  );
}

export interface ResolvedCloudTarget {
  readonly constructId: string;
  readonly bindings: readonly ResolvedBinding[];
  readonly access: readonly CloudAccessStatement[];
  /** Input relationships checked before this workload is constructed. */
  readonly requirements: readonly ResolvedCloudRequirement[];
  /** Output specs by the value they publish: `arn` for a Lambda, `url` for a service. */
  readonly outputs: Readonly<Record<string, CloudOutputSpec>>;
  readonly manageConnections: boolean;
  /** Present only for a service target. */
  readonly service?: ResolvedServiceCloudSettings;
  /** Present only for a task target. */
  readonly task?: ResolvedTaskCloudSettings;
}

const ENVIRONMENT_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** The target id in PascalCase: the deployed identity a target gets by default. */
export function getDefaultConstructId(id: string): string {
  return id
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function assertOutputSpec(
  spec: CloudOutputSpec,
  origin: string,
  name: string,
): CloudOutputSpec {
  if (typeof spec.id !== "string" || spec.id.trim().length === 0) {
    throw new Error(`${origin} declares cloud.outputs.${name} without an "id".`);
  }
  if (
    spec.exportName !== undefined &&
    (typeof spec.exportName !== "string" || spec.exportName.trim().length === 0)
  ) {
    throw new Error(
      `${origin} declares an empty cloud.outputs.${name}.exportName. Omit it for an output with no export.`,
    );
  }
  return spec.exportName === undefined
    ? { id: spec.id }
    : { id: spec.id, exportName: spec.exportName };
}

function assertAccessStatements(
  access: readonly CloudAccessStatement[],
  origin: string,
): readonly CloudAccessStatement[] {
  return access.map((statement, index) => {
    try { return normalizeCloudAccessStatement(statement); }
    catch (error) { throw new Error(`${origin} cloud.access[${index}]: ${error instanceof Error ? error.message : String(error)}`); }
  });
}

/**
 * Checks a requirement's shape and the kind of every reference it names.
 *
 * A condition has to select a concrete string, because it is compared to a
 * literal; a consequence may be either kind, because a missing API key handle
 * and a missing model id are the same kind of misconfiguration.
 */
function assertRequirements(
  requirements: readonly CloudRequirement[],
  origin: string,
): readonly ResolvedCloudRequirement[] {
  return requirements.map((requirement, index) => {
    const where = `${origin} cloud.requirements[${index}]`;
    if (requirement === null || typeof requirement !== "object") {
      throw new Error(`${where} is not a requirement declaration.`);
    }
    if (!Array.isArray(requirement.require) || requirement.require.length === 0) {
      throw new Error(`${where} must require at least one resource.`);
    }
    const require = requirement.require.map((reference) => {
      if (!isResourceReference(reference)) {
        throw new Error(
          `${where} requires something other than a declared resource. Name a resource from the catalog.`,
        );
      }
      return reference as ResourceReference;
    });

    if (
      requirement.message !== undefined &&
      (typeof requirement.message !== "string" ||
        requirement.message.trim().length === 0)
    ) {
      throw new Error(`${where} declares an empty "message".`);
    }

    if (requirement.when === undefined) {
      return {
        require,
        ...(requirement.message === undefined ? {} : { message: requirement.message }),
      };
    }

    const selector = requirement.when.resource;
    if (!isResourceReference(selector) || selector.kind !== "string") {
      throw new Error(
        `${where} conditions on something other than a declared string resource. A secret is a handle, not a value to compare.`,
      );
    }
    if (
      typeof requirement.when.equals !== "string" ||
      requirement.when.equals.trim().length === 0
    ) {
      throw new Error(`${where} declares an empty "when.equals".`);
    }

    return {
      when: {
        resource: selector as ResourceReference<"string">,
        equals: requirement.when.equals,
      },
      require,
      ...(requirement.message === undefined ? {} : { message: requirement.message }),
    };
  });
}

/** The one Fargate sizing rule, so a task and a service cannot disagree. */
function assertFargateSize(
  settings: { readonly cpu?: number; readonly memoryMiB?: number },
  origin: string,
): { readonly cpu: number; readonly memoryMiB: number } {
  const cpu = settings.cpu ?? 256;
  const memoryMiB = settings.memoryMiB ?? 512;
  const supported = FARGATE_CPU_MEMORY.get(cpu);
  if (!supported) {
    throw new Error(
      `${origin} declares cloud.cpu ${cpu}. Fargate supports ${[...FARGATE_CPU_MEMORY.keys()].join(", ")}.`,
    );
  }
  if (
    memoryMiB < supported.min ||
    memoryMiB > supported.max ||
    (memoryMiB - supported.min) % supported.step !== 0
  ) {
    throw new Error(
      `${origin} declares cloud.memoryMiB ${memoryMiB}, which Fargate does not pair with cloud.cpu ${cpu}. Expected ${supported.min} to ${supported.max} MiB in steps of ${supported.step}.`,
    );
  }
  return { cpu, memoryMiB };
}

function assertContainerBuildSettings(
  settings: {
    readonly architecture?: ContainerArchitecture;
    readonly buildTarget?: string;
  },
  origin: string,
): void {
  if (
    settings.architecture !== undefined &&
    !LAMBDA_ARCHITECTURES.includes(settings.architecture)
  ) {
    throw new Error(
      `${origin} declares cloud.architecture "${settings.architecture}". Expected ${LAMBDA_ARCHITECTURES.join(" or ")}.`,
    );
  }
  if (settings.buildTarget !== undefined && settings.buildTarget.trim().length === 0) {
    throw new Error(`${origin} declares an empty cloud.buildTarget.`);
  }
}

/**
 * A task's sizing and build settings, with every default folded in.
 *
 * Tasks and services inherit an explicit defaults.container.architecture,
 * falling back to x86_64. An image is built once and scheduled somewhere else,
 * so the build host must never choose its runtime architecture.
 */
function assertTaskCloudSettings(
  settings: TaskCloudSettings,
  origin: string,
  containerDefaults: ContainerDefaults = {},
): ResolvedTaskCloudSettings {
  for (const field of ["desiredCount", "publicLoadBalancer"] as const) {
    rejectObsoleteField(
      settings,
      field,
      `${origin}.cloud`,
      "A task runs to completion and is never load balanced or maintained at a count.",
    );
  }
  rejectObsoleteField(settings, "assignPublicIp", `${origin}.cloud`, ASSIGN_PUBLIC_IP_RETIRED);
  const { cpu, memoryMiB } = assertFargateSize(settings, origin);
  assertContainerBuildSettings(settings, origin);
  return {
    cpu,
    memoryMiB,
    subnet: resolveContainerSubnet(settings.subnet, containerDefaults, origin),
    ...(settings.vpc ? { vpc: settings.vpc } : {}),
    architecture: settings.architecture ?? containerDefaults.architecture ?? "x86_64",
    ...(settings.buildTarget === undefined
      ? {}
      : { buildTarget: settings.buildTarget }),
  };
}

const ASSIGN_PUBLIC_IP_RETIRED =
  'A container\'s place in the network is cloud.subnet: "public" (a public subnet and a public IP) or "private" (a private subnet, starting through the network\'s NAT gateway or interface endpoints). It inherits defaults.container.subnet.';

/**
 * A container's subnet: its own, else the container default, else public —
 * the one that starts without a NAT gateway or endpoints, which the network
 * does not build unless asked.
 */
function resolveContainerSubnet(
  declared: unknown,
  containerDefaults: ContainerDefaults,
  origin: string,
): ContainerSubnet {
  const subnet = declared ?? containerDefaults.subnet ?? "public";
  if (!(CONTAINER_SUBNETS as readonly unknown[]).includes(subnet)) {
    throw new Error(`${origin} declares cloud.subnet ${JSON.stringify(subnet)}. ${containerSubnetRule(subnet)}`);
  }
  return subnet as ContainerSubnet;
}

/** Why a value is not a container's subnet. */
function containerSubnetRule(subnet: unknown): string {
  return subnet === "none" || subnet === "isolated"
    ? `Fargate always runs in the VPC and starts by pulling its image, so a container runs in a "public" or a "private" subnet.`
    : `A container runs in a "public" or a "private" subnet.`;
}

/** Why a value is not a Lambda's subnet. */
function lambdaSubnetRule(subnet: unknown): string {
  return subnet === "public"
    ? `AWS gives a Lambda in a VPC no public IPv4 address, so a public subnet would only lose the NAT gateway: use "private".`
    : `A Lambda's subnet is "none" (outside the VPC), "private" or "isolated".`;
}

const VPC_RETIRED =
  'A Lambda\'s place in the network is subnet: "none" (outside the VPC), "private" or "isolated"; Import a VPC on each workload; VPC references cannot be inherited from defaults.';

function assertLambdaSubnet(subnet: unknown, where: string): void {
  if (subnet !== undefined && !(LAMBDA_SUBNETS as readonly unknown[]).includes(subnet)) {
    throw new Error(`${where} ${JSON.stringify(subnet)}. ${lambdaSubnetRule(subnet)}`);
  }
}

function assertServiceCloudSettings(
  settings: ServiceCloudSettings,
  origin: string,
  containerDefaults: ContainerDefaults = {},
): ResolvedServiceCloudSettings {
  rejectObsoleteField(settings, "assignPublicIp", `${origin}.cloud`, ASSIGN_PUBLIC_IP_RETIRED);
  const { cpu, memoryMiB } = assertFargateSize(settings, origin);

  const desiredCount = settings.desiredCount ?? 1;
  if (!Number.isInteger(desiredCount) || desiredCount < 0) {
    throw new Error(
      `${origin} must declare cloud.desiredCount as a non-negative integer.`,
    );
  }

  assertContainerBuildSettings(settings, origin);

  return {
    cpu,
    memoryMiB,
    desiredCount,
    publicLoadBalancer: settings.publicLoadBalancer ?? false,
    subnet: resolveContainerSubnet(settings.subnet, containerDefaults, origin),
    ...(settings.vpc ? { vpc: settings.vpc } : {}),
    architecture: settings.architecture ?? containerDefaults.architecture ?? "x86_64",
    ...(settings.buildTarget === undefined
      ? {}
      : { buildTarget: settings.buildTarget }),
  };
}

/**
 * The authored `cloud` section with defaults applied, or the all-defaults
 * section when none was written.
 *
 * Pure: nothing here resolves a resource
 * value or touches CDK, which is what lets the browser-safe module fold in
 * defaults and compare two declarations of one target.
 */
export function resolveTargetSettings(
  id: string,
  role: TargetRole,
  declaration: ServiceEnvironment & {
    readonly cloud?:
      | HttpCloudSettings
      | EventCloudSettings
      | WebSocketCloudSettings
      | ServiceCloudSettings
      | TaskCloudSettings
      | WorkflowCloudSettings;
  },
  origin: string,
  containerDefaults: ContainerDefaults = {},
  database?: CdkResource<Connectable>,
  databasePoolDefaults?: DatabasePoolSettings,
  userPool?: FrameworkUserPool,
): ResolvedTargetSettings {
  const cloud = declaration.cloud ?? {};
  for (const key of ["environment", "secrets"] as const) {
    rejectObsoleteField(cloud, key, `${origin}.cloud`, `Declare "${key}" directly on the target.`);
  }

  if (cloud.constructId !== undefined && cloud.constructId.trim().length === 0) {
    throw new Error(`${origin} declares an empty cloud.constructId.`);
  }

  /** Which declaration already owns an environment name, so a clash names both. */
  const owners = new Map<string, string>();
  const claimName = (name: string, owner: string, framework = false): void => {
    if (!ENVIRONMENT_NAME_PATTERN.test(name)) {
      throw new Error(
        `${origin} declares ${owner} "${name}", which is not a valid environment name.`,
      );
    }
    // Derived names are claimed through the same map as authored ones, so a
    // collision between two projections is reported the same way as a collision
    // between two declarations - naming both owners.
    if (!framework && isFrameworkOwnedEnvironmentName(name)) {
      throw new Error(
        `${origin} declares ${owner} "${name}", which the framework writes for invocation bindings and task input. Remove it.`,
      );
    }
    const existing = owners.get(name);
    if (existing) {
      throw new Error(
        `${origin} declares environment "${name}" in both ${existing} and ${owner}. One name has one owner.`,
      );
    }
    owners.set(name, owner);
  };

  const isLambda = role !== "service" && role !== "task" && role !== "workflow" && role !== "agent";
  const isContainer = role === "service" || role === "task";
  const environment: Record<string, string | ResourceReference> = {};
  /** ARN reads found in `environment`, which become this target's grants. */
  const secretReads: { readonly name: string; readonly secret: ResourceReference }[] = [];

  // The user pool is written as the two entries a workload would otherwise
  // declare itself, so every lane delivers it the way it delivers those: a
  // token in AWS, the development manifest locally. First, because that is
  // where a converted declaration almost always had them, and ECS renders a
  // container's environment in order.
  if (declaration.userPool !== undefined && declaration.userPool !== true) {
    throw new Error(`${origin} declares userPool ${JSON.stringify(declaration.userPool)}. It is true or left out.`);
  }
  const userPoolSource = userPoolDelivery(role, declaration, userPool);
  if (userPoolSource !== undefined) {
    if (role === "workflow") {
      throw new Error(`${origin} declares userPool: true. A workflow has no process of its own; declare it on the target the workflow invokes.`);
    }
    if (!userPool) {
      throw new Error(`${origin} declares userPool: true, but the config names no userPool. Add ${USER_POOL_DECLARATION_EXAMPLE} to framework.config.ts.`);
    }
    for (const [field, name] of Object.entries(USER_POOL_ENVIRONMENT) as [keyof FrameworkUserPool, string][]) {
      if (Object.prototype.hasOwnProperty.call(declaration.environment ?? {}, name)) {
        throw new Error(
          `${origin} declares environment "${name}" beside userPool: true, which supplies it. Remove it from environment, or drop userPool: true to name a different pool yourself.`,
        );
      }
      claimName(name, "userPool");
      environment[name] = userPool[field];
    }
  }

  for (const [name, value] of Object.entries(declaration.environment ?? {})) {
    claimName(name, "environment");
    if (name === "AWS_USE_DUALSTACK_ENDPOINT") {
      throw new Error(
        `${origin} declares environment "AWS_USE_DUALSTACK_ENDPOINT". The framework sets it on AWS Lambdas in a VPC whose subnet sends IPv6 out; remove it.`,
      );
    }
    if ((DATABASE_ENVIRONMENT_KEYS as readonly string[]).includes(name)) {
      throw new Error(
        `${origin} declares environment "${name}". The framework sets it on a workload that declares database: true; declare that instead.`,
      );
    }
    if (
      isLambda &&
      (RESERVED_LAMBDA_ENVIRONMENT_KEYS as readonly string[]).includes(name)
    ) {
      throw new Error(
        `${origin} declares environment "${name}", which Lambda reserves for its own runtime. Remove it.`,
      );
    }
    if (role === "workflow") {
      throw new Error(
        `${origin} declares environment "${name}". A workflow has no process of its own; declare it on the target the workflow invokes.`,
      );
    }
    if (isContainer && reservedContainerEnvironment(role).includes(name)) {
      throw new Error(
        `${origin} declares environment "${name}", which the framework sets from the deploying stack or the resolved port. Remove it.`,
      );
    }
    if (isResourceReference(value)) {
      if (value.kind !== "string") {
        const secret = formatResourceReference({ ...value, secretField: undefined });
        throw new Error(
          value.secretField === undefined
            ? `${origin} declares environment "${name}" as ${formatResourceReference(value)}, which is a ${value.kind} resource. A secret's value never belongs in an environment variable. Use ${secret}.arn to read the secret yourself, or declare it under "secrets" to have the value injected at startup.`
            : `${origin} declares environment "${name}" as ${formatResourceReference(value)}. A key of a secret is still the secret's contents, which never belongs in an environment variable. Move the entry to "secrets" to have that key injected at startup, or read ${secret}.arn and take the key in the workload.`,
        );
      }
      // Reading a secret's ARN is the one environment entry that also needs a
      // permission, so the grant is derived from the same line rather than
      // authored beside it: a workload told where a secret lives but unable to
      // read it is broken exactly like one granted access it cannot use.
      if (isSecretArnReference(value)) secretReads.push({ name, secret: value });
      environment[name] = value;
      continue;
    }
    if (typeof value !== "string") {
      throw new Error(
        `${origin} declares environment "${name}" as ${value === null ? "null" : typeof value}. Environment values are strings or resource references.`,
      );
    }
    environment[name] = value;
  }

  const bindings: ResolvedBinding[] = [];
  const declaredBindings = (cloud as CloudTargetSettings).bindings ?? [];
  if (role === "workflow" && declaredBindings.length > 0) {
    throw new Error(
      `${origin} declares cloud.bindings. A workflow derives its outgoing permissions from the targets its graph names; there is no second list to keep in step.`,
    );
  }
  for (const [index, binding] of declaredBindings.entries()) {
    const where = `cloud.bindings[${index}]`;
    if (binding === null || typeof binding !== "object") {
      throw new Error(
        `${origin} declares an unsupported ${where}. Use runsTask(...), startsWorkflow(...) or completesCallback(...).`,
      );
    }

    if (binding.capability === "resourceAccess") {
      bindings.push(resourceAccess(binding.resource, { actions: binding.actions, limits: binding.limits }));
      continue;
    }
    if (binding.capability === "managedPolicy") {
      bindings.push(managedPolicy(binding.resource));
      continue;
    }
    if (binding.capability === "nativeGrant") {
      if (!isCdkResource(binding.resource) || !binding.resource.path.length || !/^grant[A-Za-z]*$/.test(binding.method)) {
        throw new Error(`${origin} ${where} is not a grant on a catalog resource.`);
      }
      assertJsonArguments(binding.arguments, `${origin} ${where}`);
      bindings.push(binding);
      continue;
    }
    if (binding.capability === "invokesAgent") {
      if (typeof binding.agent !== "string" || !TARGET_ID_PATTERN.test(binding.agent)) {
        throw new Error(
          `${origin} declares ${where} against "${String(binding.agent)}", which is not a kebab-case agent id.`,
        );
      }
      if (binding.environment !== undefined) {
        throw new Error(
          `${origin} declares ${where} with an "environment". Its descriptor name is derived from the agent id; remove it.`,
        );
      }
      const environment = descriptorEnvironmentName("agent", binding.agent);
      claimName(environment, where, true);
      bindings.push({ capability: "invokesAgent", agent: binding.agent, environment });
      continue;
    }
    if (binding.capability === "runsTask" || binding.capability === "startsWorkflow") {
      const kind = binding.capability === "runsTask" ? "task" : "workflow";
      const id = binding.capability === "runsTask" ? binding.task : binding.workflow;
      if (typeof id !== "string" || !TARGET_ID_PATTERN.test(id)) {
        throw new Error(
          `${origin} declares ${where} against "${String(id)}", which is not a kebab-case ${kind} id.`,
        );
      }
      if (binding.environment !== undefined) {
        throw new Error(
          `${origin} declares ${where} with an "environment". Its descriptor name is derived from the target id; remove it.`,
        );
      }
      // Whether the destination exists, is enabled in the same lane, and does
      // not close a cycle is a whole-config question, answered once every
      // target has been claimed - see assertInvocationEdges.
      const environment = descriptorEnvironmentName(kind, id);
      claimName(environment, where, true);
      bindings.push(
        binding.capability === "runsTask"
          ? { capability: "runsTask", task: id, environment }
          : { capability: "startsWorkflow", workflow: id, environment },
      );
      continue;
    }

    if (binding.capability === "completesCallback") {
      const integration = (binding as { readonly integration?: unknown }).integration;
      if (
        typeof integration !== "string" ||
        !/^[a-zA-Z]+:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(integration)
      ) {
        throw new Error(
          `${origin} declares ${where} against "${String(integration)}", which is not an integration reference.`,
        );
      }
      if (role === "workflow") {
        throw new Error(
          `${origin} declares ${where}. A workflow sends callbacks; it does not complete them.`,
        );
      }
      // No environment name: a completion is routed by the worker's own
      // framework-issued environment and the handle in the message.
      bindings.push({ capability: "completesCallback", integration });
      continue;
    }

    // `readSecret(...)` was how a secret read used to be authored. The union
    // above no longer has a member for it, so it arrives here as an
    // unrecognized binding — named for what it was, because that is what the
    // author wrote and what they have to replace.
    const retired = binding as { readonly capability?: unknown; readonly secret?: unknown };
    if (retired.capability === "readSecret") {
      const named = isResourceReference(retired.secret)
        ? `${formatResourceReference(retired.secret)}.arn`
        : "inputs.<secret>.arn or stacks.<stack>.<secret>.arn";
      throw new Error(
        `${origin} declares ${where} as a secret read, which is no longer a binding. Write environment: { NAME: ${named} } instead, and the grant comes with it.`,
      );
    }
    throw new Error(
      `${origin} declares an unsupported ${where}. Use runsTask(...), startsWorkflow(...) or completesCallback(...).`,
    );
  }

  if (declaration.database !== undefined) {
    const access = declaration.database === true ? {} : declaration.database;
    if (!access || typeof access !== "object" || Array.isArray(access)) throw new Error(`${origin} declares database ${JSON.stringify(declaration.database)}. It is true, a database access object, or left out.`);
    for (const key of Object.keys(access)) if (!["readers", "readerFallback", "connection", "role", "pool"].includes(key)) throw new Error(`${origin} declares unknown database option "${key}".`);
    if (access.readers !== undefined && access.readers !== true) throw new Error(`${origin}: database.readers is true or left out.`);
    if (access.readerFallback !== undefined && (access.readerFallback !== "refuse" || !access.readers)) throw new Error(`${origin}: database.readerFallback must be "refuse" and requires database.readers: true.`);
    if (access.connection !== undefined && !["application", "direct"].includes(access.connection)) throw new Error(`${origin}: database.connection is application or direct.`);
    if (access.role !== undefined && access.role !== "migrator") throw new Error(`${origin}: database.role is migrator or left out.`);
    if (access.role === "migrator" && (access.connection === "application" || access.readers)) throw new Error(`${origin}: a database migrator uses only the direct writer.`);
    const pool = resolveDatabasePool(access.pool, databasePoolDefaults);
    if (role === "workflow") {
      throw new Error(`${origin} declares database: true. A workflow has no process of its own; declare it on the target the workflow invokes.`);
    }
    if (role === "agent") {
      throw new Error(
        `${origin} declares database: true, but an AgentCore agent runs outside the VPC. Give the work that needs the database to a tool: tools are Lambdas and can declare database: true.`,
      );
    }
    if (!database) {
      throw new Error(
        `${origin} declares database: true, but the config names no database. Import a defineDatabase({ id, vpc: importedVpc }) declaration as database in framework.config.ts.`,
      );
    }
    bindings.push({
      capability: "connectsTo",
      ...(access.readers ? { readers: true as const } : {}),
      ...(access.readerFallback ? { readerFallback: access.readerFallback } : {}),
      ...(access.connection === "direct" || access.role === "migrator" ? { connection: "direct" as const } : {}),
      ...(access.role === "migrator" ? { role: access.role } : {}),
      pool,
      resource: {
        $cdk: database.$cdk,
        path: [...database.path],
        optional: database.optional,
        ...(database.absent === true ? { absent: true as const } : {}),
      },
    });
  }

  // Derived from the environment entries above, in the order they were
  // written, so a target's grants read in the order its inputs do.
  //
  // The binding names the *secret*, not the projection: what it carries is the
  // grant, and a grant is on a secret. Dropping `secretArn` turns the
  // projection back into the entry it came from — same path, same graphs, same
  // owner — so the binding resolves to a handle while the environment entry
  // beside it resolves to that handle's ARN.
  for (const read of secretReads) {
    const { secretArn: _projection, ...secret } = read.secret;
    bindings.push({
      capability: "readSecret",
      secret: { ...secret, kind: "secret" },
      environment: read.name,
    });
  }

  const secrets: Record<string, ResourceReference> = {};
  for (const [name, entry] of Object.entries(declaration.secrets ?? {})) {
    if (!ENVIRONMENT_NAME_PATTERN.test(name)) {
      throw new Error(`${origin} declares secrets "${name}", which is not a valid environment name.`);
    }
    if (!isResourceReference(entry)) {
      throw new Error(
        `${origin} declares secrets "${name}" as a literal. Name a secret from the catalog, declared with input.secret().`,
      );
    }
    if (isSecretArnReference(entry)) {
      throw new Error(
        `${origin} declares secrets "${name}" as ${formatResourceReference(entry)}. Startup injection takes the secret itself; drop the ".arn", or move the entry to "environment" to read the ARN instead.`,
      );
    }
    if (entry.kind !== "secret") {
      throw new Error(
        `${origin} declares secrets "${name}" as ${formatResourceReference(entry)}, which is a ${entry.kind} resource. Declare it with input.secret().`,
      );
    }
    secrets[name] = entry;
  }

  if (!isContainer && Object.keys(secrets).length > 0) {
    throw new Error(
      role === "workflow"
        ? `${origin} declares startup secrets on a workflow, which has no process to start. Declare them on the target it invokes.`
        : role === "agent"
          ? `${origin} declares secrets. AgentCore Runtime has no startup secret injection; write environment: { NAME: inputs.<secret>.arn } or use a stacks.<stack>.<secret>.arn reference and read the secret in the agent, which also grants the read.`
          : `${origin} declares startup secrets on a Lambda, which has no startup the ECS agent can inject into. Write environment: { NAME: inputs.<secret>.arn } or use a stacks.<stack>.<secret>.arn reference and read the secret in the handler.`,
    );
  }
  const service = role === "service"
    ? assertServiceCloudSettings(cloud as ServiceCloudSettings, origin, containerDefaults)
    : undefined;
  const task = role === "task"
    ? assertTaskCloudSettings(cloud as TaskCloudSettings, origin, containerDefaults)
    : undefined;
  for (const name of Object.keys(secrets)) {
    claimName(name, "secrets");
    if (reservedContainerEnvironment(role).includes(name)) {
      throw new Error(`${origin} declares secrets "${name}", which the framework owns.`);
    }
  }

  const manageConnections =
    (cloud as WebSocketCloudSettings).manageConnections === true;
  if (manageConnections && role !== "webSocket" && role !== "http") {
    throw new Error(
      `${origin} declares cloud.manageConnections, which only an HTTP or WebSocket message handler can use. An authorizer answers the handshake and never pushes to a connection.`,
    );
  }

  const declaredOutputs = (cloud as { readonly outputs?: Record<string, unknown> })
    .outputs;
  const allowedOutputs =
    role === "service"
      ? ["url"]
      : role === "task"
        ? ["taskDefinitionArn"]
        : ["arn"];
  const outputs: Record<string, CloudOutputSpec> = {};
  for (const [name, spec] of Object.entries(declaredOutputs ?? {})) {
    if (!allowedOutputs.includes(name)) {
      throw new Error(
        `${origin} declares cloud.outputs.${name}. A ${role} target publishes ${allowedOutputs.join(", ")}.`,
      );
    }
    outputs[name] = assertOutputSpec(spec as CloudOutputSpec, origin, name);
  }

  return {
    environment,
    secrets,
    cloud: {
      constructId: cloud.constructId ?? getDefaultConstructId(id),
      // Keep declaration order for deployed IAM and bindings. Compare route
      // agreement using canonicalizeCloudTarget instead of reordering output.
      bindings,
      access: assertAccessStatements(
        (cloud as CloudTargetSettings).access ?? [],
        origin,
      ),
      requirements: assertRequirements(
        [...((cloud as CloudTargetSettings).requirements ?? []),
          ...[...Object.values(environment), ...Object.values(secrets)]
            .filter((value): value is ResourceReference => isResourceReference(value) && value.required === true)
            .map((reference) => {
              if (!reference.secretArn) return { require: [reference] };
              const { secretArn: _projection, ...secret } = reference;
              return { require: [{ ...secret, kind: "secret" as const }] };
            })],
        origin,
      ),
      outputs,
      manageConnections,
      ...(service ? { service } : {}),
      ...(task ? { task } : {}),
    },
  };
}

/** The names the framework owns on a container target, by role. */
function reservedContainerEnvironment(role: TargetRole): readonly string[] {
  return role === "task"
    ? [...RESERVED_TASK_CLOUD_ENVIRONMENT_KEYS, ...RESERVED_LOCAL_ENVIRONMENT_KEYS]
    : [...RESERVED_SERVICE_CLOUD_ENVIRONMENT_KEYS, ...RESERVED_LOCAL_ENVIRONMENT_KEYS];
}

/**
 * A target's cloud settings in a form two declarations can be compared in.
 *
 * Ordering that AWS does not distinguish — the order bindings were listed in,
 * the order of actions within one statement — is normalized away, so two routes
 * writing the same requirements differently are recognized as agreeing rather
 * than reported as a conflict.
 */
function bindingSortKey(binding: ResolvedBinding): string {
  if (binding.capability === "nativeGrant" || binding.capability === "resourceAccess" || binding.capability === "managedPolicy") return JSON.stringify(binding);
  if (binding.capability === "connectsTo") return `connectsTo:${binding.resource.path.join(".")}`;
  return binding.capability === "completesCallback"
    ? `completesCallback:${binding.integration}`
    : binding.environment;
}

export function canonicalizeCloudTarget(cloud: ResolvedCloudTarget): unknown {
  return {
    ...cloud,
    // Sorted by the name each binding is recognised by: the environment it
    // injects, or — for a binding that injects none — the integration it
    // answers for.
    bindings: [...cloud.bindings].sort((left, right) =>
      bindingSortKey(left).localeCompare(bindingSortKey(right)),
    ),
    access: cloud.access
      .map((statement) => ({
        effect: statement.effect ?? "Allow",
        ...(statement.conditions ? { conditions: statement.conditions } : {}),
        actions: [...statement.actions].sort(),
        resources: [...statement.resources].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
      }))
      .sort((left, right) =>
        JSON.stringify(left).localeCompare(JSON.stringify(right)),
      ),
    // Two routes asking for the same requirements in either order agree; the
    // resolved target keeps the authored order, because that is the order the
    // diagnostics come out in.
    requirements: cloud.requirements
      .map((requirement) => ({
        ...requirement,
        require: [...requirement.require].sort((left, right) =>
          left.path.join(".").localeCompare(right.path.join(".")),
        ),
      }))
      .sort((left, right) => canonicalKey(left).localeCompare(canonicalKey(right))),
  };
}

function canonicalKey(requirement: ResolvedCloudRequirement): string {
  return [
    requirement.when
      ? `${requirement.when.resource.path.join(".")}=${requirement.when.equals}`
      : "",
    requirement.require.map((reference) => reference.path.join(".")).join(","),
    requirement.message ?? "",
  ].join("|");
}

/** One binding with its referenced secret resolved to a real handle. */
export interface ResolvedCloudBinding {
  readonly capability: "readSecret";
  readonly environment: string;
  readonly secret: SecretHandle;
}

/**
 * A target's cloud declarations with every reference replaced by the value the
 * composition root supplied.
 *
 * References that are inactive in this graph drop out entirely rather than
 * resolving to an empty string, which is what keeps a prod-only database out of
 * the dev stack's environment and off its role.
 */
export interface ResolvedCloudValues {
  readonly environment: Readonly<Record<string, string>>;
  readonly bindings: readonly ResolvedCloudBinding[];
  readonly secrets: Readonly<Record<string, ResolvedStartupSecret>>;
}

/**
 * One secret a container is started with, and how much of it to hand over.
 *
 * The handle and the key are separate because they are answered by different
 * parties: the handle is what the composition root supplied or the sync
 * document recorded, and the key is what the declaration asked for. Keeping
 * them apart is what lets two entries share one imported secret construct while
 * reading different fields of it.
 */
export interface ResolvedStartupSecret {
  readonly handle: SecretHandle;
  /** JSON key inside the secret, when a `.field()` projection selected one. */
  readonly field?: string;
}

/**
 * Resolves one target's cloud declarations against the supplied resource
 * values. Called where AWS resources are constructed, never at config import.
 */
export function resolveCloudValues(
  target: NormalizedTarget,
  resolve: ResourceResolver,
  origin: string,
): ResolvedCloudValues {
  const environment: Record<string, string> = {};
  for (const [name, value] of Object.entries(target.environment)) {
    if (typeof value === "string") {
      environment[name] = value;
      continue;
    }
    const resolved = resolveResourceReference(value, resolve, origin);
    if (resolved === undefined) continue;
    environment[name] = resolved as string;
  }

  const bindings: ResolvedCloudBinding[] = [];
  // Invocation bindings are deliberately absent: an edge resolves against the
  // handle of a target this graph builds, not against a supplied resource
  // value, so it is projected where that handle exists.
  //
  // The ARN itself is already in `environment` — its reference resolved in the
  // loop above like any other string. What is left is the grant that has to go
  // with it, which is what this binding carries.
  for (const binding of getSecretBindings(target.cloud.bindings)) {
    if (environment[binding.environment] === undefined) continue;
    const resolved = resolveResourceReference(binding.secret, resolve, origin);
    if (resolved === undefined) continue;
    bindings.push({
      capability: "readSecret",
      environment: binding.environment,
      secret: resolved as SecretHandle,
    });
  }

  // One branch, because a secret resolves the same way whoever supplied it:
  // an authored secret became an ARN parameter, and a stack's became its
  // linked construct. Absent rather than blank, so a secret this deployment
  // does not hold is a variable the container never sees — which its own
  // startup check can tell apart from one that arrived empty. Whether that
  // absence is allowed was settled by assertRequirementsMet.
  const secrets: Record<string, ResolvedStartupSecret> = {};
  for (const [name, entry] of Object.entries(target.secrets)) {
    const resolved = resolveResourceReference(entry, resolve, origin);
    if (resolved === undefined) continue;
    secrets[name] = {
      handle: resolved as SecretHandle,
      ...(entry.secretField === undefined ? {} : { field: entry.secretField }),
    };
  }

  return { environment, bindings, secrets };
}

/** A container service, mounted at the public route that keys it. */
export interface ServiceTargetDefinition<Catalog = AnyResourceCatalog>
  extends HttpBindingSpec, ServiceEnvironment<Catalog> {
  /** Keep the service without mounting it on the default HTTP API. */
  readonly route?: false;
  /**
   * Implementation directory, relative to the repository under compute/.
   * @example "compute/services/example-service"
   */
  readonly directory: SuggestedServiceDirectory;
  /** Stable target id. Defaults to the directory's final segment. */
  readonly id?: string;
  /**
   * Container port used locally and in ECS. Falls back to one unambiguous
   * Dockerfile `EXPOSE` instruction.
   */
  readonly port?: number;
  /** Relative health-check path exposed by the service, such as `/health`. */
  readonly healthCheckPath?: string;
  /** Where this service runs. For example, `"local-only"` keeps an expensive ECS service out of AWS. */
  readonly deploy?: DeploySetting;

  /**
   * How this service is deployed to ECS: sizing, networking, its runtime
   * capabilities and task-role permissions. Architecture, build-stage selection,
   * bindings and required inputs also inform local execution; ECS sizing and
   * VPC placement apply to AWS. The local process runs in the container
   * docker-compose.yml's x-framework-service describes.
   */
  readonly cloud?: ServiceCloudSettings<Catalog>;
}

/**
 * A container that runs to completion, keyed by stable target id.
 *
 * Tasks are to services what events are to http: the same inventory and the
 * same identity rules, without a route to be keyed by. An entry that needs
 * nothing special is one line - its directory defaults to
 * `compute/tasks/<id>`, exactly as an `events` entry defaults into the
 * event grouping directory.
 */
export interface TaskLocalSpec {
  /**
   * Local facilities a run needs, resolved before the launch is accepted.
   *
   * Deliberately narrower than a service's `local` block: a task always builds
   * and runs its own Dockerfile, so there is no preset to choose, and it runs
   * to completion, so there is no readiness edge to declare.
   */
  readonly resources?: readonly LocalServiceResource[];
}

/** A task's local section with defaults folded in. Never undefined. */
export interface ResolvedTaskLocalSpec {
  readonly resources: readonly LocalServiceResource[];
}

export function resolveTaskLocalSpec(
  definition: { readonly local?: TaskLocalSpec },
  origin: string,
): ResolvedTaskLocalSpec {
  const local = definition.local ?? {};
  for (const key of ["preset", "buildTarget", "dependsOn"] as const) {
    rejectObsoleteField(
      local,
      key,
      `${origin}.local`,
      key === "buildTarget"
        ? "A task's build stage is declared under cloud, beside its sizing."
        : "A task builds and runs its own Dockerfile to completion; there is no preset or readiness edge.",
    );
  }
  const resources = local.resources ?? [];
  const seen = new Set<string>();
  for (const resource of resources) {
    if ((resource as string) === "primaryDatabase") {
      throw new Error(
        `${origin} requests local resource "primaryDatabase". A task reaches the database the way every workload does, in both lanes: declare database: true.`,
      );
    }
    if (!(LOCAL_SERVICE_RESOURCES as readonly string[]).includes(resource)) {
      throw new Error(
        `${origin} requests local resource "${resource}". Expected ${LOCAL_SERVICE_RESOURCES.join(" or ")}.`,
      );
    }
    if (seen.has(resource)) {
      throw new Error(`${origin} requests local resource "${resource}" twice.`);
    }
    seen.add(resource);
  }
  return { resources: [...resources] };
}

export interface TaskTargetDefinition<Catalog = AnyResourceCatalog>
  extends ServiceEnvironment<Catalog> {
  /**
   * How a run is provisioned on a developer's machine. Omitted entirely, the
   * container gets its declared environment and startup secrets and nothing else.
   */
  readonly local?: TaskLocalSpec;
  /**
   * Implementation directory, relative to the repository under compute/. Defaults to
   * `compute/tasks/<id>`; declare it to keep identity when the source
   * lives elsewhere.
   */
  readonly directory?: SuggestedTaskDirectory;
  /**
   * Where this task exists. A task is started by a developer - a route handler,
   * a test, a workflow you start - so a dev deployment builds none of them and
   * Docker Compose owns the container instead. In a prod deployment this token
   * is the whole answer.
   */
  readonly deploy?: DeploySetting;
  /** Sizing, architecture, build stage, bindings, access and requirements. */
  readonly cloud?: TaskCloudSettings<Catalog>;
}

/** A resolved task: its settings with defaults folded in. */
export interface ResolvedTaskTarget extends ResolvedTargetEnvironment {
  readonly id: string;
  readonly reference: TaskTarget;
  readonly directory: FrameworkDirectory;
  readonly cloud: ResolvedTaskCloudSettings;
  readonly local: ResolvedTaskLocalSpec;
  readonly deploy: DeploySetting;
}

interface ResolvedLambdaBase {
  readonly tags?: DeclarationTags;
  readonly vpc?: FrameworkNetwork;
  readonly id: string;
  readonly reference: LambdaTarget;
  readonly directory: FrameworkDirectory;
  readonly architecture: LambdaArchitecture;
  readonly memorySize: number;
  readonly timeoutSeconds: number;
  readonly logRetentionDays: number;
  readonly reservedConcurrentExecutions?: number;
  readonly provisionedConcurrentExecutions?: number;
  /**
   * Where it runs: its declared subnet, with `database: true` lifting an
   * inherited "none" to "private".
   */
  readonly subnet: LambdaSubnet;
  readonly localReplay?: true;
}

/**
 * A fully-resolved Lambda spec: defaults merged with the per-target override.
 *
 * Discriminated on `packaging` so a container branch cannot reach for a
 * `runtime` that lives in a Dockerfile.
 */
export type ResolvedLambdaTarget =
  | (ResolvedLambdaBase & {
      readonly packaging: "zip";
      readonly runtime: LambdaRuntime;
      readonly handler: string;
      readonly bundling: { readonly minify: boolean; readonly sourceMap: boolean };
    })
  | (ResolvedLambdaBase & { readonly packaging: "container" });

export interface ResolvedServiceTarget extends ResolvedTargetEnvironment {
  readonly id: string;
  readonly reference: ServiceTarget;
  readonly directory: FrameworkDirectory;
  readonly port?: number;
  readonly healthCheckPath?: string;

}

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

/** What a route binding says about itself. Its public path is the object key. */
export interface HttpBindingSpec {
  /**
   * HTTP methods handled at this route. `"*"` means API Gateway `ANY` and all
   * supported methods in local development.
   */
  readonly methods: "*" | readonly [HttpMethod, ...HttpMethod[]];
  /** Attach the HTTP Cognito authorizer. Omit for a public route. */
  readonly auth?: true;
}

/**
 * API Gateway route key. The three special keys autocomplete; any custom action
 * name is allowed.
 *
 * The literal union — rather than a bare `string` — is also what keeps an authored
 * key from widening under `satisfies` in `framework.config.ts`, which the
 * {@link WebSocketRouteKey} projection depends on.
 */
export type WebSocketRouteName =
  | "$connect"
  | "$disconnect"
  | "$default"
  | (string & {});

/** WebSocket route keys API Gateway defines itself. Everything else is a message action. */
export const WEBSOCKET_RESERVED_ROUTES = [
  "$connect",
  "$disconnect",
  "$default",
] as const;

/**
 * The Lambda that authorizes a WebSocket handshake, declared on the route it
 * guards instead of standing on its own.
 *
 * An authorizer has no route of its own — it is only ever reachable through
 * `$connect` — so nesting it here is what says that, and the connect route
 * reads as the whole story of how a connection is accepted.
 *
 * This is the authorizer Lambda's only declaration, so its directory and build
 * overrides live here too, and it inherits `defaults.webSocket` like every
 * other handler in the section.
 */
export type WebSocketAuthorizerSpec<Catalog = AnyResourceCatalog> =
  LambdaTargetDefinition &
    TargetEnvironment<Catalog> &
    LambdaSourceSpec & {
      /** Where the authorizer Lambda is deployed. */
      readonly deploy?: DeploySetting;
      /** What the authorizer needs in order to run in AWS. */
      readonly cloud?: WebSocketCloudSettings<Catalog>;
    };

/** A projected route: its public path plus the target identity runtime consumers need. */
export interface HttpRouteDefinition extends HttpBindingSpec {
  readonly gateway?: string;
  /**
   * Absolute public path, exactly as authored. A terminal `/*` catch-all is
   * supported only for a service, where the public prefix is stripped before
   * proxying.
   */
  readonly path: string;
  /** Whether the route is served by a Lambda or by a container service. */
  readonly type: TargetKind;
  /** Canonical target id, which is independent of this path. */
  readonly target: string;
  /** Implementation directory of the target behind this route. */
  readonly directory: FrameworkDirectory;
  /** Where this binding was authored, for diagnostics. */
  readonly origin: string;
}

/** A projected WebSocket route: its API Gateway route key and the Lambda behind it. */
export interface WebSocketRouteDefinition {
  readonly gateway?: string;
  readonly routeKey: string;
  readonly target: LambdaTarget;
  readonly authorizer?: LambdaTarget;
  readonly origin: string;
}

/** The ways a Lambda can be invoked, and the config section for each. */
export type LambdaSection = "http" | "webSocket" | "events" | "customResources" | "tools";

/**
 * Defaults, cascading. A target inherits `lambda`, then its section's overrides,
 * then whatever it declares itself — so "every WebSocket handler is 3 seconds"
 * is said once, and an entry contains only what makes it different.
 */
export interface FrameworkDefaults {
  readonly database?: { readonly pool?: DatabasePoolSettings };
  /** Baseline inherited by every framework-built Lambda. */
  readonly lambda: LambdaDefaults;
  /** Architecture and subnet for every task and service that does not declare its own. Fargate always runs in the VPC. */
  readonly container?: ContainerDefaults;
  /** Overrides applied to every Lambda in the `http` section. */
  readonly http?: Omit<LambdaTargetDefinition, "vpc" | "reservedConcurrentExecutions" | "provisionedConcurrentExecutions">;
  /** Overrides applied to every Lambda in the `webSocket` section. */
  readonly webSocket?: Omit<LambdaTargetDefinition, "vpc" | "reservedConcurrentExecutions" | "provisionedConcurrentExecutions">;
  /** Overrides applied to every Lambda in the `events` section. */
  readonly events?: Omit<LambdaTargetDefinition, "vpc" | "reservedConcurrentExecutions" | "provisionedConcurrentExecutions">;
  /** Overrides applied to every Lambda in the `customResources` section. */
  readonly customResources?: Omit<LambdaTargetDefinition, "vpc" | "reservedConcurrentExecutions" | "provisionedConcurrentExecutions">;
  /** Overrides applied to every Lambda in the `tools` section. */
  readonly tools?: Omit<ToolLambdaTargetDefinition, "vpc" | "reservedConcurrentExecutions" | "provisionedConcurrentExecutions">;
}

// ---------------------------------------------------------------------------
// Authoring types
//
// These are what framework.config.ts is written against. `http` and `services`
// are keyed by the public route, `webSocket` by the API Gateway route key, and
// `events` by target identity — a Lambda AWS invokes directly has no route to
// be keyed by.
//
// FrameworkConfig below stays structural (plain string keys) because every
// consumer — CDK stacks, dev servers, tests — reads a config rather than
// authoring one, and must keep working with synthetic fixtures.
// ---------------------------------------------------------------------------

/**
 * Lambdas reached over the HTTP API, keyed by their public path.
 *
 * The catalog view parameter is what ties an entry's resource references to the
 * provider contract its stack is constructed with: `FrameworkHttp<HttpCatalog>`
 * rejects a reference to a resource outside `HttpCatalog`, so widening one
 * widens the other rather than letting the two drift.
 */
export type FrameworkHttp<Catalog = AnyResourceCatalog> = Readonly<
  Record<UrlPath, HttpLambdaTargetDefinition<Catalog>>
>;

/** Lambdas behind the WebSocket API, keyed by API Gateway route key. */
export type FrameworkWebSocket<Catalog = AnyResourceCatalog> = Readonly<
  Record<WebSocketRouteName, WebSocketLambdaTargetDefinition<Catalog>>
>;

/** Complete event Lambda inventory, keyed by stable target id. */
export type FrameworkEvents<Catalog = AnyResourceCatalog> = Readonly<
  Record<string, EventLambdaTargetDefinition<Catalog>>
>;

/** Deployment lifecycle Lambda inventory, keyed by stable target id. */
export type FrameworkCustomResources<Catalog = AnyResourceCatalog> = Readonly<
  Record<string, CustomResourceLambdaTargetDefinition<Catalog>>
>;

/** Container services, keyed by the public path they are mounted at. */
export type FrameworkServices<Catalog = AnyResourceCatalog> = Readonly<
  Record<UrlPath, ServiceTargetDefinition<Catalog>>
>;

/** Complete container-task inventory, keyed by stable target id. */
export type FrameworkTasks<Catalog = AnyResourceCatalog> = Readonly<
  Record<string, TaskTargetDefinition<Catalog>>
>;

/**
 * Workflow graphs, keyed by stable target id.
 *
 * No catalog view parameter: a workflow references other targets rather than
 * resources, and has no process environment or startup secrets to bind.
 */
export type FrameworkWorkflows = Readonly<Record<string, WorkflowDefinition>>;

/**
 * The whole application, grouped by how each target is invoked.
 *
 * A routed target has to be here — a Lambda reaches the HTTP or WebSocket API
 * only because this file says so. Every event and service is explicit too.
 * `npm run framework:generate` checks both missing declarations and missing sources.
 */
export interface FrameworkConfig {
  /** Authored input and native catalogs retain their separate source owners. */
  readonly inputs?: InputCatalog;
  readonly stacks?: StackCatalog;
  /**
   * The application's resource catalog: what its workloads need from the rest
   * of the system, declared once. Optional so a synthetic fixture that
   * references nothing does not have to write it.
   */
  readonly resources?: ResourceDeclarationGroup;
  /** Cascading defaults inherited by every Lambda. */
  readonly defaults: FrameworkDefaults;
  /** Lambdas reached over the HTTP API, keyed by their public path. */
  readonly http: Readonly<Record<string, HttpLambdaTargetDefinition>>;
  /** Lambdas behind the WebSocket API, keyed by API Gateway route key. */
  readonly webSocket: Readonly<Record<string, WebSocketLambdaTargetDefinition>>;
  /** Lambdas AWS invokes directly, keyed by stable target id. */
  readonly events: Readonly<Record<string, EventLambdaTargetDefinition>>;
  /** Custom Resource Lambdas, keyed by stable target id. */
  readonly customResources?: FrameworkCustomResources;
  /** Container services, keyed by the public path they are mounted at. */
  readonly services: Readonly<Record<string, ServiceTargetDefinition>>;
  /**
   * Containers that run to completion, keyed by stable target id. Optional so
   * the many synthetic fixtures that predate this section keep working.
   */
  readonly tasks?: Readonly<Record<string, TaskTargetDefinition>>;
  /** Orchestration of declared events and tasks, keyed by stable target id. */
  readonly workflows?: Readonly<Record<string, WorkflowDefinition>>;
  /** Lambdas an agent calls through its Gateway, keyed by stable target id. */
  readonly tools?: FrameworkTools;
  /** AgentCore Runtime agents, keyed by stable target id. */
  readonly agents?: FrameworkAgents;
  /** Explicit AgentCore MCP APIs, independent of their consuming agents. */
  readonly gateways?: FrameworkGateways;
  /** Application-owned HTTP and WebSocket APIs, keyed independently of their routes. */
  readonly apiGateways?: FrameworkApiGateways;
  /**
   * The application's VPC registry, from `defineNetwork(...)` declarations: its subnets' way
   * out, and its endpoints. Built only by a production deployment, and only
   * once a workload is placed in it.
   */
  readonly networks?: readonly FrameworkNetwork[];
  readonly privateHostedZones?: readonly FrameworkPrivateHostedZone[];
  /**
   * The application's database: the catalog construct a workload reaches by
   * declaring `database: true`, such as `stacks.rds.database`. An
   * `rds.DatabaseInstance` built in `frameworkVpc(this, importedVpc)`; workloads log in to
   * it with IAM, never with a password.
   */
  readonly database?: DatabaseReference;
  /**
   * The application's user pool: what a workload's `userPool: true` is handed,
   * as USER_POOL_ID and USER_POOL_CLIENT_ID. Two catalog references, such as
   * `{ userPoolId: stacks.cognito.userPool.userPoolId, userPoolClientId:
   * stacks.cognito.userPoolClient.userPoolClientId }`.
   */
  readonly userPool?: FrameworkUserPool;
  /**
   * Tags for stacks the CDK app constructs without a catalog entry, keyed by
   * class, such as `{ HttpApiGatewayStack: { tags: { area: "api" } } }`.
   */
  readonly stackTags?: FrameworkStackTags;
}

export type FrameworkApiGateway = {
  readonly description?: string;
  readonly tags?: DeclarationTags;
  readonly managedBy?: ManagedBy;
  readonly deploy?: DeploySetting;
  /** Controls use of the configured authorizer while retaining its source. */
  readonly authorization?: boolean;
} & (
  | { readonly protocol: "http"; readonly authorizer: FrameworkUserPool }
  | { readonly protocol: "websocket"; readonly authorizer?: never }
);
/** The two reserved default keys accept false to remove their implicit gateway. */
export type FrameworkApiGateways = Readonly<Record<string, FrameworkApiGateway | false>>;

/** One explicit authored gateway, excluding implicit defaults and removal markers. */
export function apiGatewayDeclaration(config: FrameworkConfig, key: string): FrameworkApiGateway | undefined {
  const gateways = config.apiGateways;
  return gateways && Object.prototype.hasOwnProperty.call(gateways, key) ? gateways[key] || undefined : undefined;
}

/** Whether this gateway serves routes in the requested execution lane. */
export function apiGatewayEnabled(config: FrameworkConfig, key: string, scope: DeployScope, inputs?: DeployLane): boolean {
  if (config.apiGateways?.[key] === false) return false;
  const gateway = apiGatewayDeclaration(config, key);
  if (!gateway) return key === "http" || key === "websocket";
  return isDeploySettingEnabled(gateway.deploy ?? "both", scope, inputs, `apiGateways[${JSON.stringify(key)}]`);
}

/**
 * A stack's tags reach every taggable resource it owns, as a catalog stack's
 * tags do; a workload's own tags still win on its compute. A stack in the
 * resource catalog keeps its tags on its `stack()` entry instead.
 */
export interface FrameworkStackTag {
  readonly tags?: DeclarationTags;
}
export type FrameworkStackTags = Readonly<Record<string, FrameworkStackTag>>;

/** Tags only: everything else a stack does belongs to its class. */
function assertFrameworkStackTags(stackTags: unknown): void {
  if (!stackTags || typeof stackTags !== "object" || Array.isArray(stackTags)) {
    throw new Error('stackTags must be an object keyed by stack class, such as { HttpApiGatewayStack: { tags: { area: "api" } } }.');
  }
  for (const [name, stack] of Object.entries(stackTags)) {
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw new Error(`stackTags["${name}"] must be keyed by the stack's class name, such as HttpApiGatewayStack.`);
    if (!stack || typeof stack !== "object" || Array.isArray(stack)) throw new Error(`stackTags.${name} must be an object such as { tags: { area: "api" } }.`);
    const other = Object.keys(stack).filter((key) => key !== "tags");
    if (other.length) throw new Error(`stackTags.${name} declares ${other.join(", ")}. A stack entry holds only tags; its other settings belong to its class.`);
    validateTags((stack as FrameworkStackTag).tags, `stackTags.${name}.tags`);
  }
}

// ---------------------------------------------------------------------------
// Composition
//
// A section may be authored as one map or as the list of modules composed into
// it, so an application can file each architecture in its own file and add
// another without touching the ones already there. The array shape exists only
// here, at the authoring boundary: `defineFrameworkConfig` merges it away, and
// every consumer downstream still reads the plain `FrameworkConfig` above.
//
// Merging is what makes the array safe where an object spread is not. A spread
// resolves `{ ...a, ...b }` to one object before anything can look at it, so a
// key declared twice is already gone; the modules arrive here separately, so a
// collision is an error that can name both of them.
// ---------------------------------------------------------------------------

/** One section, or the modules composed into it. */
export type SectionInput<Section> = Section | readonly Section[];

/** What `defineFrameworkConfig` accepts: {@link FrameworkConfig} with composable sections. */
export interface FrameworkConfigInput {
  readonly inputs?: InputCatalog;
  readonly stacks?: StackCatalog;
  /** The unified catalog is derived, never authored. */
  readonly resources?: never;
  readonly defaults: FrameworkDefaults;
  readonly http: SectionInput<Readonly<Record<string, HttpLambdaTargetDefinition>>>;
  readonly webSocket: SectionInput<
    Readonly<Record<string, WebSocketLambdaTargetDefinition>>
  >;
  readonly events: SectionInput<Readonly<Record<string, EventLambdaTargetDefinition>>>;
  readonly customResources?: SectionInput<FrameworkCustomResources>;
  readonly services: SectionInput<Readonly<Record<string, ServiceTargetDefinition>>>;
  readonly tasks?: SectionInput<Readonly<Record<string, TaskTargetDefinition>>>;
  readonly workflows?: SectionInput<Readonly<Record<string, WorkflowDefinition>>>;
  readonly tools?: SectionInput<FrameworkTools>;
  readonly agents?: SectionInput<FrameworkAgents>;
  readonly gateways?: SectionInput<FrameworkGateways>;
  readonly apiGateways?: SectionInput<FrameworkApiGateways>;
  readonly networks?: readonly FrameworkNetwork[];
  readonly privateHostedZones?: readonly FrameworkPrivateHostedZone[];
  readonly database?: DatabaseReference;
  readonly userPool?: FrameworkUserPool;
  readonly stackTags?: FrameworkStackTags;
}

type UnionToIntersection<Union> = (
  Union extends unknown ? (value: Union) => void : never
) extends (value: infer Intersection) => void
  ? Intersection
  : never;

/**
 * A composed section as the one map it becomes.
 *
 * An intersection rather than a union: `keyof (A & B)` is every key both
 * modules declare, and `(A & B)["/graphql"]` still resolves to the module that
 * declares it, so the literal route keys the projections below are built from
 * survive composition.
 *
 * The empty object seeds the intersection, because an empty section is a real
 * thing to write and `UnionToIntersection<never>` is `unknown` — which is not a
 * section at all, and would collapse the whole config type.
 */
type Flatten<Section> = Section extends readonly (infer Module)[]
  ? UnionToIntersection<Module | Record<never, never>>
  : Section;

type FlattenedConfig<Input> = {
  readonly [Key in keyof Input]: Key extends
    | "http"
    | "webSocket"
    | "events"
    | "customResources"
    | "services"
    | "tasks"
    | "workflows"
    | "tools"
    | "agents"
    | "gateways"
    | "apiGateways"
    ? Flatten<Input[Key]>
    : Input[Key];
};

/** A directory's final path segment, which is a target's default id. */
type LastSegment<Path extends string> = Path extends `${string}/${infer Rest}`
  ? LastSegment<Rest>
  : Path;

/** The id a declaration resolves to: its own `id`, else its directory's basename. */
type DeclaredTargetId<Spec> = Spec extends { readonly id: infer Id extends string }
  ? Id
  : Spec extends { readonly directory: infer Directory extends string }
    ? LastSegment<Directory>
    : never;

/** The authored sections merged without inventing additional workloads. */
export type ComposedFrameworkConfig<Input> = Input extends FrameworkConfigInput
  ? Omit<FlattenedConfig<Input>, "resources"> & {
      readonly resources: (Input extends { readonly inputs: infer Inputs } ? Inputs : Record<never, never>)
        & (Input extends { readonly stacks: infer Stacks } ? Stacks : Record<never, never>);
    }
  : never;

/**
 * One authored section as the map every consumer reads, rejecting a key two
 * modules both declare.
 *
 * The key is kept rather than overwritten because either choice is wrong: the
 * config is the only statement of what a route is, so two answers to that is a
 * question for whoever wrote them, not something to resolve by declaration
 * order.
 */
function mergeSection<Entry>(
  section: string,
  value: SectionInput<Readonly<Record<string, Entry>>>,
): Readonly<Record<string, Entry>> {
  if (!Array.isArray(value)) return value as Readonly<Record<string, Entry>>;
  const parts = value as readonly Readonly<Record<string, Entry>>[];
  const merged: Record<string, Entry> = {};
  const declaredAt = new Map<string, number>();
  parts.forEach((part, index) => {
    for (const [key, entry] of Object.entries(part)) {
      const first = declaredAt.get(key);
      if (first !== undefined) {
        throw new Error(
          `${section} declares "${key}" twice: ${section}[${first}] and ${section}[${index}] both define it. A key may be declared by one module only.`,
        );
      }
      declaredAt.set(key, index);
      merged[key] = entry;
    }
  });
  return merged;
}

/**
 * Defines the application framework config with contextual IntelliSense while
 * preserving literal route keys, methods, directories, and WebSocket route keys
 * for generated TypeScript contracts.
 *
 * Composition merges declarations only; source discovery never adds workloads.
 */
export function defineFrameworkConfig<const Input extends FrameworkConfigInput>(
  input: Input,
): ComposedFrameworkConfig<Input> {
  if ("resources" in input) throw new Error("The resources catalog is derived. Author inputs: defineInputs(...) and stacks: defineStacks(...) instead.");
  if ("network" in input) throw new Error("Replace network with networks: [importedVpc] and explicit workload vpc references.");
  networkRegistry(input);
  if (input.database !== undefined) {
    assertDatabaseReference(input.database);
    resolveNetwork(input, input.database.vpc);
  }
  if (input.userPool !== undefined) assertFrameworkUserPool(input.userPool);
  if (input.stackTags !== undefined) assertFrameworkStackTags(input.stackTags);
  const resources = composeResourceCatalogs(input.inputs, input.stacks);
  const database = isFrameworkDatabase(input.database) && input.database.provisioning === "framework" ? input.database : undefined;
  if (database && Object.prototype.hasOwnProperty.call(resources, APPLICATION_DATABASE_GROUP)) {
    throw new Error(`The application database owns the catalog path "${APPLICATION_DATABASE_GROUP}". Give the existing declaration a different name or keep the explicit native database resource.`);
  }
  const config: FrameworkConfig = {
    ...input,
    resources: database ? { ...resources, [APPLICATION_DATABASE_GROUP]: applicationDatabaseGroup(database.tags) } : resources,
    http: mergeSection("http", input.http),
    webSocket: mergeSection("webSocket", input.webSocket),
    events: mergeSection("events", input.events),
    ...(input.customResources === undefined ? {} : { customResources: mergeSection("customResources", input.customResources) }),
    services: mergeSection("services", input.services),
    tasks: mergeSection("tasks", input.tasks ?? {}),
    workflows: mergeSection("workflows", input.workflows ?? {}),
    tools: mergeSection("tools", input.tools ?? {}),
    agents: mergeSection("agents", input.agents ?? {}),
    gateways: mergeSection("gateways", input.gateways ?? {}),
    apiGateways: mergeSection("apiGateways", input.apiGateways ?? {}),
  };

  // Preserve eager validation of identities and shared directory ownership.
  normalizeFrameworkConfig(config);
  return config as ComposedFrameworkConfig<Input>;
}

/**
 * Replay id -> canonical Lambda target, derived from targets whose
 * `localReplay` flag is enabled. The replay id is the target id itself.
 */
export type EventReplayManifest = Readonly<Record<string, LambdaTarget>>;

export type EventReplayId<Config extends FrameworkConfig> = {
  [Key in keyof Config["events"]]: Config["events"][Key] extends {
    readonly localReplay: true;
  }
    ? Key
    : never;
}[keyof Config["events"]] & string;

// ---------------------------------------------------------------------------
// Type-level route projections (browser-safe, consumed by @repo/api-contract)
// ---------------------------------------------------------------------------

type StripCatchAll<Path extends string> = Path extends "/*"
  ? "/"
  : Path extends `${infer Mount}/*`
    ? Mount
    : Path;

type DefaultRouteKey<Key, Definition> = Definition extends { readonly gateway: infer Gateway }
  ? Gateway extends "http" | "websocket" ? AuthoredRouteKey<Key, Definition> : never
  : AuthoredRouteKey<Key, Definition>;
type AuthoredRouteKey<Key, Definition> = Definition extends { readonly route: infer Route } ? Route & string : Key & string;

/** Public paths on the application's default HTTP API, whatever their deploy scope. */
export type HttpRouteKey<Config extends FrameworkConfig> =
  Config extends { readonly apiGateways: { readonly http: false } } ? never
    : | { [Key in keyof Config["http"]]: DefaultRouteKey<Key, Config["http"][Key]> }[keyof Config["http"]]
      | { [Key in keyof Config["services"]]: AuthoredRouteKey<Key, Config["services"][Key]> }[keyof Config["services"]];

type IsAuthenticatedRoute<
  Config extends FrameworkConfig,
  Key extends HttpRouteKey<Config>,
> = true extends (
  | { [Entry in keyof Config["http"]]: Key extends DefaultRouteKey<Entry, Config["http"][Entry]>
    ? Config["http"][Entry] extends { readonly auth: true } ? true : false
    : false }[keyof Config["http"]]
  | { [Entry in keyof Config["services"]]: Key extends AuthoredRouteKey<Entry, Config["services"][Entry]>
    ? Config["services"][Entry] extends { readonly auth: true } ? true : false
    : false }[keyof Config["services"]]
) ? true : false;

/**
 * Route key -> the URL a client actually calls. A catch-all mount resolves to
 * its public prefix, so `API_ROUTE["/example-service/*"]` is `"/example-service"`.
 */
export type HttpRoutePaths<Config extends FrameworkConfig> = {
  readonly [Key in HttpRouteKey<Config>]: StripCatchAll<Key>;
};

export type AuthenticatedHttpPath<Config extends FrameworkConfig> = {
  [Key in HttpRouteKey<Config>]: IsAuthenticatedRoute<Config, Key> extends true
    ? StripCatchAll<Key>
    : never;
}[HttpRouteKey<Config>];

export type PublicHttpPath<Config extends FrameworkConfig> = {
  [Key in HttpRouteKey<Config>]: IsAuthenticatedRoute<Config, Key> extends true
    ? never
    : StripCatchAll<Key>;
}[HttpRouteKey<Config>];

/** The target id of the Lambda authorizing `$connect`, if the config names one. */
export type WebSocketAuthorizerId<Config extends FrameworkConfig> = {
  [Key in keyof Config["webSocket"]]: Config["webSocket"][Key] extends {
    readonly authorizer: infer Authorizer;
  }
    ? DeclaredTargetId<Authorizer>
    : never;
}[keyof Config["webSocket"]];

export type WebSocketRouteKey<Config extends FrameworkConfig> =
  Config extends { readonly apiGateways: { readonly websocket: false } } ? never
    : { [Key in keyof Config["webSocket"]]: DefaultRouteKey<Key, Config["webSocket"][Key]> }[keyof Config["webSocket"]];

export function parseTargetReference(
  reference: TargetReference,
): ParsedTargetReference {
  const match = TARGET_PATTERN.exec(reference);
  if (!match || !match[1] || !match[2]) {
    throw new Error(
      `Invalid framework target "${reference}". Expected lambda:<kebab-case-id> or service:<kebab-case-id>.`,
    );
  }

  return {
    kind: match[1] as TargetKind,
    id: match[2],
    reference,
  };
}

/** Builds the canonical target string from the two authored fields. */
export function toTargetReference(kind: TargetKind, id: string): TargetReference {
  if (!TARGET_ID_PATTERN.test(id)) {
    throw new Error(
      `Invalid framework target id "${id}". Expected a kebab-case id such as "sign-in".`,
    );
  }
  return `${kind}:${id}` as TargetReference;
}

export function isNodeLambdaRuntime(
  runtime: LambdaRuntime,
): runtime is NodeLambdaRuntime {
  return (NODE_LAMBDA_RUNTIMES as readonly string[]).includes(runtime);
}

export function isPythonLambdaRuntime(
  runtime: LambdaRuntime,
): runtime is PythonLambdaRuntime {
  return (PYTHON_LAMBDA_RUNTIMES as readonly string[]).includes(runtime);
}

function defaultHandlerFor(runtime: LambdaRuntime): string {
  return isNodeLambdaRuntime(runtime)
    ? "lambdaHandler"
    : "lambda_function.lambda_handler";
}

// ---------------------------------------------------------------------------
// Target resolution — the single place defaults and overrides are merged
// ---------------------------------------------------------------------------

type ResolvableLambdaDefinition = LambdaTargetDefinition & TargetEnvironment & {
  readonly localReplay?: true;
  readonly deploy?: DeploySetting;
  readonly cloud?: HttpCloudSettings | EventCloudSettings | WebSocketCloudSettings;
};

/**
 * A Lambda's subnet: what it declares or inherits, except that using the
 * database, which is in the VPC, lifts an inherited "none" to "private".
 */
function resolveLambdaSubnet(definition: ResolvableLambdaDefinition, inherited: LambdaSubnet): LambdaSubnet {
  return (definition.vpc !== undefined || definition.database !== undefined) && inherited === "none" ? "private" : inherited;
}

/**
 * Merge the three layers — `defaults.lambda`, the section's defaults, then the
 * target's own overrides — into the spec CDK and the local runner both build from.
 */
export function resolveLambdaTargetDefinition(
  config: FrameworkConfig,
  id: string,
  directory: FrameworkDirectory,
  definition: ResolvableLambdaDefinition,
  section?: LambdaSection,
): ResolvedLambdaTarget {
  const defaults = config.defaults.lambda;
  const sectionDefaults = section ? config.defaults[section] : undefined;
  const pick = <Key extends keyof LambdaTargetDefinition>(
    key: Key,
  ): LambdaTargetDefinition[Key] | undefined =>
    definition[key] ?? (sectionDefaults as LambdaTargetDefinition | undefined)?.[key];

  const base: ResolvedLambdaBase = {
    tags: validateTags(definition.tags, `lambda:${id}`),
    id,
    reference: toTargetReference("lambda", id) as LambdaTarget,
    directory,
    architecture: pick("architecture") ?? defaults.architecture,
    memorySize: pick("memorySize") ?? defaults.memorySize,
    timeoutSeconds: pick("timeoutSeconds") ?? defaults.timeoutSeconds,
    logRetentionDays: pick("logRetentionDays") ?? defaults.logRetentionDays ?? 30,
    ...(definition.reservedConcurrentExecutions !== undefined ? { reservedConcurrentExecutions: definition.reservedConcurrentExecutions } : {}),
    ...(definition.provisionedConcurrentExecutions !== undefined ? { provisionedConcurrentExecutions: definition.provisionedConcurrentExecutions } : {}),
    ...(definition.vpc ? { vpc: resolveNetwork(config, definition.vpc) } : {}),
    subnet: resolveLambdaSubnet(definition, pick("subnet") ?? defaults.subnet ?? "none"),
    ...(definition.localReplay ? { localReplay: true as const } : {}),
  };
  for (const [field, minimum] of [["reservedConcurrentExecutions", 0], ["provisionedConcurrentExecutions", 1]] as const) {
    const value = base[field];
    if (value !== undefined && (!Number.isSafeInteger(value) || value < minimum)) {
      throw new Error(`lambda:${id} ${field} must be a whole number of at least ${minimum}.`);
    }
  }
  if (base.reservedConcurrentExecutions !== undefined && base.provisionedConcurrentExecutions !== undefined && base.provisionedConcurrentExecutions > base.reservedConcurrentExecutions) {
    throw new Error(`lambda:${id} provisionedConcurrentExecutions cannot exceed reservedConcurrentExecutions.`);
  }
  if (!(CLOUDWATCH_LOG_RETENTION_DAYS as readonly number[]).includes(base.logRetentionDays)) {
    throw new Error(
      `lambda:${id} keeps logs for ${base.logRetentionDays} days, which CloudWatch does not offer. Use one of ${CLOUDWATCH_LOG_RETENTION_DAYS.join(", ")}.`,
    );
  }
  if ((definition.database !== undefined || definition.vpc !== undefined) && definition.subnet === "none") {
    throw new Error(
      `lambda:${id} declares ${definition.database !== undefined ? "database: true" : "vpc"} and subnet: "none". A Lambda assigned to a VPC runs in "private" or "isolated"; leave subnet out to use private, or remove its VPC and database declarations to run outside.`,
    );
  }

  if ((pick("packaging") ?? defaults.packaging) === "container") {
    return { ...base, packaging: "container" };
  }

  const runtime = pick("runtime") ?? defaults.runtime;
  const sectionBundling = sectionDefaults?.bundling;
  return {
    ...base,
    packaging: "zip",
    runtime,
    handler: pick("handler") ?? defaultHandlerFor(runtime),
    bundling: {
      minify:
        definition.bundling?.minify ??
        sectionBundling?.minify ??
        defaults.bundling.minify ??
        true,
      sourceMap:
        definition.bundling?.sourceMap ??
        sectionBundling?.sourceMap ??
        defaults.bundling.sourceMap ??
        true,
    },
  };
}

// ---------------------------------------------------------------------------
// Normalization
//
// Authored data becomes a target index plus HTTP and WebSocket bindings exactly
// once, here. Everything downstream reads those instead of re-parsing section
// keys or rebuilding directories, which is what keeps CDK, both dev servers and
// the generator from drifting apart.
// ---------------------------------------------------------------------------

/** What every normalized target has, whatever it is built from. */
export interface NormalizedTargetBase extends ResolvedTargetSettings {
  readonly tags: DeclarationTags;
  /** Declared source ownership; absent means developer managed. Never deployed. */
  readonly managedBy?: ManagedBy;
  readonly kind: TargetKind;
  readonly vpc?: FrameworkNetwork;
  readonly id: string;
  readonly reference: TargetReference;
  readonly role: TargetRole;
  readonly section?: LambdaSection;
  /** Present only on a Custom Resource Lambda that runs once on request. */
  readonly trigger?: "manual";
  readonly productionHooks?: CustomResourceProductionHooks;
  readonly deploy: DeploySetting;
  /**
   * The `cloud` section with defaults folded in. Never undefined: a target that
   * declares nothing still has a construct identity and an empty environment,
   * which is what lets CDK build every target through one pass.
   */
  readonly cloud: ResolvedCloudTarget;
  /** Config locations that declared this target, in declaration order. */
  readonly origins: readonly string[];
}

/** A target built from a directory in this repository. */
export interface SourcedTarget extends NormalizedTargetBase {
  readonly kind: SourcedTargetKind;
  readonly directory: FrameworkDirectory;
}

/**
 * A workflow: the one target with no source.
 *
 * Discriminated rather than given a dummy directory, so the filesystem, build
 * and adjacent-contract sweeps keep a type-level reason to skip it instead of
 * a special case each has to remember.
 */
export interface WorkflowNormalizedTarget extends NormalizedTargetBase {
  readonly kind: "workflow";
  readonly directory?: undefined;
  readonly workflow: NormalizedWorkflow;
}

/** One deployable thing, however many routes point at it. */
export type NormalizedTarget = SourcedTarget | WorkflowNormalizedTarget;

export function isSourcedTarget(target: NormalizedTarget): target is SourcedTarget {
  return target.kind !== "workflow";
}

export interface NormalizedFrameworkConfig {
  readonly networks: ReadonlyMap<string, FrameworkNetwork>;
  readonly triggers: readonly NormalizedTrigger[];
  readonly failureDestinations: readonly NormalizedFailureDestination[];
  readonly targets: ReadonlyMap<TargetReference, NormalizedTarget>;
  readonly http: readonly HttpRouteDefinition[];
  readonly webSocket: readonly WebSocketRouteDefinition[];
}

interface MutableExtras {
  readonly origins: string[];
  readonly definition: ResolvableLambdaDefinition;
  readonly serviceDefinition?: ServiceTargetDefinition;
  readonly taskDefinition?: TaskTargetDefinition;
  readonly agentDefinition?: AgentTargetDefinition;
  readonly resolvedSpec: string;
}

type MutableSourcedTarget = SourcedTarget & MutableExtras;
type MutableWorkflowTarget = WorkflowNormalizedTarget & MutableExtras;
type MutableTarget = MutableSourcedTarget | MutableWorkflowTarget;

interface InternalNormalizedConfig extends NormalizedFrameworkConfig {
  readonly targets: ReadonlyMap<TargetReference, MutableTarget>;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => left.localeCompare(right));
  return `{${entries
    .map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`)
    .join(",")}}`;
}

function rejectObsoleteField(
  definition: object,
  field: string,
  origin: string,
  replacement: string,
): void {
  if (field in definition) {
    throw new Error(`${origin} declares "${field}". ${replacement}`);
  }
}

function validateLambdaBuildDefinition(
  config: FrameworkConfig,
  origin: string,
  definition: LambdaTargetDefinition,
): void {
  const packaging = definition.packaging ?? config.defaults.lambda.packaging;
  if (!LAMBDA_PACKAGING.includes(packaging)) {
    throw new Error(
      `${origin} has unsupported packaging "${packaging}". Expected ${LAMBDA_PACKAGING.join(" or ")}.`,
    );
  }

  if (definition.vpc !== undefined && !isFrameworkNetwork(definition.vpc)) throw new Error(`${origin}.vpc takes an imported defineNetwork declaration; vpc: true is no longer supported.`);
  assertLambdaSubnet(definition.subnet, `${origin} declares subnet`);

  if (
    definition.architecture &&
    !LAMBDA_ARCHITECTURES.includes(definition.architecture)
  ) {
    throw new Error(
      `${origin} has unsupported architecture "${definition.architecture}". Expected ${LAMBDA_ARCHITECTURES.join(" or ")}.`,
    );
  }

  if (definition.runtime && !LAMBDA_RUNTIMES.includes(definition.runtime)) {
    throw new Error(
      `${origin} has unsupported runtime "${definition.runtime}". Expected one of ${LAMBDA_RUNTIMES.join(", ")}.`,
    );
  }

  if (packaging === "container") {
    if (definition.runtime) {
      throw new Error(
        `${origin} is packaged as a container, so its runtime comes from its Dockerfile. Remove "runtime".`,
      );
    }
    if (definition.bundling) {
      throw new Error(
        `${origin} is packaged as a container, so it is not bundled by esbuild. Remove "bundling".`,
      );
    }
    if (definition.handler) {
      throw new Error(
        `${origin} is packaged as a container, so its handler comes from its Dockerfile CMD. Remove "handler".`,
      );
    }
  } else {
    const runtime = definition.runtime ?? config.defaults.lambda.runtime;
    if (definition.bundling && !isNodeLambdaRuntime(runtime)) {
      throw new Error(
        `${origin} runs on ${runtime}, which is not bundled by esbuild. Remove "bundling".`,
      );
    }
  }

  if (definition.memorySize !== undefined && definition.memorySize <= 0) {
    throw new Error(`${origin} must declare a positive memorySize.`);
  }
  if (definition.timeoutSeconds !== undefined && definition.timeoutSeconds <= 0) {
    throw new Error(`${origin} must declare a positive timeoutSeconds.`);
  }
}

const ROUTE_SEGMENT_PATTERN = /^[A-Za-z0-9._~!$&'()+,;=@-]+$/;

/**
 * The supported route grammar: literal absolute paths, plus a terminal `/*`
 * mount for services. Parameter syntax is rejected outright rather than
 * forwarded unvalidated, because the overlap check below cannot yet reason
 * about it — supporting it means adding matching, projection and conflict
 * detection together.
 */
function assertHttpRouteKey(
  routeKey: string,
  origin: string,
  options: { readonly allowCatchAll: boolean },
): void {
  if (typeof routeKey !== "string" || routeKey.length === 0) {
    throw new Error(
      `${origin} must be keyed by an absolute public path such as "/orders".`,
    );
  }
  if (!routeKey.startsWith("/")) {
    throw new Error(
      `${origin} must start with "/". Route keys are absolute public paths.`,
    );
  }
  if (routeKey.includes("?") || routeKey.includes("#")) {
    throw new Error(`${origin} must be an absolute path without a query or fragment.`);
  }
  if (/\s/.test(routeKey)) {
    throw new Error(`${origin} must not contain whitespace.`);
  }
  if (routeKey.includes("//")) {
    throw new Error(`${origin} contains a duplicate slash.`);
  }
  if (/%(2f|5c)/i.test(routeKey)) {
    throw new Error(
      `${origin} contains an encoded path separator. Declare the decoded path.`,
    );
  }
  if (routeKey.includes("{") || routeKey.includes("}")) {
    throw new Error(
      `${origin} uses API Gateway parameter syntax. Path parameters are not supported yet — declare a literal path.`,
    );
  }
  if (routeKey.includes(":")) {
    throw new Error(
      `${origin} uses Express parameter syntax. Path parameters are not supported yet — declare a literal path.`,
    );
  }

  const catchAll = routeKey === "/*" || routeKey.endsWith("/*");
  if (routeKey.includes("*") && !catchAll) {
    throw new Error(`${origin} may use a wildcard only as a terminal /*.`);
  }
  if (catchAll && !options.allowCatchAll) {
    throw new Error(`${origin} may use /* only for a service target.`);
  }

  const literal = catchAll ? routeKey.slice(0, -2) : routeKey;
  if (literal === "" || literal === "/") return; // The root, or the root mount "/*".
  if (literal.endsWith("/")) {
    throw new Error(`${origin} must not end with a trailing slash.`);
  }

  for (const segment of literal.slice(1).split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`${origin} contains a "${segment}" segment.`);
    }
    if (!ROUTE_SEGMENT_PATTERN.test(segment)) {
      throw new Error(`${origin} has an unsupported path segment "${segment}".`);
    }
  }
}

function assertWebSocketRouteKey(routeKey: string, origin: string): void {
  if (typeof routeKey !== "string" || routeKey.trim().length === 0) {
    throw new Error(`${origin} must be keyed by an API Gateway route key.`);
  }
  if (/\s/.test(routeKey)) {
    throw new Error(`${origin} must not contain whitespace.`);
  }
  if (
    routeKey.startsWith("$") &&
    !(WEBSOCKET_RESERVED_ROUTES as readonly string[]).includes(routeKey)
  ) {
    throw new Error(
      `${origin} is not a WebSocket route key API Gateway defines. Use ${WEBSOCKET_RESERVED_ROUTES.join(", ")}, or a message action without a leading "$".`,
    );
  }
}

function normalizeMethods(
  methods: unknown,
  origin: string,
): "*" | readonly [HttpMethod, ...HttpMethod[]] {
  if (methods === "*") return "*";
  if (!Array.isArray(methods)) {
    throw new Error(
      `${origin} must declare "methods" as "*" or a list of HTTP methods.`,
    );
  }
  if (methods.length === 0) {
    throw new Error(`${origin} must declare at least one method.`);
  }
  const seen = new Set<HttpMethod>();
  for (const method of methods) {
    if (!HTTP_METHODS.includes(method as HttpMethod)) {
      throw new Error(`${origin} has unsupported method "${String(method)}".`);
    }
    if (seen.has(method as HttpMethod)) {
      throw new Error(`${origin} declares method "${String(method)}" more than once.`);
    }
    seen.add(method as HttpMethod);
  }
  return methods as unknown as readonly [HttpMethod, ...HttpMethod[]];
}

function routeMethods(route: HttpRouteDefinition): readonly HttpMethod[] {
  return route.methods === "*" ? HTTP_METHODS : route.methods;
}

interface ParsedRoutePath {
  readonly catchAll: boolean;
  readonly segments: readonly string[];
}

function parseRoutePath(path: string): ParsedRoutePath {
  const catchAll = path === "/*" || path.endsWith("/*");
  const literal = catchAll ? path.slice(0, -2) : path;
  const segments =
    literal === "" || literal === "/" ? [] : literal.slice(1).split("/");
  return { catchAll, segments };
}

function isSegmentPrefix(
  prefix: readonly string[],
  candidate: readonly string[],
): boolean {
  return (
    prefix.length <= candidate.length &&
    prefix.every((segment, index) => segment === candidate[index])
  );
}

/**
 * Whether two declarations can ever accept the same request path.
 *
 * A mount owns its root and every descendant, so `/example-service/*` covers
 * `/example-service` and `/example-service/greet` but not `/example-services`. Comparison is by
 * segment rather than by string prefix, so the root mount `/*` — whose prefix is
 * empty — is handled instead of degenerating into a test for `//`.
 */
function pathsOverlap(left: string, right: string): boolean {
  // Callers have already validated canonical literal paths.
  if (!left.endsWith("/*") && !right.endsWith("/*")) return left === right;
  const first = parseRoutePath(left);
  const second = parseRoutePath(right);

  if (first.catchAll && second.catchAll) {
    return (
      isSegmentPrefix(first.segments, second.segments) ||
      isSegmentPrefix(second.segments, first.segments)
    );
  }
  const mount = first.catchAll ? first : second;
  const exact = first.catchAll ? second : first;
  return isSegmentPrefix(mount.segments, exact.segments);
}

/** An example request both declarations claim, so the error says what to try. */
function exampleConflictingRequest(
  left: HttpRouteDefinition,
  right: HttpRouteDefinition,
): string {
  const method =
    routeMethods(left).find((candidate) => routeMethods(right).includes(candidate)) ??
    "GET";
  const first = parseRoutePath(left.path);
  const second = parseRoutePath(right.path);
  const segments =
    first.segments.length >= second.segments.length ? first.segments : second.segments;
  return `${method} ${segments.length === 0 ? "/" : `/${segments.join("/")}`}`;
}

function normalize(config: FrameworkConfig): InternalNormalizedConfig {
  if ("tags" in config.defaults) throw new Error("defaults.tags is not supported. Declare tags on each workload, network, database or resource owner; tags are never inherited from workload defaults.");
  if ("managedBy" in config.defaults) throw new Error("defaults.managedBy is not supported. Declare managedBy on each workload or resource; ownership is never inherited from workload defaults.");
  if ("vpc" in config.defaults) throw new Error("defaults.vpc is not supported. Import a VPC explicitly on each workload; VPC references cannot be inherited.");
  const networks = networkRegistry(config);
  for (const group of ["lambda", "container", "http", "webSocket", "events", "customResources", "tools"] as const) {
    const defaults = config.defaults[group];
    if (defaults && "tags" in defaults) throw new Error(`defaults.${group}.tags is not supported. Declare tags on each workload; only catalog stack members inherit their stack tags.`);
    if (defaults && "managedBy" in defaults) throw new Error(`defaults.${group}.managedBy is not supported. Declare managedBy on each workload; ownership is never inherited from defaults.`);
    if (defaults && "vpc" in defaults) throw new Error(`defaults.${group} declares "vpc". Import a VPC explicitly on each workload; VPC references cannot be inherited.`);
  }
  if (config.database) {
    assertDatabaseReference(config.database);
    resolveNetwork(config, config.database.vpc);
  }
  const targets = new Map<TargetReference, MutableTarget>();
  const directoryOwners = new Map<string, MutableTarget>();
  const http: HttpRouteDefinition[] = [];
  const webSocket: WebSocketRouteDefinition[] = [];
  for (const [id, gateway] of Object.entries(config.apiGateways ?? {})) {
    const origin = `apiGateways["${id}"]`;
    if (gateway === false && (id === "http" || id === "websocket")) continue;
    if (!gateway || !TARGET_ID_PATTERN.test(id) || (gateway.protocol !== "http" && gateway.protocol !== "websocket")) {
      throw new Error(`${origin} needs a kebab-case identifier and an HTTP or WebSocket protocol.`);
    }
    if ((id === "http" || id === "websocket") && gateway.protocol !== id) {
      throw new Error(`${origin} is reserved for the default ${id} gateway.`);
    }
    validateTags(gateway.tags, origin);
    validateManagedBy(gateway.managedBy, origin);
    if (gateway.deploy !== undefined) assertDeploySetting(gateway.deploy, origin);
    if (gateway.authorization !== undefined && typeof gateway.authorization !== "boolean") {
      throw new Error(`${origin}.authorization must be true or false.`);
    }
    if (gateway.protocol === "http") assertFrameworkUserPool(gateway.authorizer);
    else if (gateway.authorizer !== undefined) throw new Error(`${origin} configures its authorizer on $connect.`);
  }
  const routeGateway = (protocol: "http" | "websocket", key: string | undefined, origin: string) => {
    if (key === undefined || key === protocol) return {};
    if (apiGatewayDeclaration(config, key)?.protocol !== protocol) {
      throw new Error(`${origin} must select a declared ${protocol} gateway.`);
    }
    return { gateway: key };
  };

  const claim = (
    kind: TargetKind,
    source: { readonly directory?: unknown; readonly id?: unknown },
    role: TargetRole,
    section: LambdaSection | undefined,
    definition: ResolvableLambdaDefinition,
    serviceDefinition: ServiceTargetDefinition | undefined,
    origin: string,
    extra: {
      readonly taskDefinition?: TaskTargetDefinition;
      readonly agentDefinition?: AgentTargetDefinition;
      readonly workflow?: NormalizedWorkflow;
      readonly deploy?: DeploySetting;
      readonly trigger?: "manual" | undefined;
      readonly productionHooks?: CustomResourceProductionHooks;
    } = {},
  ): MutableTarget => {
    // A workflow is authored entirely in the config, so it has no directory to
    // normalize, claim or compare - the one asymmetry the union above exists for.
    const directory =
      kind === "workflow"
        ? undefined
        : normalizeFrameworkDirectory(source.directory, origin);
    if (source.id !== undefined && typeof source.id !== "string") {
      throw new Error(`${origin} must declare "id" as a string.`);
    }
    const id = source.id ?? getDirectoryTargetId(directory as FrameworkDirectory);
    if (!TARGET_ID_PATTERN.test(id)) {
      throw new Error(
        `${origin} resolves to target id "${id}", which is not a kebab-case id such as "sign-in". Declare an explicit "id".`,
      );
    }
    // A service becomes a container named after its id, so a collision with the
    // framework's own local infrastructure is rejected at declaration —
    // including a declaration currently disabled, which could be enabled later.
    if (
      kind === "service" &&
      (RESERVED_LOCAL_SERVICE_NAMES as readonly string[]).includes(id)
    ) {
      throw new Error(
        `${origin} resolves to service id "${id}", which names one of the framework's own local containers. Declare a different "id".`,
      );
    }
    const reference = toTargetReference(kind, id);
    if (kind === "lambda") {
      // Checked before the comparisons below, so a self-contradictory entry is
      // reported as one rather than as a disagreement with its sibling.
      validateLambdaBuildDefinition(config, origin, definition);
    }
    const deploy =
      extra.deploy ?? definition.deploy ?? serviceDefinition?.deploy ?? "both";
    assertDeploySetting(deploy, origin);
    // Cloud settings are part of one deployed workload, so two routes reaching
    // it may not ask for different environments, grants or sizing. Resolved
    // (and canonically ordered) before comparison, like the build settings.
    const settings = resolveTargetSettings(
      id,
      role,
      kind === "service"
        ? serviceDefinition ?? {}
        : kind === "task"
          ? extra.taskDefinition ?? {}
          : kind === "agent"
            ? extra.agentDefinition ?? {}
          : definition,
      origin,
      config.defaults.container,
      config.database?.resource,
      config.defaults.database?.pool,
      config.userPool,
    );
    const { cloud, environment, secrets } = settings;
    // Defaults are folded in before comparing, so two routes that reach one
    // target through different-looking entries are still recognized as agreeing.
    const resolvedSpec =
      kind === "workflow"
        ? stableStringify({ cloud: canonicalizeCloudTarget(cloud), workflow: extra.workflow })
        : kind === "task"
        ? stableStringify({
            cloud: canonicalizeCloudTarget(cloud),
            environment,
            secrets,
            local: extra.taskDefinition
              ? resolveTaskLocalSpec(extra.taskDefinition, origin)
              : undefined,
          })
        : kind === "lambda"
        ? stableStringify({
            build: resolveLambdaTargetDefinition(
              config,
              id,
              directory as FrameworkDirectory,
              definition,
              section,
            ),
            cloud: canonicalizeCloudTarget(cloud),
            environment,
            secrets,
          })
        : stableStringify({
            cloud: canonicalizeCloudTarget(cloud),
            environment,
            secrets,
            port: serviceDefinition?.port,
            healthCheckPath: serviceDefinition?.healthCheckPath,
          });

    const tagDeclaration = kind === "service" ? serviceDefinition : kind === "task" ? extra.taskDefinition : kind === "agent" ? extra.agentDefinition : definition;
    const tags = validateTags(tagDeclaration?.tags, origin);
    const managedBy = validateManagedBy(tagDeclaration?.managedBy, origin);
    const existing = targets.get(reference);
    if (existing) {
      if (!sameTags(existing.tags, tags)) throw new Error(`Target "${reference}" has conflicting tags in ${existing.origins[0]} and ${origin}. Routes sharing compute must declare the same tags; a route cannot retag its shared target.`);
      if (!sameManagedBy(existing.managedBy, managedBy)) throw new Error(`Target "${reference}" has conflicting managedBy in ${existing.origins[0]} and ${origin}. Every declaration of one workload must agree on who owns it.`);
      if (existing.role !== role) {
        throw new Error(
          `Target "${reference}" is declared as ${existing.role} in ${existing.origins[0]} and as ${role} in ${origin}. A target belongs to exactly one invocation surface; share an application module instead of one Lambda identity.`,
        );
      }
      if (existing.directory !== directory) {
        throw new Error(
          `Target "${reference}" resolves to "${existing.directory}" in ${existing.origins[0]} and to "${directory}" in ${origin}. Give one of them an explicit "id".`,
        );
      }
      if (existing.resolvedSpec !== resolvedSpec) {
        throw new Error(
          `Target "${reference}" is declared with different build or cloud settings in ${existing.origins[0]} and ${origin}. Routes may share a target only when their resolved settings agree.`,
        );
      }
      if (deployKey(existing.deploy) !== deployKey(deploy)) {
        throw new Error(
          `Target "${reference}" is declared with deploy "${existing.deploy}" in ${existing.origins[0]} and "${deploy}" in ${origin}. Routes may share a target only when their deploy settings agree.`,
        );
      }
      existing.origins.push(origin);
      return existing;
    }

    const directoryOwner =
      directory === undefined ? undefined : directoryOwners.get(directory);
    if (directoryOwner) {
      throw new Error(
        `Directory "${directory}" is claimed by target "${directoryOwner.reference}" in ${directoryOwner.origins[0]} and by "${reference}" in ${origin}. One directory builds one target.`,
      );
    }

    const workload = kind === "service" ? serviceDefinition : kind === "task" ? extra.taskDefinition : kind === "agent" ? extra.agentDefinition : definition;
    if (kind !== "lambda" && workload && "vpc" in workload) throw new Error(`${origin}: ${kind === "service" || kind === "task" ? "declare container placement as cloud.vpc" : `${kind} does not support VPC placement`}.`);
    const declaredVpc = kind === "lambda" ? definition.vpc : cloud.service?.vpc ?? cloud.task?.vpc;
    const selectedVpc = declaredVpc ? resolveNetwork(config, declaredVpc) : undefined;
    const target = {
      tags,
      ...(managedBy === undefined ? {} : { managedBy }),
      kind,
      id,
      reference,
      ...(directory === undefined ? {} : { directory }),
      role,
      ...(section ? { section } : {}),
      ...(extra.trigger === undefined ? {} : { trigger: extra.trigger }),
      ...(extra.productionHooks === undefined ? {} : { productionHooks: extra.productionHooks }),
      deploy,
      ...settings,
      ...(selectedVpc ? { vpc: selectedVpc } : {}),
      origins: [origin],
      definition,
      ...(serviceDefinition ? { serviceDefinition } : {}),
      ...(extra.taskDefinition ? { taskDefinition: extra.taskDefinition } : {}),
      ...(extra.agentDefinition ? { agentDefinition: extra.agentDefinition } : {}),
      ...(extra.workflow ? { workflow: extra.workflow } : {}),
      resolvedSpec,
    } as MutableTarget;
    targets.set(reference, target);
    if (directory !== undefined) directoryOwners.set(directory, target);
    return target;
  };

  /**
   * The same claim, narrowed to a kind that has a directory.
   *
   * The guard is unreachable by construction - `workflow` is the only kind
   * without a source - and stays rather than becoming a cast, so a fourth kind
   * added later reports the omission instead of producing a target whose
   * directory is quietly `undefined`.
   */
  const claimSourced = (
    ...args: Parameters<typeof claim>
  ): MutableSourcedTarget => {
    const target = claim(...args);
    if (target.kind === "workflow") {
      throw new Error(
        `${args[6]} claims a ${target.kind} target through the source-backed path.`,
      );
    }
    return target;
  };

  for (const [key, definition] of Object.entries(config.http)) {
    const origin = `http["${key}"]`;
    const routeKey = definition.route ?? key;
    if (routeKey !== false) assertHttpRouteKey(routeKey, origin, { allowCatchAll: false });
    rejectObsoleteField(
      definition,
      "path",
      origin,
      "The object key is the public path now; remove the field.",
    );
    // Keep the diagnostic descriptive even when JavaScript or a cast bypasses
    // the section-specific TypeScript contracts.
    if ((definition as { readonly localReplay?: true }).localReplay) {
      throw new Error(
        `${origin} declares localReplay, but it also declares an http route. Only Lambdas that AWS invokes directly — no http or webSocket route — can capture for local replay.`,
      );
    }
    const target = claimSourced(
      "lambda",
      definition,
      "http",
      "http",
      definition,
      undefined,
      origin,
    );
    let methods = normalizeMethods(definition.methods, origin);
    if (definition.head !== undefined && typeof definition.head !== "boolean") {
      throw new Error(`${origin}.head must be a boolean.`);
    }
    if (definition.head) {
      if (methods === "*" || !methods.includes("GET") || methods.includes("HEAD")) {
        throw new Error(`${origin}.head requires an explicit GET method and adds HEAD automatically.`);
      }
      methods = [...methods, "HEAD"];
    }
    if (routeKey === false || config.apiGateways?.[definition.gateway ?? "http"] === false) continue;
    http.push({
      ...routeGateway("http", definition.gateway, origin),
      path: routeKey,
      methods,
      ...(definition.auth === true ? { auth: true as const } : {}),
      type: "lambda",
      target: target.id,
      directory: target.directory,
      origin,
    });
  }

  for (const [key, definition] of Object.entries(config.webSocket)) {
    const origin = `webSocket["${key}"]`;
    const routeKey = definition.route ?? key;
    if (routeKey !== false) assertWebSocketRouteKey(routeKey, origin);
    if ((definition as { readonly localReplay?: true }).localReplay) {
      throw new Error(
        `${origin} declares localReplay, but it also declares a webSocket route. Only Lambdas that AWS invokes directly — no http or webSocket route — can capture for local replay.`,
      );
    }
    const target = claim(
      "lambda",
      definition,
      "webSocket",
      "webSocket",
      definition,
      undefined,
      origin,
    );

    let authorizer: MutableTarget | undefined;
    if (definition.authorizer) {
      if (routeKey !== "$connect" && routeKey !== false) {
        throw new Error(
          `${origin} declares an authorizer. API Gateway authorizes the connection handshake, so an authorizer belongs on the "$connect" route.`,
        );
      }
      const authorizerOrigin = `${origin}.authorizer`;
      rejectObsoleteField(
        definition.authorizer,
        "handler",
        authorizerOrigin,
        'Name the implementation with "directory"; "handler" is the exported function name.',
      );
      authorizer = claim(
        "lambda",
        definition.authorizer,
        "webSocketAuthorizer",
        "webSocket",
        definition.authorizer,
        undefined,
        authorizerOrigin,
      );
    }

    if (routeKey === false || config.apiGateways?.[definition.gateway ?? "websocket"] === false) continue;
    webSocket.push({
      ...routeGateway("websocket", definition.gateway, origin),
      routeKey,
      target: target.reference as LambdaTarget,
      ...(authorizer ? { authorizer: authorizer.reference as LambdaTarget } : {}),
      origin,
    });
  }

  for (const [id, definition] of Object.entries(config.events)) {
    const origin = `events["${id}"]`;
    if ("id" in definition) {
      throw new Error(
        `${origin} declares "id". The object key is already this target's id.`,
      );
    }
    claim(
      "lambda",
      { directory: definition.directory ?? getDefaultEventDirectory(id), id },
      "event",
      "events",
      definition,
      undefined,
      origin,
    );
  }

  for (const [id, definition] of Object.entries(config.customResources ?? {})) {
    const origin = `customResources["${id}"]`;
    if ("id" in definition) throw new Error(`${origin} declares "id". The object key is already this target's id.`);
    for (const field of ["localReplay", "triggers", "onFailure"] as const) {
      if (field in definition) throw new Error(`${origin}.${field} is only supported by event Lambdas.`);
    }
    const productionHooks = validateCustomResourceProductionHooks(definition.productionHooks, origin);
    claim(
      "lambda",
      { directory: definition.directory ?? getDefaultCustomResourceDirectory(id), id },
      "customResource",
      "customResources",
      definition,
      undefined,
      origin,
      { productionHooks, trigger: validateCustomResourceTrigger(definition, origin) },
    );
  }

  // Keyed by target id, like events and tasks: a Gateway invokes a tool and a
  // Runtime hosts an agent, so neither has a route to be keyed by.
  for (const [id, definition] of Object.entries(config.tools ?? {})) {
    const origin = `tools["${id}"]`;
    if ("id" in definition) {
      throw new Error(`${origin} declares "id". The object key is already this target's id.`);
    }
    claim(
      "lambda",
      { directory: definition.directory ?? getDefaultToolDirectory(id), id },
      "tool",
      "tools",
      definition,
      undefined,
      origin,
      { deploy: getToolDeploySetting(config, id) },
    );
  }

  for (const [id, definition] of Object.entries(config.agents ?? {})) {
    const origin = `agents["${id}"]`;
    if (definition.route !== undefined) {
      assertHttpRouteKey(definition.route, `${origin}.route`, { allowCatchAll: false });
    }
    if ("id" in definition) {
      throw new Error(`${origin} declares "id". The object key is already this target's id.`);
    }
    claim(
      "agent",
      { directory: definition.directory ?? getDefaultAgentDirectory(id), id },
      "agent",
      undefined,
      {},
      undefined,
      origin,
      { agentDefinition: definition, deploy: definition.deploy ?? "both" },
    );
  }

  validateAgentCoreConfig(config);

  for (const [routeKey, definition] of Object.entries(config.services)) {
    const origin = `services["${routeKey}"]`;
    assertHttpRouteKey(routeKey, origin, { allowCatchAll: true });
    if (definition.route !== undefined && definition.route !== false) {
      throw new Error(`${origin}.route must be false or omitted.`);
    }
    rejectObsoleteField(
      definition,
      "http",
      origin,
      'The object key is the public path; declare "methods" and "auth" directly on the entry.',
    );
    if (
      definition.port !== undefined &&
      (!Number.isInteger(definition.port) ||
        definition.port < 1 ||
        definition.port > 65535)
    ) {
      throw new Error(`${origin} must declare a port between 1 and 65535.`);
    }
    if (
      definition.healthCheckPath !== undefined &&
      !definition.healthCheckPath.startsWith("/")
    ) {
      throw new Error(
        `${origin} must declare healthCheckPath as an absolute path such as "/health".`,
      );
    }
    // Fails here rather than at generation, so an invalid local section is
    // reported against the entry that wrote it.
    rejectObsoleteField(definition, "local", origin, "A service's local container is generated from this declaration and x-framework-service in docker-compose.yml; change one service in docker-compose.override.yml, or declare it in docker-compose.yml.");
    // Locally the dev server checks the token before proxying; in AWS only API
    // Gateway does, so a load balancer reachable around it would make
    // `auth: true` true in one lane and false in the other.
    if (
      definition.auth === true &&
      (definition.cloud as ServiceCloudSettings | undefined)?.publicLoadBalancer === true
    ) {
      throw new Error(
        `${origin} declares auth: true with cloud.publicLoadBalancer: true. A public load balancer is reachable without the HTTP API's authorizer, so auth: true would hold locally and not in AWS. Remove publicLoadBalancer (a service's load balancer is private by default, reached through a VPC link), or remove auth: true and verify tokens inside the service.`,
      );
    }
    const target = claimSourced(
      "service",
      definition,
      "service",
      undefined,
      {},
      definition,
      origin,
    );
    const methods = normalizeMethods(definition.methods, origin);
    if (definition.route === false || config.apiGateways?.http === false) continue;
    http.push({
      path: routeKey,
      methods,
      ...(definition.auth === true ? { auth: true as const } : {}),
      type: "service",
      target: target.id,
      directory: target.directory,
      origin,
    });
  }

  for (const [id, definition] of Object.entries(config.tasks ?? {})) {
    const origin = `tasks["${id}"]`;
    if (definition === null || typeof definition !== "object") {
      throw new Error(`${origin} is not a task declaration.`);
    }
    if ("id" in definition) {
      throw new Error(
        `${origin} declares "id". The object key is already this target's id.`,
      );
    }
    for (const field of ["methods", "auth", "port", "healthCheckPath"] as const) {
      rejectObsoleteField(
        definition,
        field,
        origin,
        "A task runs to completion and is never routed; declare it under services if it serves requests.",
      );
    }
    // Fails here rather than at generation, so an invalid local section is
    // reported against the entry that wrote it.
    resolveTaskLocalSpec(definition, origin);
    claim(
      "task",
      { directory: definition.directory ?? getDefaultTaskDirectory(id), id },
      "task",
      undefined,
      {},
      undefined,
      origin,
      { taskDefinition: definition, deploy: definition.deploy ?? "both" },
    );
  }

  for (const [id, definition] of Object.entries(config.workflows ?? {})) {
    const origin = `workflows["${id}"]`;
    if (definition === null || typeof definition !== "object") {
      throw new Error(`${origin} is not a workflow declaration.`);
    }
    for (const field of ["id", "directory", "environment", "secrets"] as const) {
      rejectObsoleteField(
        definition,
        field,
        origin,
        field === "id"
          ? "The object key is already this target's id."
          : "A workflow lives in the config and has no source or process of its own.",
      );
    }
    if (!TARGET_ID_PATTERN.test(id)) {
      throw new Error(
        `${origin} is keyed by "${id}", which is not a kebab-case id such as "nightly-rollup".`,
      );
    }
    const workflow = normalizeWorkflow(id, definition, origin);
    claim(
      "workflow",
      { id },
      "workflow",
      undefined,
      { tags: definition.tags, ...(definition.managedBy === undefined ? {} : { managedBy: definition.managedBy }) },
      undefined,
      origin,
      { workflow, deploy: definition.deploy ?? "both" },
    );
  }

  // Every declaration is compared, including one disabled in a scope, so
  // flipping a deploy toggle can never activate a collision that was hiding.
  for (const [index, left] of http.entries()) {
    const authorizer = apiGatewayDeclaration(config, left.gateway ?? "http");
    const target = targets.get(toTargetReference(left.type, left.target));
    if (left.auth && authorizer?.protocol === "http" && config.userPool
      && (target?.definition.userPool || target?.serviceDefinition?.userPool)
      && (resourceAttributeKey(authorizer.authorizer.userPoolId) !== resourceAttributeKey(config.userPool.userPoolId)
        || resourceAttributeKey(authorizer.authorizer.userPoolClientId) !== resourceAttributeKey(config.userPool.userPoolClientId))) {
      throw new Error(`${left.origin} and its HTTP gateway must use the same Cognito pool and client for a handler with userPool: true.`);
    }
    for (const right of http.slice(index + 1)) {
      if (left.gateway === right.gateway && left.type === "lambda" && right.type === "lambda" && left.path === right.path) {
        throw new Error(`HTTP Lambda routes ${left.origin} and ${right.origin} both declare ${left.path} on one gateway. Register its methods in one declaration.`);
      }
      const methodOverlap = routeMethods(left).some((method) =>
        routeMethods(right).includes(method),
      );
      if (left.gateway === right.gateway && methodOverlap && pathsOverlap(left.path, right.path)) {
        throw new Error(
          `HTTP routes ${left.origin} (${left.type}:${left.target}) and ${right.origin} (${right.type}:${right.target}) both accept ${exampleConflictingRequest(left, right)}. One request belongs to one route.`,
        );
      }
    }
  }

  // Agent browser paths are full URLs on the application origin. HTTP/service
  // keys live under /api. CloudFront selects an origin by path, not by method,
  // so an agent cannot share a browser path even with a GET-only HTTP route.
  // Compare all declarations, including disabled lanes, before any side effects.
  const agentRoutes = getAgentBrowserRoutes(config);
  for (const [index, agent] of agentRoutes.entries()) {
    const origin = `agents["${agent.id}"].route`;
    if (agent.path === "/__gateway" || agent.path.startsWith("/__gateway/")) throw new Error(`${origin} uses the reserved local API gateway prefix /__gateway.`);
    for (const other of agentRoutes.slice(index + 1)) {
      if (agent.path === other.path) {
        throw new Error(`Browser route collision: ${origin} (agent:${agent.id}) and agents["${other.id}"].route (agent:${other.id}) both claim ${agent.path}. Choose a distinct route.`);
      }
    }
    for (const route of http.filter(route => route.gateway === undefined)) {
      const browserPath = route.path === "/" ? "/api" : `/api${route.path}`;
      if (pathsOverlap(agent.path, browserPath)) {
        throw new Error(`Browser route collision: ${origin} (agent:${agent.id}, ${agent.path}) and ${route.origin} (${route.type}:${route.target}, ${browserPath}) overlap at ${agent.path}. CloudFront routes by path regardless of HTTP method; choose a distinct route.`);
      }
    }
  }

  assertDistinctConstructIds(targets);
  assertOrchestrationIdentities(targets);
  assertReferencesAreDeclared(config, targets);
  assertInvocationEdges(targets, config);
  const keys = new Set<string>();
  for (const route of webSocket) {
    const key = `${route.gateway ?? "websocket"}:${route.routeKey}`;
    if (keys.has(key)) throw new Error(`${route.origin} repeats WebSocket route ${key}.`);
    keys.add(key);
  }
  for (const [id, gateway] of Object.entries(config.apiGateways ?? {})) {
    if (gateway && gateway.protocol === "websocket" && gateway.authorization === true
      && !webSocket.some(route => (route.gateway ?? "websocket") === id && route.routeKey === "$connect" && route.authorizer)) {
      throw new Error(`apiGateways["${id}"] requires an authorizer on its $connect route before enabling authorization.`);
    }
  }
  for (const connect of webSocket.filter(route => route.authorizer && route.routeKey === "$connect" && apiGatewayDeclaration(config, route.gateway ?? "websocket")?.authorization !== false)) {
    const connectTarget = targets.get(connect.target)!;
    const authorizer = targets.get(connect.authorizer!)!;
    if (!deployFits(connectTarget.deploy, authorizer.deploy)) throw new Error("$connect deployment must fit inside its authorizer's deployment, including its condition.");
    for (const route of webSocket.filter(route => route.gateway === connect.gateway)) {
      if (!deployFits(targets.get(route.target)!.deploy, connectTarget.deploy)) throw new Error(`${route.origin} deployment must fit inside $connect's deployment, including its condition, so the authorizer cannot be bypassed.`);
    }
  }
  assertNetworkEdges(config, targets);
  validatePrivateHostedZones(config, targets);

  return { networks, targets, http, webSocket, triggers: normalizeTriggers(config.events, config.resources ?? {}), failureDestinations: normalizeFailureDestinations(config.events, config.resources ?? {}) };
}

/**
 * The construct id AgentCore's resources live under, in the stack it shares
 * with the workflows. A workflow's state machine is built at that stack's top
 * level under its own construct id, so a workflow may not resolve to this one.
 */
export const AGENTCORE_CONSTRUCT_ID = "AgentCore";

/**
 * Workflows, agents and tools deploy in one stack, so what each puts at that
 * stack's top level has to be distinct across all three kinds: a workflow's
 * construct id against AgentCore's, and every output id against every other.
 * Two such collisions would otherwise surface as a CDK error naming a construct
 * the author never wrote.
 */
function assertOrchestrationIdentities(targets: ReadonlyMap<TargetReference, MutableTarget>): void {
  const outputs = new Map<string, MutableTarget>();
  for (const target of targets.values()) {
    const orchestrated = target.kind === "workflow" || target.kind === "agent" || target.role === "tool";
    if (!orchestrated) continue;
    if (target.kind === "workflow" && target.cloud.constructId === AGENTCORE_CONSTRUCT_ID) {
      throw new Error(
        `${target.origins[0] ?? target.reference} resolves to construct id "${AGENTCORE_CONSTRUCT_ID}", which the framework's AgentCore resources use in the stack workflows share with them. Rename the workflow.`,
      );
    }
    for (const spec of Object.values(target.cloud.outputs)) {
      const existing = outputs.get(spec.id);
      if (existing) {
        throw new Error(
          `Targets "${existing.reference}" and "${target.reference}" both declare the output id "${spec.id}", and workflows, agents and tools publish their outputs from one stack. Rename one of them.`,
        );
      }
      outputs.set(spec.id, target);
    }
  }
}

/**
 * Two targets may not resolve to one construct id.
 *
 * PascalCase is not injective over kebab-case ids — `a-1` and `a1` both become
 * `A1` — so the derived default can collide. Reported rather than silently
 * suffixed: a generated suffix would depend on declaration order, and a
 * CloudFormation logical id that moves replaces a deployed resource.
 */
function assertDistinctConstructIds(
  targets: ReadonlyMap<TargetReference, MutableTarget>,
): void {
  const owners = new Map<string, MutableTarget>();
  for (const target of targets.values()) {
    // Compared per kind: a Lambda and a service never share a stack, and their
    // ids are already namespaced by the target reference.
    const key = `${target.kind}:${target.cloud.constructId}`;
    const existing = owners.get(key);
    if (existing) {
      throw new Error(
        `Targets "${existing.reference}" and "${target.reference}" both resolve to construct id "${target.cloud.constructId}". Declare an explicit cloud.constructId on one of them.`,
      );
    }
    owners.set(key, target);
  }
}

/**
 * Every reference a target uses has to name a declaration in this config's
 * catalog, with the kind it was declared as.
 *
 * TypeScript already rejects a reference outside a section's catalog view. This
 * is the runtime half of the same rule, for the JavaScript and cast-shaped ways
 * around it — and for a reference that survived a catalog entry being deleted.
 */
function assertReferencesAreDeclared(
  config: FrameworkConfig,
  targets: ReadonlyMap<TargetReference, MutableTarget>,
): void {
  const declared = new Map<string, ResourceReference | import("./cdk-resources").CdkResourceSpec>();
  for (const reference of [...listResourceDeclarations(config.resources ?? {}), ...listCdkResourceDeclarations(config.resources ?? {})]) {
    declared.set(reference.path.join("."), reference);
  }
  // A stack's group has no members until one is asked for, so a reference into
  // one is recognized by its path rather than by lookup. The stack's own type
  // is what decided the member exists; this only says the group was declared.
  const groups = listCdkResourceGroupDeclarations(config.resources ?? {});
  const declaredNatively = (path: readonly string[]): boolean =>
    isCdkResource(declared.get(path.join("."))) || groups.some((group) => isGroupMember(group, path));

  const check = (
    reference: ResourceReference,
    kind: ResourceKind,
    origin: string,
    where: string,
  ): void => {
    const key = reference.path.join(".");
    const match = declared.get(key);
    if (!match) {
      // A stack member is whatever its field holds, and all three are legal
      // here: a construct read through a string attribute, a string the stack
      // computed, or a secret read through `.arn`, `.value` or `.field()`. The
      // stack's own type already decided which the field is; there is nothing
      // left for this to check beyond the group being declared at all.
      if (declaredNatively(reference.path)) return;
      throw new Error(
        `${origin} ${where} references ${formatResourceReference(reference)}, which is not declared in this config's inputs or stacks catalogs.`,
      );
    }
    if (isCdkResource(match)) {
      if (kind !== "string" || !reference.attribute) throw new Error(`${origin} must reference a native string attribute of stacks.${key}.`);
      return;
    }
    if (match.kind !== kind) {
      throw new Error(
        `${origin} ${where} uses ${formatResourceReference(reference)} as a ${kind} resource, but the catalog declares it as ${match.kind}.`,
      );
    }
  };

  if (isFrameworkDatabase(config.database)) {
    assertDatabaseSettingInputs(config.database.settingsInputs);
    for (const [field, reference] of Object.entries(config.database.settingsInputs ?? {})) {
      const key = reference.path.join(".");
      if (declared.get(key) !== reference) {
        throw new Error(`Database settingsInputs.${field} must reference the public input registered at inputs.${key}.`);
      }
    }
  }
  for (const gateway of getGateways(config)) {
    if (typeof gateway.deploy !== "string") check(gateway.deploy.when.resource as ResourceReference, "string", `gateways["${gateway.id}"]`, "deploy.when");
  }
  for (const [id, gateway] of Object.entries(config.apiGateways ?? {})) {
    if (!gateway) continue;
    const origin = `apiGateways["${id}"]`;
    if (gateway.deploy && typeof gateway.deploy !== "string") check(gateway.deploy.when.resource as ResourceReference, "string", origin, "deploy.when");
    if (gateway.protocol === "http") {
      for (const [field, reference] of Object.entries(gateway.authorizer)) check(reference, "string", origin, `authorizer.${field}`);
    }
  }
  for (const target of targets.values()) {
    const origin = target.origins[0] ?? target.reference;
    if (typeof target.deploy !== "string") check(target.deploy.when.resource as ResourceReference, "string", origin, "deploy.when");
    for (const binding of target.cloud.bindings) {
      if (binding.capability === "connectsTo") {
        if (!declaredNatively(binding.resource.path)) throw new Error(`${origin} declares database: true, and the config's database, stacks.${binding.resource.path.join(".")}, is not declared in its stacks catalog.`);
        continue;
      }
      if (binding.capability !== "nativeGrant" && binding.capability !== "resourceAccess" && binding.capability !== "managedPolicy") continue;
      if (!declaredNatively(binding.resource.path)) throw new Error(`${origin} grant ${binding.capability === "nativeGrant" ? binding.method : binding.capability} references a native resource absent from this catalog.`);
    }
    for (const statement of target.cloud.access) for (const resource of statement.resources) {
      const reference = accessResourceReference(resource);
      if (!reference) continue;
      if (isWorkloadArnReference(reference)) {
        if (!targets.has(reference.$targetArn)) throw new Error(`${origin} cloud.access references undeclared target ${reference.$targetArn}.`);
      } else check(reference, "string", origin, "cloud.access");
    }
    for (const [name, value] of Object.entries(target.environment)) {
      // A `.arn` projection shares its secret's path, so it is checked against
      // the kind the catalog actually declares: reading `x.arn` when `x` was
      // replaced by a string resource is exactly what this catches.
      if (isResourceReference(value)) {
        check(
          value,
          isSecretArnReference(value) ? "secret" : "string",
          origin,
          `environment "${name}"`,
        );
      }
    }
    for (const binding of getSecretBindings(target.cloud.bindings)) {
      check(binding.secret, "secret", origin, `cloud.bindings "${binding.environment}"`);
    }
    for (const [name, entry] of Object.entries(target.secrets)) {
      check(entry, "secret", origin, `secrets "${name}"`);
    }
    for (const [index, requirement] of target.cloud.requirements.entries()) {
      const where = `cloud.requirements[${index}]`;
      if (requirement.when) {
        check(requirement.when.resource, "string", origin, `${where} "when"`);
      }
      // Either kind is allowed here, so the catalog's own kind is what this
      // has to match: a reference that outlived its declaration being replaced
      // by one of the other kind is exactly what this catches.
      for (const reference of requirement.require) {
        check(reference, reference.kind, origin, `${where} "require"`);
      }
    }
  }
}

/**
 * Every invocation edge this config declares, checked as a graph.
 *
 * An edge is a binding (`runsTask`, `startsWorkflow`) or a workflow step. All
 * of them are checked here, after every target has been claimed, so declaration
 * order does not matter: a task declared below its caller is the same edge as
 * one declared above it.
 *
 * Three separate questions, deliberately not conflated. Does the destination
 * exist, with the kind the edge assumed? Is it enabled in the same execution
 * lane the caller runs in - because a caller with no destination in the lane it
 * actually runs in is a runtime failure, not a toggle? And do the edges form a
 * cycle, which no execution order can satisfy?
 *
 * `cloud.requirements` answers none of these: it validates resource *inputs*,
 * and says nothing about target availability or invocation permission.
 */
/** The catalog entry a path belongs to: a stack's group for its member, else the entry. */
function catalogGroup(path: readonly string[]): string {
  return (path.length > 1 ? path.slice(0, -1) : path).join(".");
}

/**
 * Network edges, checked across the whole config.
 *
 * A connection is decided by its declaration's path, never by whether the
 * resource is present in the graph being built: a development deployment
 * builds no database, and the local lane still has to
 * hold the edge exactly as a production network would. That is what makes
 * "works in a dev deployment" mean "works in prod" for the network too.
 */
function assertNetworkEdges(
  config: FrameworkConfig,
  targets: ReadonlyMap<TargetReference, MutableTarget>,
): void {
  const describe = (target: MutableTarget): string => target.origins[0] ?? target.reference;
  const lambdaSpec = (target: MutableTarget) =>
    resolveLambdaTargetDefinition(config, target.id, target.directory as FrameworkDirectory, target.definition, target.section);
  const splitDatabase = isFrameworkDatabase(config.database) && config.database.rolePolicy === "split-v1";

  /** Why a Lambda cannot run in the VPC, or undefined when it can. */
  const outsideTheNetwork = (target: MutableTarget): string | undefined => {
    if (target.kind !== "lambda") return undefined;
    const spec = lambdaSpec(target);
    if (spec.packaging === "zip" && isNodeLambdaRuntime(spec.runtime)) return undefined;
    return `It is a ${spec.packaging === "container" ? "container" : spec.runtime} Lambda, and only TypeScript Lambdas run inside the VPC`;
  };

  for (const target of targets.values()) {
    const [databaseBinding] = getConnectsToBindings(target.cloud.bindings);
    const database = databaseBinding !== undefined;
    if (databaseBinding?.role === "migrator") {
      if (!splitDatabase) throw new Error(`${describe(target)} declares a database migrator without a split-v1 managed database.`);
      if (target.kind !== "task" || target.deploy !== "cloud-only") throw new Error(`${describe(target)} can use database.role "migrator" only as a cloud-only operator task.`);
    }
    if (target.kind === "task" && target.environment.DATABASE_REVIEW_WRITER_IDENTITY === "1") {
      if (databaseBinding?.connection !== "direct" || target.deploy !== "cloud-only") throw new Error(`${describe(target)} declares reviewed database operations and needs a direct writer and cloud-only deployment.`);
      if (splitDatabase && databaseBinding.role !== "migrator") throw new Error(`${describe(target)} declares reviewed database operations and needs database.role "migrator" under split-v1.`);
    }
    const subnet = target.kind === "lambda" ? lambdaSpec(target).subnet : "none";
    const networked = target.kind === "service" || target.kind === "task" || database || subnet !== "none";
    if (!networked) {
      if (target.vpc) throw new Error(`${describe(target)} cannot declare a VPC for ${target.kind}.`);
      continue;
    }
    const selected = resolveNetwork(config, target.vpc);
    if (database && selected.id !== config.database?.vpc.id) throw new Error(`${describe(target)} is in VPC "${selected.id}" but the database is in VPC "${config.database?.vpc.id}". Cross-VPC database access is not supported.`);
    const flag = database ? "declares database: true" : `has subnet: "${subnet}"`;
    const outside = outsideTheNetwork(target);
    if (outside) {
      throw new Error(`${describe(target)} ${flag}. ${outside}: ${database ? "reach the database from a TypeScript Lambda instead" : 'give it subnet: "none"'}.`);
    }
    if (target.role === "event" && isDeploySettingEnabled(target.deploy, "cloud", "unconditioned") && (config.events?.[target.id]?.localReplay !== true || !isDeploySettingEnabled(target.deploy, "local", "unconditioned"))) {
      throw new Error(
        `${describe(target)} ${flag}, and a dev deployment builds no ${database ? "database" : "network"}. AWS invokes this event in a dev deployment too, so its handler has to run locally: add localReplay: true and enable the local deployment lane.`,
      );
    }
  }

  // What each deployed workload's subnet lets it reach, against what it has to
  // reach: checked here rather than at a production synth, so the config that
  // runs locally is the config that deploys. Only the AWS calls the framework
  // itself knows about are checked. Local execution uses ordinary networking;
  // application calls need separate deployed verification of VPC reachability.
  const endpointList = (services: readonly EndpointService[]): string =>
    services.map((service) => `"${service}"`).join(", ");
  const endpointFix = (network: FrameworkNetwork, services: readonly EndpointService[]): string => {
    const interfaces = services.filter((service) => service !== "s3" && service !== "dynamodb");
    const gateways = services.filter((service) => service === "s3" || service === "dynamodb");
    return [
      interfaces.length > 0
        ? `add ${endpointList(interfaces)} to interfaceEndpoints in the selected VPC declaration (about ${formatMonthlyCost(interfaceEndpointsMonthlyCost(network, interfaces.length))} a month at ${network.zones} zones)`
        : undefined,
      ...gateways.map((service) => `set gatewayEndpoints.${service}: true`),
    ].filter(Boolean).join(" and ");
  };

  for (const target of targets.values()) {
    if (!isDeploySettingEnabled(target.deploy, "cloud", "unconditioned")) continue;
    const container = target.kind === "service" || target.kind === "task"
      ? target.cloud.service ?? target.cloud.task
      : undefined;
    const subnet = target.kind === "lambda" ? lambdaSpec(target).subnet : undefined;
    if (!target.vpc) continue;
    const network = resolveNetwork(config, target.vpc);

    // A public container leaves through its own address, a private subnet
    // with a NAT gateway reaches everything, and a Lambda reaches whatever
    // its subnet has a route to.
    if (container) {
      if (container.subnet !== "private" || subnetEgress(network, "private").ipv4) continue;
    } else {
      if (subnet === undefined || subnet === "none") continue;
      const egress = subnetEgress(network, subnet);
      if (egress.ipv4 || egress.ipv6) continue;
    }

    const needs: { readonly service: EndpointService; readonly why: string }[] = [];
    if (container) {
      needs.push(
        { service: "ecr.api", why: "to pull its image" },
        { service: "ecr.dkr", why: "to pull its image" },
        { service: "s3", why: "its image layers" },
        { service: "logs", why: "to ship its logs" },
      );
    }
    if (getSecretBindings(target.cloud.bindings).length > 0 || Object.keys(target.secrets).length > 0) {
      needs.push({ service: "secretsmanager", why: "it reads a secret" });
    }
    for (const binding of target.cloud.bindings) {
      if (binding.capability === "runsTask") needs.push({ service: "ecs", why: `it runs task:${binding.task}` });
      if (binding.capability === "startsWorkflow") needs.push({ service: "states", why: `it starts workflow:${binding.workflow}` });
      if (binding.capability === "completesCallback") needs.push({ service: "states", why: "it completes a workflow callback" });
      if (binding.capability === "invokesAgent") needs.push({ service: "bedrock-agentcore", why: `it invokes agent:${binding.agent}` });
    }
    const where = container
      ? `runs in a private subnet, and the selected VPC declaration gives the private subnets no IPv4 way out (no NAT gateway), which Fargate starts a task through`
      : subnet === "isolated"
        ? `has subnet: "isolated", which reaches nothing beyond the VPC but the network's endpoints`
        : `has subnet: "private", and the selected VPC declaration gives the private subnets no way out (no egress-only internet gateway and no NAT gateway)`;
    const otherFixes = container
      ? `, or set natGateway: true (about ${formatMonthlyCost(NETWORK_PRICES.natGatewayMonthly)} a month), or give it cloud.subnet: "public"`
      : subnet === "isolated"
        ? `, or give it subnet: "private"`
        : `, or turn on egressOnlyInternetGateway, which is free`;

    if (target.cloud.manageConnections) {
      throw new Error(
        `${describe(target)} ${where}, and it pushes to WebSocket connections through API Gateway's management API, which no interface endpoint reaches: an execute-api endpoint serves private APIs only. ${subnet === "isolated" ? 'Give it subnet: "private" or "none"' : 'Turn on egressOnlyInternetGateway or natGateway in the selected VPC declaration, or give it subnet: "none"'}.`,
      );
    }
    const missing = needs.filter((need, index) =>
      !hasEndpoint(network, need.service) && needs.findIndex((other) => other.service === need.service) === index);
    if (missing.length === 0) continue;
    const reasons = [...new Set(missing.map((need) => need.why))]
      .map((why) => `${endpointList(missing.filter((need) => need.why === why).map((need) => need.service))} (${why})`)
      .join(", ");
    throw new Error(
      `${describe(target)} ${where}. It needs ${missing.length === 1 ? "the endpoint" : "the endpoints"} ${reasons}: ${endpointFix(network, missing.map((need) => need.service))}${otherFixes}.`,
    );
  }

  // The database's IAM login is created on deploy by a function in the
  // private subnets that reads the master secret.
  const usesDatabase = [...targets.values()].some((target) => getConnectsToBindings(target.cloud.bindings).length > 0);
  const network = config.database ? resolveNetwork(config, config.database.vpc) : undefined;
  const privateEgress = network ? subnetEgress(network, "private") : { ipv4: true, ipv6: true };
  if (usesDatabase && !privateEgress.ipv4 && !privateEgress.ipv6 && !hasEndpoint(network!, "secretsmanager")) {
    throw new Error(
      `The database's IAM login is created on deploy by a function in the private subnets that reads the database's master secret from Secrets Manager, and the selected VPC declaration gives the private subnets no way out. Turn on egressOnlyInternetGateway, which is free, or ${endpointFix(network!, ["secretsmanager"])}.`,
    );
  }

  // Anything else read from the database's stack is an address with no route
  // to it unless the workload is in the network too.
  if (!config.database) return;
  const databaseGroup = catalogGroup(config.database.resource.path);
  for (const target of targets.values()) {
    if (getConnectsToBindings(target.cloud.bindings).length > 0) continue;
    const reads = [...Object.values(target.environment), ...Object.values(target.secrets)].filter(isResourceReference);
    const reference = reads.find((read) => catalogGroup(read.path) === databaseGroup);
    if (!reference) continue;
    const outside = outsideTheNetwork(target);
    throw new Error(
      `${describe(target)} reads ${formatResourceReference(reference)} from the database's stack but does not declare database: true, so it would have the address and no route to it. ${outside ? `${outside}: reach the database from a TypeScript Lambda instead.` : "Declare database: true."}`,
    );
  }
}

function assertInvocationEdges(
  targets: ReadonlyMap<TargetReference, MutableTarget>,
  config: FrameworkConfig,
): void {
  const describe = (target: MutableTarget): string =>
    target.origins[0] ?? target.reference;

  /** Which descriptor name each target id claims, so a collision names both. */
  const descriptorOwners = new Map<string, TargetReference>();
  for (const target of targets.values()) {
    if (target.kind !== "task" && target.kind !== "workflow" && target.kind !== "agent") continue;
    const name = descriptorEnvironmentName(target.kind, target.id);
    const existing = descriptorOwners.get(name);
    if (existing) {
      throw new Error(
        `Targets "${existing}" and "${target.reference}" both normalize to the invocation environment name "${name}". Rename one of them.`,
      );
    }
    descriptorOwners.set(name, target.reference);
  }

  /** caller reference -> destinations, for the cycle pass below. */
  const edges = new Map<TargetReference, TargetReference[]>();
  const addEdge = (from: TargetReference, to: TargetReference): void => {
    const existing = edges.get(from);
    if (existing) existing.push(to);
    else edges.set(from, [to]);
  };

  const requireDestination = (
    caller: MutableTarget,
    reference: TargetReference,
    where: string,
    runtimeBinding = false,
  ): MutableTarget => {
    const destination = targets.get(reference);
    if (!destination) {
      const { kind } = parseTargetReference(reference);
      const available = [...targets.values()]
        .filter((candidate) => candidate.kind === kind)
        .map((candidate) => candidate.id);
      throw new Error(
        `${describe(caller)} ${where} names "${reference}", which is not declared. Declared ${kind} ids: ${available.length > 0 ? available.join(", ") : "none"}.`,
      );
    }
    if (isDatabaseOperatorTask(destination)) throw new Error(`${describe(caller)} ${where} names a database migrator. Launch operator tasks through the reviewed migration workflow.`);
    for (const scope of deferInvocationAvailability && runtimeBinding ? [] : ["cloud", "local"] as const) {
      const callerEnabled = isDeploySettingEnabled(caller.deploy, scope, "unconditioned");
      const destinationEnabled = isDeploySettingEnabled(destination.deploy, scope, "unconditioned");
      if (callerEnabled && !destinationEnabled) {
        throw new Error(
          `${describe(caller)} ${where} names "${reference}", which deploy "${deployKey(destination.deploy)}" removes from the ${scope} lane the caller still runs in. An active edge needs a destination in the same lane.`,
        );
      }
    }
    if (!(deferInvocationAvailability && runtimeBinding) && !deployFits(caller.deploy, destination.deploy)) throw new Error(`${describe(caller)} ${where} names "${reference}", whose conditional deployment requires the caller to declare the identical condition.`);
    addEdge(caller.reference, reference);
    return destination;
  };

  for (const caller of targets.values()) {
    // An agent's tool list is its Gateway: each entry is an edge the agent's
    // role is granted, so it is held to the rules of every other edge.
    if (caller.kind === "agent") {
      for (const { id: toolId } of getAgentTools(config, caller.id)) {
        const where = `tools("${toolId}")`;
        const destination = requireDestination(caller, `lambda:${toolId}`, where);
        if (destination.role !== "tool") {
          throw new Error(
            `${describe(caller)} ${where} names an ${destination.role} Lambda. An agent calls Lambdas declared under tools; declare a tool there that shares the application module.`,
          );
        }
      }
    }
    for (const binding of getAgentInvocationBindings(caller.cloud.bindings)) {
      const where = `cloud.bindings invokesAgent("${binding.agent}")`;
      if (!STARTER_ROLES.includes(caller.role)) {
        throw new Error(
          `${describe(caller)} ${where} invokes an agent from a ${caller.role} target. In v1 agent callers are routed Lambdas, services, tools and other agents.`,
        );
      }
      const destination = requireDestination(caller, `agent:${binding.agent}`, where, true);
      if (destination.kind !== "agent") {
        throw new Error(`${describe(caller)} ${where} names "${destination.reference}", which is declared as a ${destination.kind}.`);
      }
      // An agent with users accepts only a user's token, so its caller has to
      // hold one: an authenticated route, or another agent with users.
      if (destination.agentDefinition?.auth === true && !hasSignedInUser(caller)) {
        throw new Error(
          `${describe(caller)} ${where} calls an agent with auth: true from a caller with no signed-in user. Call it from an auth: true route or agent and pass its session, or remove auth from the agent.`,
        );
      }
    }
    for (const binding of getInvocationBindings(caller.cloud.bindings)) {
      const reference = (
        binding.capability === "runsTask"
          ? `task:${binding.task}`
          : `workflow:${binding.workflow}`
      ) as TargetReference;
      const where = `cloud.bindings ${binding.capability}("${parseTargetReference(reference).id}")`;
      if (binding.capability === "startsWorkflow" && !STARTER_ROLES.includes(caller.role)) {
        throw new Error(
          `${describe(caller)} ${where} starts a workflow from a ${caller.role} target. In v1 runtime starters are routed Lambdas and services; an event or task starting a workflow is deferred, because the early event ownership would otherwise permit cross-stack cycles.`,
        );
      }
      const destination = requireDestination(caller, reference, where, true);
      if (destination.kind !== (binding.capability === "runsTask" ? "task" : "workflow")) {
        throw new Error(
          `${describe(caller)} ${where} names "${reference}", which is declared as a ${destination.kind}.`,
        );
      }
    }

    if (caller.kind !== "workflow" || !caller.workflow) continue;
    for (const reference of caller.workflow.targets) {
      // Named for the step that produced it, so the message points at the line
      // the author wrote rather than at a reference they never spelled.
      const verb =
        reference.startsWith("lambda:")
          ? "invokeLambda"
          : reference.startsWith("task:")
            ? "runTask"
            : reference.startsWith("agent:")
              ? "invokeAgent"
              : "runWorkflow";
      const id = reference.slice(reference.indexOf(":") + 1);
      const where = `${verb}("${id}")`;
      const destination = requireDestination(caller, reference as TargetReference, where);
      if (destination.kind === "lambda" && destination.role !== "event") {
        throw new Error(
          `${describe(caller)} ${where} names a ${destination.role} Lambda. A workflow step invokes a Lambda declared under events; declare it there, or share an application module.`,
        );
      }
      if (
        destination.kind !== "lambda" &&
        destination.kind !== "task" &&
        destination.kind !== "workflow" &&
        destination.kind !== "agent"
      ) {
        throw new Error(
          `${describe(caller)} ${where} names a ${destination.kind}. A workflow step runs a declared event Lambda, container task, workflow or agent.`,
        );
      }
      // The step calls the Runtime with the workflow's role, and an agent with
      // users accepts only a user's token — which a workflow never holds.
      if (destination.kind === "agent" && destination.agentDefinition?.auth === true) {
        throw new Error(
          `${describe(caller)} ${where} calls an agent with auth: true, which accepts only a signed-in user's token, and a workflow has none. Give the workflow an agent without auth, or call this one from an authenticated route.`,
        );
      }
      if (destination.kind === "workflow" && destination.id === caller.id) {
        throw new Error(
          `${describe(caller)} ${where} runs itself. A workflow cannot be its own step; the cycle would have no bound.`,
        );
      }
    }
  }

  // Reported as a path rather than as "a cycle exists": the fix is to break one
  // named edge, so the diagnostic has to say which edges are in the loop.
  const settled = new Set<TargetReference>();
  const visit = (reference: TargetReference, stack: readonly TargetReference[]): void => {
    if (settled.has(reference)) return;
    if (stack.includes(reference)) {
      throw new Error(
        `Invocation edges form a cycle: ${[...stack.slice(stack.indexOf(reference)), reference].join(" -> ")}. Orchestration has to be acyclic.`,
      );
    }
    for (const destination of edges.get(reference) ?? []) {
      visit(destination, [...stack, reference]);
    }
    settled.add(reference);
  };
  for (const reference of targets.keys()) visit(reference, []);
}

/** Whether every invocation of a target carries a verified user it can pass on. */
function hasSignedInUser(target: MutableTarget): boolean {
  if (target.role === "agent") return target.agentDefinition?.auth === true;
  if (target.role === "service") return target.serviceDefinition?.auth === true;
  return (
    (target.role === "http" || target.role === "tool") &&
    (target.definition as { readonly auth?: true }).auth === true
  );
}

/** Roles allowed to call `startWorkflow` at runtime in v1. */
const STARTER_ROLES: readonly TargetRole[] = [
  "tool",
  "agent",
  "http",
  "webSocket",
  "webSocketAuthorizer",
  "service",
];


/**
 * The authored config as one target index plus its route bindings.
 *
 * Every projection below goes through this, and it is recomputed each time
 * rather than memoized: a config is small, and a cache keyed on the object
 * would go stale the moment a test or a stack varied one field in place.
 */
export function normalizeFrameworkConfig(
  config: FrameworkConfig,
): NormalizedFrameworkConfig {
  return normalize(config);
}

export function resolveLambdaTarget(
  config: FrameworkConfig,
  id: string,
): ResolvedLambdaTarget {
  const target = normalize(config).targets.get(`lambda:${id}`);
  if (!target || target.kind !== "lambda") {
    throw new Error(
      `Lambda target "${id}" is not declared under http, webSocket, events, customResources or tools in the framework config.`,
    );
  }
  return resolveLambdaTargetDefinition(
    config,
    target.id,
    target.directory,
    target.definition,
    target.section,
  );
}

/** Every Lambda, resolved against one fresh normalization of this config. */
export function getLambdaTargets(config: FrameworkConfig): readonly ResolvedLambdaTarget[] {
  return [...normalize(config).targets.values()]
    .filter((target) => target.kind === "lambda")
    .map((target) => resolveLambdaTargetDefinition(
      config, target.id, target.directory!, target.definition, target.section,
    ));
}

export function resolveServiceTarget(
  config: FrameworkConfig,
  id: string,
): ResolvedServiceTarget {
  const target = normalize(config).targets.get(`service:${id}`);
  if (!target || target.kind !== "service") {
    throw new Error(
      `Service target "${id}" is not declared under services in the framework config.`,
    );
  }
  const definition = target.serviceDefinition;
  return {
    id: target.id,
    reference: target.reference as ServiceTarget,
    directory: target.directory,
    environment: target.environment,
    secrets: target.secrets,
    ...(definition?.port === undefined ? {} : { port: definition.port }),
    ...(definition?.healthCheckPath === undefined
      ? {}
      : { healthCheckPath: definition.healthCheckPath }),

  };
}

/**
 * One resolved task, with sizing, architecture and build stage folded in.
 *
 * The architecture is concrete here rather than optional, so the local image
 * build and the ECS runtime platform read the same answer instead of each
 * falling back to its own host default.
 */
export function resolveTaskTarget(
  config: FrameworkConfig,
  id: string,
): ResolvedTaskTarget {
  const target = normalize(config).targets.get(`task:${id}`);
  if (!target || target.kind !== "task") {
    throw new Error(
      `Task target "${id}" is not declared under tasks in the framework config.`,
    );
  }
  return {
    id: target.id,
    reference: target.reference as TaskTarget,
    directory: target.directory,
    environment: target.environment,
    secrets: target.secrets,
    cloud:
      target.cloud.task ??
      ({
        cpu: 256,
        memoryMiB: 512,
        subnet: config.defaults.container?.subnet ?? "public",
        architecture: config.defaults.container?.architecture ?? "x86_64",
      } as ResolvedTaskCloudSettings),
    local: resolveTaskLocalSpec(
      target.taskDefinition ?? {},
      target.origins[0] ?? target.reference,
    ),
    deploy: target.deploy,
  };
}

/** Every task the config names, resolved, in declaration order. */
export function getTaskTargets(config: FrameworkConfig): readonly ResolvedTaskTarget[] {
  return getTaskTargetIds(config).map((id) => resolveTaskTarget(config, id));
}

/** One workflow's normalized graph: what both execution lanes read. */
export function resolveWorkflow(
  config: FrameworkConfig,
  id: string,
): NormalizedWorkflow {
  const target = normalize(config).targets.get(`workflow:${id}`);
  if (!target || target.kind !== "workflow") {
    throw new Error(
      `Workflow target "${id}" is not declared under workflows in the framework config.`,
    );
  }
  return target.workflow;
}

/** Every workflow the config names, normalized, in declaration order. */
export function getWorkflows(config: FrameworkConfig): readonly NormalizedWorkflow[] {
  return getWorkflowTargetIds(config).map((id) => resolveWorkflow(config, id));
}

/** Every service the config names, resolved, in declaration order. */
export function getServiceTargets(
  config: FrameworkConfig,
): readonly ResolvedServiceTarget[] {
  return getServiceTargetIds(config).map((id) => resolveServiceTarget(config, id));
}

/** Every target the config names, routed or not, in declaration order. */
export function getFrameworkTargets(
  config: FrameworkConfig,
): readonly NormalizedTarget[] {
  return [...normalizeFrameworkConfig(config).targets.values()];
}

/**
 * The targets a CDK stack builds: those with one of its roles that this
 * deployment holds, in declaration order.
 *
 * Two questions, answered together. `deploy` is where the author wants a
 * target; `mode` is what the deployment is willing to hold. They compose by
 * intersection, so the dev graph is always a subset of the prod graph built
 * from the same config and inputs — turning `PROD_DEPLOYMENT` off removes resources, and
 * never adds or changes one.
 *
 * Selection is from the unique target collection rather than from route
 * entries, so two routes pointing at one Lambda build one Lambda.
 *
 * @see getLocalTargets — the Compose lane, which takes no mode.
 */
export function getCloudTargets(
  config: FrameworkConfig,
  roles: readonly TargetRole[],
  mode: CloudMode,
  graph: CloudGraphOptions = {},
): readonly NormalizedTarget[] {
  const targets = normalize(config).targets;
  return [...targets.values()].filter(target => roles.includes(target.role) && normalizedTargetDeployed(target, mode, graph, targets));
}

/**
 * The targets Docker Compose runs, in declaration order.
 *
 * No mode: the local lane has one shape. A developer's laptop runs whatever the
 * config enables locally whether or not AWS is holding anything, which is why
 * this signature is shorter than {@link getCloudTargets} rather than passing a
 * mode nobody reads.
 */
export function getLocalTargets(
  config: FrameworkConfig,
  roles: readonly TargetRole[],
  inputs?: DeployLane,
): readonly NormalizedTarget[] {
  return getFrameworkTargets(config).filter(
    (target) =>
      roles.includes(target.role) &&
      isDeploySettingEnabled(target.deploy, "local", inputs),
  );
}

/** Every Lambda explicitly named by this config, including route authorizers. */
export function getLambdaTargetIds(config: FrameworkConfig): readonly string[] {
  return getFrameworkTargets(config)
    .filter((target) => target.kind === "lambda")
    .map((target) => target.id);
}

export function getServiceTargetIds(config: FrameworkConfig): readonly string[] {
  return getFrameworkTargets(config)
    .filter((target) => target.kind === "service")
    .map((target) => target.id);
}

export function getTaskTargetIds(config: FrameworkConfig): readonly string[] {
  return getFrameworkTargets(config)
    .filter((target) => target.kind === "task")
    .map((target) => target.id);
}

export function getWorkflowTargetIds(config: FrameworkConfig): readonly string[] {
  return getFrameworkTargets(config)
    .filter((target) => target.kind === "workflow")
    .map((target) => target.id);
}

/**
 * Every target that invokes the given one, with the binding that says so.
 *
 * Used where a grant has to be applied to callers rather than to the callee -
 * an edge is declared on the caller, and the destination never learns about it
 * on its own.
 */
export function getInvocationCallers(
  config: FrameworkConfig,
  reference: TaskTarget | WorkflowTarget,
): readonly NormalizedTarget[] {
  const { kind, id } = parseTargetReference(reference);
  return getFrameworkTargets(config).filter((target) =>
    getInvocationBindings(target.cloud.bindings).some((binding) =>
      kind === "task"
        ? binding.capability === "runsTask" && binding.task === id
        : binding.capability === "startsWorkflow" && binding.workflow === id,
    ),
  );
}

/** The step targets one workflow's graph names, deduped in first-use order. */
export function getWorkflowStepTargets(
  config: FrameworkConfig,
  id: string,
): readonly WorkflowStepTarget[] {
  return resolveWorkflow(config, id).targets;
}

/** Which invocation surface owns a Lambda, or `undefined` if it is undeclared. */
export function getLambdaSection(
  config: FrameworkConfig,
  id: string,
): LambdaSection | undefined {
  return normalize(config).targets.get(`lambda:${id}`)?.section;
}

// ---------------------------------------------------------------------------
// Deploy scope
// ---------------------------------------------------------------------------

/**
 * Roles whose caller is AWS itself.
 *
 * A Cognito trigger, an EventBridge rule or a Step Functions state has nowhere
 * else to send an invocation, so these deploy in every graph. Every other role
 * has a developer for a caller — a browser, a test, a curl — and a developer
 * can call Compose instead.
 *
 * Enabled event functions also deploy in the development AWS graph because
 * their native callers run there. Their own deploy policy still applies.
 */
const AWS_INVOKED_ROLES: ReadonlySet<TargetRole> = new Set<TargetRole>(["event"]);

/** Whether AWS itself is the caller, and therefore must hold the target. */
export function isAwsInvokedRole(role: TargetRole): boolean {
  return AWS_INVOKED_ROLES.has(role);
}

/** Concrete inputs for the selected AWS graph, or an explicit declaration superset. */
export interface CloudGraphOptions {
  /** Resolve workload conditions for this graph. */
  readonly inputs?: DeployLane;
}

/**
 * Where the author wants a target, read from its `deploy` token alone.
 *
 * This is intent, not outcome: a `"cloud-only"` target is enabled for the cloud
 * scope even in a dev deployment that will not build it. Use
 * {@link isTargetDeployed} to ask what a particular CDK graph contains.
 */
export function isTargetEnabled(
  config: FrameworkConfig,
  kind: TargetKind,
  id: string,
  scope: DeployScope,
  inputs?: DeployLane,
): boolean {
  return normalizedTargetEnabled(normalize(config).targets.get(`${kind}:${id}` as TargetReference), scope, inputs);
}

function normalizedTargetEnabled(target: NormalizedTarget | undefined, scope: DeployScope, inputs?: DeployLane): boolean {
  return isDeploySettingEnabled(target?.deploy ?? "both", scope, inputs, target?.origins[0]);
}

function normalizedTargetDeployed(target: NormalizedTarget | undefined, mode: CloudMode, graph: CloudGraphOptions, targets?: ReadonlyMap<TargetReference, NormalizedTarget>): boolean {
  if (!normalizedTargetEnabled(target, "cloud", graph.inputs)) return false;
  if (target?.role === "webSocketAuthorizer" && targets && ![...targets.values()].some(route => route.role === "webSocket" && normalizedTargetDeployed(route, mode, graph))) return false;
  if (mode === "prod") return true;
  const role = target?.role;
  return role !== undefined && DEV_GRAPH_ROLES.has(role);
}

/** A fresh, operation-local view of the canonical execution and deployment rules. */
export function createTargetAvailability(config: FrameworkConfig): {
  enabled(kind: TargetKind, id: string, scope: DeployScope, inputs?: DeployLane): boolean;
  deployed(kind: TargetKind, id: string, mode: CloudMode, graph?: CloudGraphOptions): boolean;
} {
  const targets = normalize(config).targets;
  return {
    enabled: (kind, id, scope, inputs) => normalizedTargetEnabled(targets.get(`${kind}:${id}` as TargetReference), scope, inputs),
    deployed: (kind, id, mode, graph = {}) => normalizedTargetDeployed(targets.get(`${kind}:${id}` as TargetReference), mode, graph, targets),
  };
}

/** Whether the selected graph builds a workload after its deploy setting and condition.
 * Development holds only events; production holds all enabled roles.
 */
export function isTargetDeployed(
  config: FrameworkConfig,
  kind: TargetKind,
  id: string,
  mode: CloudMode,
  graph: CloudGraphOptions = {},
): boolean {
  const targets = normalize(config).targets;
  return normalizedTargetDeployed(targets.get(`${kind}:${id}` as TargetReference), mode, graph, targets);
}

/**
 * Every edge whose caller this deployment builds has a destination it builds too.
 *
 * A dev deployment reduces the cloud graph to what AWS invokes, so an event
 * function naming a task or a workflow is naming something this deployment does
 * not create. Caught here, against the config, rather than surfacing as a
 * missing registry handle three stacks later — the diagnostic can name the
 * declaration and the way out, which a `requireTask` failure cannot.
 *
 * A prod deployment cannot fail this. `deploy` already had to agree across the
 * cloud lane for the config to normalize, so in prod every check below restates
 * something {@link validateFrameworkConfig} has proved.
 */
export function assertCloudEdgesResolvable(
  config: FrameworkConfig,
  mode: CloudMode,
  graph: CloudGraphOptions = {},
): void {
  const normalized = normalize(config);
  const builds = (reference: TargetReference): boolean => {
    const { kind, id } = parseTargetReference(reference);
    return normalizedTargetDeployed(normalized.targets.get(`${kind}:${id}` as TargetReference), mode, graph, normalized.targets);
  };
  for (const caller of normalized.targets.values()) {
    if (!normalizedTargetDeployed(caller, mode, graph, normalized.targets)) continue;

    const edges: (readonly [TargetReference, string])[] = getInvocationBindings(
      caller.cloud.bindings,
    ).map((binding) =>
      binding.capability === "runsTask"
        ? ([`task:${binding.task}`, `runsTask("${binding.task}")`] as const)
        : ([
            `workflow:${binding.workflow}`,
            `startsWorkflow("${binding.workflow}")`,
          ] as const),
    );
    for (const binding of getAgentInvocationBindings(caller.cloud.bindings)) edges.push([`agent:${binding.agent}`, `invokesAgent("${binding.agent}")`]);
    if (caller.kind === "workflow") {
      for (const reference of caller.workflow.targets) {
        edges.push([reference as TargetReference, `states task("${reference}")`]);
      }
    }

    for (const [reference, where] of edges) {
      if (builds(reference)) continue;
      const origin = caller.origins[0] ?? caller.reference;
      throw new Error(
        `${origin} declares ${where}, which a ${mode} deployment does not build: PROD_DEPLOYMENT=false builds only what AWS invokes, and "${reference}" is invoked by you rather than by AWS. Call it from an http target, which runs under Compose alongside it, or deploy with PROD_DEPLOYMENT=true.`,
      );
    }
  }
}

export function isRouteEnabled(
  config: FrameworkConfig,
  route: HttpRouteDefinition,
  scope: DeployScope,
  inputs?: DeployLane,
): boolean {
  const key = route.gateway ?? "http";
  return apiGatewayEnabled(config, key, scope, inputs)
    && !(route.auth && apiGatewayDeclaration(config, key)?.authorization === false)
    && isTargetEnabled(config, route.type, route.target, scope, inputs);
}

/** HTTP routes that exist in the given scope, keyed by their public path. */
export function getHttpRoutes(
  config: FrameworkConfig,
  scope: DeployScope,
  inputs?: DeployLane,
  gateway = "http",
): readonly (readonly [string, HttpRouteDefinition])[] {
  return normalizeFrameworkConfig(config)
    .http.filter((route) => (route.gateway ?? "http") === gateway && isRouteEnabled(config, route, scope, inputs))
    .map((route) => [route.path, route] as const);
}

/** Every HTTP route the config declares, whatever its scope. */
export function getAllHttpRoutes(
  config: FrameworkConfig,
  gateway = "http",
): readonly HttpRouteDefinition[] {
  return normalizeFrameworkConfig(config).http.filter(route => (route.gateway ?? "http") === gateway);
}

// ---------------------------------------------------------------------------
// Runtime route projections
// ---------------------------------------------------------------------------

export function getPublicRoutePath<Path extends string>(
  path: Path,
): StripCatchAll<Path> {
  return (path.endsWith("/*")
    ? path.slice(0, -2) || "/"
    : path) as StripCatchAll<Path>;
}

export function getHttpRoutePaths<const Config extends FrameworkConfig>(
  config: Config,
): HttpRoutePaths<Config> {
  return Object.fromEntries(
    getAllHttpRoutes(config).map((route) => [
      route.path,
      getPublicRoutePath(route.path),
    ]),
  ) as HttpRoutePaths<Config>;
}

export function getAuthenticatedHttpPaths<const Config extends FrameworkConfig>(
  config: Config,
): readonly AuthenticatedHttpPath<Config>[] {
  return getAllHttpRoutes(config)
    .filter((route) => route.auth === true)
    .map((route) =>
      getPublicRoutePath(route.path),
    ) as AuthenticatedHttpPath<Config>[];
}

export function getPublicHttpPaths<const Config extends FrameworkConfig>(
  config: Config,
): readonly PublicHttpPath<Config>[] {
  return getAllHttpRoutes(config)
    .filter((route) => route.auth !== true)
    .map((route) => getPublicRoutePath(route.path)) as PublicHttpPath<Config>[];
}

/**
 * Every method the config can actually serve in a scope, plus OPTIONS for
 * preflight.
 *
 * CORS allowances are derived rather than listed so that adding a route with a
 * new method cannot leave the preflight surface behind — and, just as
 * importantly, so that removing (or disabling) the last route using a method
 * narrows it again. Returned in HTTP_METHODS order so callers produce stable
 * output.
 */
export function getDeclaredHttpMethods(
  config: FrameworkConfig,
  scope: DeployScope,
  inputs?: DeployLane,
  gateway = "http",
): readonly HttpMethod[] {
  const declared = new Set<HttpMethod>(["OPTIONS"]);
  for (const [, route] of getHttpRoutes(config, scope, inputs, gateway)) {
    for (const method of routeMethods(route)) {
      declared.add(method);
    }
  }
  return HTTP_METHODS.filter((method) => declared.has(method));
}

/** Whether a route serves the given method, treating `"*"` as every method. */
export function routeAllowsMethod(
  route: HttpRouteDefinition,
  method: string,
): boolean {
  return (
    route.methods === "*" ||
    route.methods.includes(method.toUpperCase() as HttpMethod)
  );
}

// ---------------------------------------------------------------------------
// Event replay (derived from `localReplay` on Lambda declarations)
// ---------------------------------------------------------------------------

export function getEventReplayManifest<const Config extends FrameworkConfig>(
  config: Config,
  inputs: DeployLane = "unconditioned",
): Readonly<Record<EventReplayId<Config>, LambdaTarget>> {
  const manifest: Record<string, LambdaTarget> = {};
  for (const target of getFrameworkTargets(config)) {
    if (target.role !== "event") continue;
    if (config.events[target.id]?.localReplay && isTargetEnabled(config, "lambda", target.id, "cloud", inputs) && isTargetEnabled(config, "lambda", target.id, "local", inputs)) {
      manifest[target.id] = target.reference as LambdaTarget;
    }
  }
  return manifest as Readonly<Record<EventReplayId<Config>, LambdaTarget>>;
}

export function getEventReplayTarget(
  manifest: EventReplayManifest,
  replayId: string,
): LambdaTarget | undefined {
  return manifest[replayId];
}

/** WebSocket route key -> canonical Lambda target, derived from its API section. */
export function getWebSocketRoutes<const Config extends FrameworkConfig>(
  config: Config,
): Readonly<
  Record<string, LambdaTarget> & Record<WebSocketRouteKey<Config>, LambdaTarget>
> {
  const routes: Record<string, LambdaTarget> = {};
  for (const binding of normalizeFrameworkConfig(config).webSocket) {
    if (binding.gateway === undefined) routes[binding.routeKey] = binding.target;
  }
  return routes as Readonly<
    Record<string, LambdaTarget> & Record<WebSocketRouteKey<Config>, LambdaTarget>
  >;
}

/** The canonical Lambda target that authorizes `$connect`, if one is declared. */
export function getWebSocketAuthorizer(
  config: FrameworkConfig,
): LambdaTarget | undefined {
  if (apiGatewayDeclaration(config, "websocket")?.authorization === false) return undefined;
  for (const binding of normalizeFrameworkConfig(config).webSocket) {
    if (binding.gateway === undefined && binding.authorizer) return binding.authorizer;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Validation
//
// Normalization already rejects everything structurally wrong — that is what
// makes the projections above safe to call. This adds the whole-config and
// advisory checks, and is the call every entry point makes before it builds
// something: generation, CDK synth, and both local dev servers.
// ---------------------------------------------------------------------------

export function validateFrameworkConfig(config: FrameworkConfig): void {
  const defaults = config.defaults.lambda;
  if (!LAMBDA_RUNTIMES.includes(defaults.runtime)) {
    throw new Error(`defaults.lambda.runtime "${defaults.runtime}" is not supported.`);
  }
  if (!LAMBDA_PACKAGING.includes(defaults.packaging)) {
    throw new Error(
      `defaults.lambda.packaging "${defaults.packaging}" is not supported.`,
    );
  }
  if (!LAMBDA_ARCHITECTURES.includes(defaults.architecture)) {
    throw new Error(
      `defaults.lambda.architecture "${defaults.architecture}" is not supported.`,
    );
  }
  rejectObsoleteField(defaults, "vpc", "defaults.lambda", VPC_RETIRED);
  assertLambdaSubnet(defaults.subnet, "defaults.lambda.subnet is");
  for (const section of ["http", "webSocket", "events", "customResources", "tools"] as const) {
    const sectionDefaults = config.defaults[section];
    if (!sectionDefaults) continue;
    rejectObsoleteField(sectionDefaults, "vpc", `defaults.${section}`, VPC_RETIRED);
    assertLambdaSubnet(sectionDefaults.subnet, `defaults.${section}.subnet is`);
  }
  const containerArchitecture = config.defaults.container?.architecture;
  resolveDatabasePool({}, config.defaults.database?.pool);
  if (containerArchitecture !== undefined && !LAMBDA_ARCHITECTURES.includes(containerArchitecture)) {
    throw new Error(
      `defaults.container.architecture "${containerArchitecture}" is not supported.`,
    );
  }
  const containerSubnet = config.defaults.container?.subnet;
  if (containerSubnet !== undefined && !(CONTAINER_SUBNETS as readonly unknown[]).includes(containerSubnet)) {
    throw new Error(
      `defaults.container.subnet ${JSON.stringify(containerSubnet)} is not a container's subnet. ${containerSubnetRule(containerSubnet)}`,
    );
  }

  const normalized = normalizeFrameworkConfig(config);
  for (const target of normalized.targets.values()) {
    if (typeof target.deploy !== "string" && target.deploy.when.resource.optional && target.deploy.when.resource.default === undefined) console.warn(`${target.origins[0]} deploy.when selects an optional input with no default; unset means not deployed.`);
  }
  for (const route of normalized.http) {
    // Dead config is worth surfacing, but toggling has to stay fast, so this
    // never blocks a synth or a local boot.
    if (
      normalized.targets.get(`${route.type}:${route.target}` as TargetReference)?.deploy === "none"
    ) {
      console.warn(
        `HTTP route "${route.path}" targets ${route.type} "${route.target}", which is disabled in both cloud and local. The route is unreachable everywhere.`,
      );
    }
  }
}

/** Value-aware WebSocket routes, shared by API Gateway and the local server. */
export function getWebSocketRoutesIn(config: FrameworkConfig, scope: DeployScope, inputs?: DeployLane, gateway = "websocket"): Readonly<Record<string, LambdaTarget>> {
  if (!apiGatewayEnabled(config, gateway, scope, inputs)) return {};
  const availability = createTargetAvailability(config);
  return Object.fromEntries(normalizeFrameworkConfig(config).webSocket.filter(route => (route.gateway ?? "websocket") === gateway && availability.enabled("lambda", route.target.slice(7), scope, inputs)).map(route => [route.routeKey, route.target]));
}
export function getWebSocketAuthorizerIn(config: FrameworkConfig, scope: DeployScope, inputs?: DeployLane, gateway = "websocket"): LambdaTarget | undefined {
  if (!apiGatewayEnabled(config, gateway, scope, inputs) || apiGatewayDeclaration(config, gateway)?.authorization === false) return undefined;
  const connect = normalizeFrameworkConfig(config).webSocket.find(route => (route.gateway ?? "websocket") === gateway && route.routeKey === "$connect");
  return connect && isTargetEnabled(config, "lambda", connect.target.slice(7), scope, inputs) ? connect.authorizer : undefined;
}
export function listDeployConditions(config: FrameworkConfig): readonly import("./deploy").DeployCondition[] {
  const apiGateways = Object.values(config.apiGateways ?? {}).filter((gateway): gateway is FrameworkApiGateway => gateway !== false);
  return [...new Map([...getFrameworkTargets(config), ...getGateways(config), ...apiGateways].flatMap(({ deploy }) =>
    !deploy || typeof deploy === "string" ? [] : [[deployKey(deploy), deploy.when] as const])).values()];
}
