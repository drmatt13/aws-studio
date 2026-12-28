/**
 * What the studio knows about an application, as the browser receives it.
 *
 * Types only, and free of `aws-studio` imports: the browser bundle never
 * evaluates a config. Every value here was projected by the server from the
 * framework's own normalization, and nothing here is a second declaration of
 * anything — identities are the framework's (`lambda:sign-in`, catalog paths),
 * and source-derived CDK relationships carry their evidence separately. Local
 * services use Compose identities; the declared schema is read from authored PSL.
 *
 * Sanitized by construction: resource references appear as a catalog path and
 * attribute; resolved CDK and environment-file values never do. Public literal
 * environment strings, standalone input values and defaults may appear because
 * they are already written in the repository's source.
 */

import type { DeclaredSchema, LocalDatabase } from "./database";

export type Mode = "dev" | "prod";
export type DeploySetting = "both" | "cloud-only" | "local-only" | "none";
export type TargetKind = "lambda" | "service" | "task" | "workflow" | "agent";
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

/** Declaration metadata, separate from topology and deployed construct identity. */
export interface TagFacts {
  readonly authored: Readonly<Record<string, string>>;
  readonly effective: Readonly<Record<string, string>>;
  /** The lower ownership layer, retained even when every key is overridden. */
  readonly inherited?: { readonly entity: string; readonly values: Readonly<Record<string, string>> };
  readonly provenance: Readonly<Record<string, { readonly entity: string; readonly kind: "declared" | "inherited" }>>;
  /** Capability belongs to the producer; referencing a resource never tags it. */
  readonly aws: { readonly kind: "owned" | "linked" | "external" | "logical"; readonly note: string };
}

/**
 * Who maintains an entity's definition, projected once by the server for every graph entity.
 *
 * `framework`: AWS Studio's platform maintains it. `developer`: the application developer does.
 * `unresolved` is reserved for missing or invalid evidence. Studio matches its framework resource
 * catalog against the opened project, then derives editing limits from the result (see
 * `ownershipConsequence` in shared/framework-management.ts); there is no separate edit lock.
 */
export type Owner = "framework" | "developer" | "unresolved";

export interface OwnershipFacts {
  readonly managedBy: Owner;
  /**
   * `declared`: the entity's own declaration says `managedBy`.
   * `default`: an ordinary project declaration without an explicit owner.
   * `catalog`: Studio recognizes the framework definition.
   * `project`: a project-owned source or namespace.
   * `inherited`: follows `from`, its single structural owner (a stack member, route, VPC fixture or database setting).
   * `entries`: a group with no declaration of its own, whose entries all agree.
   * `conflict`: mode declarations disagree; the framework owner protects the shared source.
   * `undeclared`: nothing declares an owner; `note` says what defines it.
   */
  readonly basis: "catalog" | "project" | "declared" | "default" | "inherited" | "entries" | "conflict" | "undeclared";
  readonly from?: string;
  /** A project declaration can explicitly override this framework catalog default. */
  readonly projectOverride?: true;
  /** The disagreeing evidence, for `conflict`: a mode or an entry, and what it declares. */
  readonly conflicts?: readonly { readonly where: string; readonly managedBy: Owner }[];
  /** Source or catalog evidence for this classification. */
  readonly note?: string;
  /**
   * Framework-maintained integrations this entity takes part in: contracts other code relies on,
   * independent of who owns it. Shown before an ownership change.
   */
  readonly integrations?: readonly string[];
}

/** A place in a repository file. `file` is repository-relative with forward slashes. */
export interface SourceLocation {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly start: number;
  readonly end: number;
}

/** A position an editor can open: all a failure can report, having no parsed source range. */
export type DiagnosticLocation = Pick<SourceLocation, "file" | "line" | "column">;

// ---------------------------------------------------------------------------
// Lanes: where a target runs, as the framework answers it
// ---------------------------------------------------------------------------

/** Why a target has the deploy setting it has. */
export type DeployOrigin =
  /** The entry writes `deploy`. */
  | "declared"
  /** The entry writes nothing; the framework's default is "both". */
  | "default"
  /** A tool: the union of the lanes of the gateways that list it. */
  | "derived"
  /** An event: AWS invokes it, so there is no toggle and every graph holds it. */
  | "aws-invoked";

export interface Lanes {
  readonly deploy: DeploySetting;
  readonly when?: { readonly resource: string; readonly equals: string; readonly dev: "holds" | "fails" | "unset"; readonly prod: "holds" | "fails" | "unset" };
  readonly origin: DeployOrigin;
  /** For a derived tool lane: the gateways it was derived from. */
  readonly derivedFrom?: readonly string[];
  /** Runs under Compose (`isTargetEnabled(..., "local")`). */
  readonly local: boolean;
  /** The author wants it in AWS (`isTargetEnabled(..., "cloud")`). Intent, not outcome. */
  readonly cloud: boolean;
  /** A development deployment builds it (`isTargetDeployed(..., "dev")`). */
  readonly dev: boolean;
  /** A production deployment builds it. */
  readonly prod: boolean;
  /** One line explaining a dev/prod answer that is not just the deploy token. */
  readonly note?: string;
}

// ---------------------------------------------------------------------------
// Network placement (production graph; the local lane mirrors it)
// ---------------------------------------------------------------------------

export type Placement =
  | {
      readonly kind: "outside";
      /** Why it is outside: the Lambda default, an agent's Runtime. */
      readonly reason: string;
    }
  | {
      readonly kind: "vpc";
      readonly networkId: string;
      readonly subnet: "public" | "private" | "isolated";
      readonly reason: string;
      readonly egress: { readonly ipv4: boolean; readonly ipv6: boolean };
      /** A Lambda calls dual-stack AWS endpoints where IPv6 leaves its subnet. */
      readonly dualStack?: boolean;
    }
  | {
      /** A Step Functions state machine: AWS runs it, in no subnet of this network. */
      readonly kind: "managed";
      readonly reason: string;
    };

export interface NetworkModel {
  readonly id: string;
  readonly name?: string;
  readonly constructId: string;
  readonly cidr: string;
  readonly zones: number;
  readonly egressOnlyInternetGateway: boolean;
  readonly natGateway: boolean;
  readonly gatewayEndpoints: readonly string[];
  readonly interfaceEndpoints: readonly string[];
  /** A production deployment builds the VPC only once something is placed in it. */
  readonly builtInProd: boolean;
  /** What a production deployment pays for NAT and interface endpoints a month, approximately. */
  readonly monthlyCost: { readonly natGateway: number; readonly interfaceEndpoints: number };
  readonly subnets: readonly {
    readonly name: "public" | "private" | "isolated";
    readonly egress: { readonly ipv4: boolean; readonly ipv6: boolean };
  }[];
}

// ---------------------------------------------------------------------------
// Targets
// ---------------------------------------------------------------------------

export type Compute =
  | {
      readonly kind: "lambda";
      readonly implementation: "typescript" | "python" | "container";
      readonly packaging: "zip" | "container";
      readonly runtime?: string;
      readonly handler?: string;
      readonly bundling?: { readonly minify: boolean; readonly sourceMap: boolean };
      readonly architecture: string;
      readonly memorySize: number;
      readonly timeoutSeconds: number;
      readonly logRetentionDays: number;
      readonly reservedConcurrentExecutions?: number;
      readonly provisionedConcurrentExecutions?: number;
      readonly subnet: "none" | "private" | "isolated";
      readonly localReplay?: true;
    }
  | {
      readonly kind: "container";
      readonly cpu: number;
      readonly memoryMiB: number;
      readonly subnet: "public" | "private";
      readonly architecture: string;
      readonly desiredCount?: number;
      readonly publicLoadBalancer?: boolean;
      readonly port?: number;
      readonly healthCheckPath?: string;
    }
  | {
      readonly kind: "workflow";
      readonly type: "standard" | "express";
      readonly timeoutSeconds: number;
      readonly steps: number;
    }
  | {
      readonly kind: "agent";
      readonly auth: boolean;
      readonly route?: string;
      readonly gateways: readonly string[];
    };

/** One environment entry as the workload receives it. */
export type EnvironmentValue =
  | { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "reference"; readonly resource: string; readonly display: string };

export interface ModelTarget {
  readonly readinessIssues?: readonly DeploymentReadinessIssue[];
  /** Permission sources without a drawable catalog endpoint (schedules, custom integrations). */
  readonly permissionSources?: readonly { readonly relation: "trigger" | "completesCallback" | "integration"; readonly peer: string; readonly label: string; readonly incoming?: boolean; readonly context?: import("./permissions").PermissionContext }[];
  readonly authorizations?: readonly { readonly connection?: string; readonly authorization: import("./permissions").ConnectionAuthorization }[];
  /** Source artifacts only; never evidence that a process or AWS resource runs. */
  readonly implementation?: { readonly ready: boolean; readonly problems: readonly string[]; readonly sourceFile?: string };
  /** `lambda:sign-in`: the framework's canonical reference, and this model's id. */
  readonly ref: string;
  readonly kind: TargetKind;
  readonly id: string;
  readonly role: TargetRole;
  /** Present on a Custom Resource that runs once on request instead of on lifecycle events. */
  readonly trigger?: "manual";
  readonly section?: string;
  /** What a person calls it: its route for a routed target, otherwise its id. */
  readonly title: string;
  readonly directory?: string;
  /** Logical declaration places, e.g. `http["/graphql"]`, in declaration order. */
  readonly origins: readonly string[];
  readonly constructId: string;
  /** The entry pins `cloud.constructId`; changing it would replace the deployed resource. */
  readonly constructIdPinned: boolean;
  readonly lanes: Lanes;
  readonly compute: Compute;
  readonly placement: Placement;
  readonly auth?: boolean;
  readonly userPool?: boolean;
  readonly environment: readonly { readonly name: string; readonly value: EnvironmentValue; readonly via?: "userPool" | "agentcore" }[];
  readonly secrets: readonly { readonly name: string; readonly resource: string; readonly display: string }[];
  readonly access: readonly { readonly actions: readonly string[]; readonly resources: readonly string[]; readonly effect?: "Allow" | "Deny"; readonly conditions?: import("./permission-rules").PermissionStatementInput["conditions"]; readonly statement?: import("./permission-rules").PermissionStatementInput }[];
  readonly requirements: number;
  /** This workload's effective input requirements, independent of file-supply errors. */
  readonly inputRequirements?: readonly import("./deployment-inputs").InputRequirement[];
  readonly requirementRules?: readonly import("./resources").RequirementRule[];
  /** Source-owned workload rules, excluding requirements inherited from input declarations. */
  readonly authoredRequirementRules?: readonly import("./resources").RequirementRule[];
  readonly outputs: readonly string[];
}

// ---------------------------------------------------------------------------
// Routes: the public names that reach a target
// ---------------------------------------------------------------------------

export interface ModelRoute {
  /** `route:http:/graphql`, `route:service:/example-service/*`, `route:ws:$connect`, `route:agent:/chat/example`. */
  readonly id: string;
  readonly kind: "http" | "service" | "webSocket" | "agent";
  /** API Gateway ID for a route on a project-declared endpoint. */
  readonly gateway?: string;
  readonly path: string;
  /** What the browser calls: under /api for HTTP and services, as declared for agents. */
  readonly browserPath?: string;
  readonly methods?: "*" | readonly string[];
  readonly auth: boolean;
  readonly target: string;
  readonly authorizer?: string;
  readonly origin: string;
}

// ---------------------------------------------------------------------------
// Resource catalog
// ---------------------------------------------------------------------------

export type ResourceKind =
  /** Studio's CDK input-file metadata or client environment mappings. */
  | "envFile"
  /** `stack<T>()`: the stack class is the declaration. */
  | "stack"
  /** A public field of a stack. */
  | "member"
  /** `cdk<T>()`. */
  | "construct"
  /** `input.fromEnv("NAME")` or a standalone `input.value(...)`. */
  | "input"
  /** `input.secret("NAME")`. */
  | "secret"
  /** A plain object grouping inputs, e.g. `langgraph`. */
  | "group";

/** Authored source policy in one graph. Environment-file values are never included. */
export interface InputModePolicy {
  readonly present: boolean;
  readonly required: boolean;
  readonly default?: string;
  /** A non-secret value written directly in the declaration, without an environment-file link. */
  readonly value?: string;
}

export interface PermissionCapability {
  /** Discovery identity; only resource: catalog identities are writable references. */
  readonly resource: string;
  readonly stack?: string;
  readonly canonicalTypes: readonly string[];
  readonly category: "resource" | "secret" | "policy";
  readonly attributes?: readonly string[];
  readonly grants?: readonly { readonly method: string; readonly parameters: readonly { readonly name: string; readonly type: string; readonly optional?: boolean; readonly rest?: boolean }[]; readonly reason?: string }[];
  readonly requireHttps?: boolean;
  readonly location?: SourceLocation;
  readonly reason?: string;
}

export interface ModelResource {
  readonly readinessIssues?: readonly DeploymentReadinessIssue[];
  /** Native stack fields retain their category without becoming editable authored inputs. */
  readonly nativeKind?: "resource" | "secret" | "value";
  /** Catalog paths or `framework-stack:<Class>[.<member>]` for framework export stacks. */
  readonly id: string;
  readonly path: readonly string[];
  readonly kind: ResourceKind;
  readonly parent?: string;
  /**
   * The graph being built does not hold this resource: a catalog entry declared `undefined` (e.g.
   * `PROD_DEPLOYMENT ? … : undefined`), or a resource that belongs to the other environment, such as the other
   * environment's file. This one flag drives every view: its node's presence, its Dev/Prod badge and hover pills,
   * and the strength of its connections. A producer of any new resource scoped to an environment sets it per graph.
   */
  readonly absent: boolean;
  readonly fromEnv?: string;
  /** Effective authored-secret storage identity; no secret value is exposed. */
  readonly bindingPath?: readonly string[];
  /** A standalone non-secret value authored in source; never an environment-file value. */
  readonly authoredValue?: string;
  /** This graph's fallback; `modes` holds both graphs'. */
  readonly default?: string;
  /** Marked required for this graph; `modes` holds both graphs'. */
  readonly required?: boolean;
  /**
   * An input's presence and source policy in each graph: `.only()`, `.required()`,
   * `.default()` or the public value of `input.value(...)`.
   */
  readonly modes?: Readonly<Record<Mode, InputModePolicy>>;
  readonly inputRequirement?: import("./deployment-inputs").InputRequirement;
  /**
   * How this graph resolves the input through its declared source: supplied,
   * fallback, invalid, unresolved, missing or not-applicable. The state only, never the value.
   */
  readonly inputState?: import("aws-studio/config/resources").InputResolution["state"];
  /** Outcomes of declared client comparisons in this mode; never resolved input values. */
  readonly inputComparisons?: Readonly<Record<string, "holds" | "fails" | "unset">>;
  readonly values?: readonly string[];
  readonly note?: string;
  /** For a stack member: the field's declared type, read from the stack class. */
  readonly typeText?: string;
  /** For a stack member: where it came from. A member read by a workload but not found in source is still listed. */
  readonly memberSource?: "class" | "usage" | "both";
  /** For a stack: the class it reads. */
  readonly stackClass?: string;
  /** Repository-relative source of the class, including classes in the installed framework. */
  readonly stackFile?: string;
  /** Source evidence only; this never queries CloudFormation deployment status. */
  readonly stackUsage?: { readonly status: "referenced" | "unreferenced" | "unknown"; readonly sites: readonly SourceLocation[] };
  /** The configured database/owner, or a public root-environment export stack. */
  readonly frameworkManaged?: "database" | "outputs";
  /** Public CfnOutput names and their root .env mappings, never resolved values. */
  readonly stackOutputs?: readonly { readonly name: string; readonly envName: string; readonly symbol: string; readonly source: SourceLocation }[];
  /** Stack shown from CDK source without a resource catalog declaration. */
  readonly frameworkStack?: boolean;
  /** Literal subnet selection read from the stack member's constructor. */
  readonly networkPlacement?: "public" | "private" | "isolated";
  readonly networkId?: string;
  readonly deploymentFile?: import("./deployment-inputs").DeploymentInputFile;
  /** Logical environment editor; values refer to the original per-mode resource IDs. */
  readonly deploymentFiles?: Readonly<Record<Mode, string>>;
  /** Client variable references and transformations, never resolved values. */
  readonly clientEnvironment?: import("./client-environment").ClientEnvironmentFile;
  /**
   * A framework-managed input group or entry: a variable the framework itself reads from the CDK
   * inputs files, by reader. Projected beside the catalog.
   */
  readonly frameworkInput?: import("./deployment-inputs").FrameworkSettingOwner;
  /** Source-edit capabilities of an explicit framework builder. */
  readonly inputChoices?: {
    readonly source: SourceLocation;
    readonly defaults: readonly string[];
    readonly availability?: true;
    readonly fallback?: true;
    readonly sensitive?: true;
    readonly policy?: true;
    readonly legacyRequired?: readonly Mode[];
  };
  /** Assignment metadata for this catalog declaration; never dotenv values. */
  readonly inputSources?: readonly { readonly file: string; readonly entry: import("./deployment-inputs").DeploymentInputEntry }[];
}

// ---------------------------------------------------------------------------
// Relationships
// ---------------------------------------------------------------------------

export type Relation =
  /** An input controls whether a workload is deployed: input -> workload. */
  | "deployWhen"
  /** A public parameter or configured CDK override supplies a production RDS setting. */
  | "databaseSetting"
  /** A stack owns a resource shown independently on the map. */
  | "contains"
  /** A route reaches its target. */
  | "routes"
  /** A WebSocket authorizer guards `$connect`. */
  | "authorizes"
  /** An environment entry reads a catalog value. */
  | "env"
  /** A local deployment input file supplies an authored parameter or secret name. */
  | "supplies"
  /** A client variable maps an input file or a public stack output. */
  | "maps"
  /** A container is handed a secret at startup. */
  | "secret"
  /** A native CDK grant method on a catalog construct. */
  | "grant"
  /** `database: true`: IAM login, network placement and the connection URL. */
  | "database"
  /** An opted-in event captures invocations through the development replay stack. */
  | "localReplay"
  /** A native or declared event source invokes an event Lambda. */
  | "trigger"
  | "runsTask"
  | "startsWorkflow"
  | "invokesAgent"
  /** An agent invokes an explicitly declared AgentCore Gateway. */
  | "usesGateway"
  /** An AgentCore Gateway holds a tool. */
  | "usesTool"
  /** A workflow step invokes a target. */
  | "step"
  /** A workflow step calls a managed service on a catalog construct. */
  | "integration"
  /** A worker completes a workflow callback. */
  | "completesCallback"
  /** Permission to send replies through the selected WebSocket API. */
  | "manageConnections"
  /** A relationship found in linked application CDK source, without executing it. */
  | "cdk";

export interface ModelEdge {
  readonly readinessIssues?: readonly DeploymentReadinessIssue[];
  readonly permissionContext?: import("./permissions").PermissionContext;
  readonly authorization?: import("./permissions").ConnectionAuthorization;
  readonly inputRequirement?: import("./deployment-inputs").InputRequirement;
  /** `relation:from->to#n`, so two relations between one pair stay two edges. */
  readonly id: string;
  readonly relation: Relation;
  readonly from: string;
  readonly to: string;
  /** Framework declarations/derivations, or separately identified CDK/input-file source evidence. */
  readonly provenance: "declared" | "derived" | "source";
  readonly source?: SourceLocation;
  /** Native constructor at the wiring site, resolved from CDK imports rather than a local alias or interface type. */
  readonly sourceConstruct?: string;
  readonly evidence?: readonly ConnectionEvidence[];
  /** An explicit true setting found in the authored syntax; excerpts never establish editability. */
  readonly bindingSetting?: { readonly field: "database" | "userPool"; readonly value: true; readonly source: SourceLocation };
  readonly attachment?: string;
  /** Native trigger wiring Studio can delete exactly, or why it must be edited in source. */
  readonly removal?: NativeRemoval;
  /** A short human label: the env name, the grant method, the operations. */
  readonly label: string;
  readonly detail?: string;
}

/** A syntax span in the stack file: a lambdaTriggers entry, a constructor statement or a rule target. */
export type NativeRemoval =
  | { readonly kind: "property" | "statement" | "element"; readonly start: number; readonly end: number }
  | { readonly refused: string };

/** Source references only; excerpts are sanitized TypeScript, never evaluated values. */
export interface ConnectionEvidence {
  readonly role: "declared" | "derived" | "field" | "assigned" | "linked" | "catalog" | "wired";
  readonly location: SourceLocation;
  readonly excerpt?: string;
}

// ---------------------------------------------------------------------------
// Workflows
// ---------------------------------------------------------------------------

export interface ModelWorkflow {
  readonly ref: string;
  readonly id: string;
  readonly type: "standard" | "express";
  readonly timeoutSeconds: number;
  /** Node id to generated state name: what runner and Step Functions histories say. */
  readonly names: Readonly<Record<string, string>>;
  readonly targets: readonly string[];
  readonly integrations: readonly {
    readonly key: string;
    readonly resource?: string;
    readonly operations: readonly string[];
    readonly awaitsCallback: boolean;
  }[];
  /** The IR, serialized: node kinds, children, and symbolic references as data. */
  readonly root: unknown;
}

// ---------------------------------------------------------------------------
// Diagnostics
// ---------------------------------------------------------------------------

export interface Diagnostic {
  readonly severity: "error" | "warning";
  /** Where the framework raised it: loading, validation, or the cloud-edge check for a mode. */
  readonly stage: "load" | "validate" | "cloud-edges";
  readonly message: string;
  /** The entity the message names, when it names one by its logical origin. */
  readonly entity?: string;
  /** Where the failure was written, when the error reveals it. */
  readonly location?: DiagnosticLocation;
}

// ---------------------------------------------------------------------------
// One mode's model, and the snapshot that holds both
// ---------------------------------------------------------------------------

/** Valid source can declare infrastructure that has not been connected yet. */
export interface DeploymentReadinessIssue {
  readonly code: "stack-not-constructed" | "construction-unknown" | "resource-unavailable" | "invocation-deploy-mismatch" | "resource-not-linked" | "link-unknown" | "database-factory-missing" | "database-factory-unverified";
  readonly severity: "error" | "warning";
  readonly entity: string;
  readonly related?: readonly string[];
  readonly message: string;
  readonly blocksDeployment: boolean;
  readonly source?: SourceLocation;
}

export interface ModeModel {
  readonly readinessIssues?: readonly DeploymentReadinessIssue[];
  /** Canonical entity IDs, including database declarations and VPC islands. No resolved inputs. */
  readonly tagging?: Readonly<Record<string, TagFacts>>;
  /**
   * Canonical entity ID to its owner. The evaluator writes declared entries only;
   * the snapshot completes every graph entity after enrichment (`withOwnership`), unresolved included.
   */
  readonly ownership?: Readonly<Record<string, OwnershipFacts>>;
  /** Framework-projected token previews, including role-specific development placement. */
  readonly deployChoices?: Readonly<Record<TargetRole, Readonly<Record<string, { readonly local: boolean; readonly cloud: boolean; readonly dev: boolean; readonly prod: boolean }>>>>;
  readonly gateways?: readonly import("./gateways").ModelGateway[];
  readonly cognitoAuthorizerResource?: string;
  readonly cognitoAuthorizerReferences?: { readonly userPoolId: readonly string[]; readonly userPoolClientId: readonly string[] };
  readonly triggers?: readonly import("./triggers").TriggerBinding[];
  readonly triggerAdapters?: readonly import("./triggers").TriggerAdapterMetadata[];
  /** The framework's CDK-derived supported names, independent of regional availability. */
  readonly interfaceEndpointServices?: readonly string[];
  /** Each event's declared onFailure destination. */
  readonly failureDestinations?: readonly import("./triggers").FailureDestination[];
  /** Shared framework defaults, separate from workload declarations. */
  readonly defaults?: readonly ModelDefaults[];
  readonly localServices?: readonly LocalDatabase[];
  readonly mode: Mode;
  readonly status: "ok" | "error";
  /**
   * The configuration does not load right now, and this is the last model that
   * did: shown so the view does not vanish mid-edit, never edited against.
   * Its diagnostics are the current ones.
   */
  readonly stale?: true;
  readonly targets: readonly ModelTarget[];
  readonly routes: readonly ModelRoute[];
  readonly resources: readonly ModelResource[];
  readonly edges: readonly ModelEdge[];
  readonly workflows: readonly ModelWorkflow[];
  readonly networks?: readonly NetworkModel[];
  readonly privateHostedZones?: readonly import("./private-dns").PrivateZoneModel[];
  readonly privateDnsEndpoints?: readonly import("./private-dns").PrivateDnsEndpointModel[];
  readonly managedDatabase?: import("./managed-database").ManagedDatabaseModel;
  readonly databaseNetworkId?: string;
  /** Target ref to its editable fields, as resolved in this mode. */
  readonly fields: Readonly<Record<string, readonly FieldFact[]>>;
  readonly diagnostics: readonly Diagnostic[];
  /** How long evaluation took, for the status bar and for honesty about refresh latency. */
  readonly evaluatedInMs: number;
}

// ---------------------------------------------------------------------------
// Source: where each entity was written, and what the studio may change in it
// ---------------------------------------------------------------------------

/**
 * What the studio may do with one property of one declaration.
 *
 * Decided from the source, never from the evaluated value alone: a literal is
 * editable, an absent key may be inserted where its parent is an object
 * literal, and anything an expression produces is shown and left alone.
 */
export type Editability =
  | { readonly kind: "condition"; readonly text: string }
  | { readonly kind: "literal"; readonly text: string }
  | { readonly kind: "absent" }
  | { readonly kind: "computed"; readonly text: string }
  | { readonly kind: "spread"; readonly text: string }
  | { readonly kind: "unsupported"; readonly reason: string };

export interface EntitySource {
  /** `framework.config.ts`-relative logical origin, e.g. `http["/graphql"]`. */
  readonly origin: string;
  /** The key as written. */
  readonly key: SourceLocation;
  /** The declaration's value: its object literal, or the call producing it. */
  readonly value: SourceLocation;
}

export type FieldDomain =
  | { readonly kind: "enum"; readonly values: readonly (string | number | boolean)[] }
  | { readonly kind: "number"; readonly min: number; readonly max: number; readonly unit: string };

/**
 * One editable field of one target, as the framework resolved it.
 *
 * Evaluated facts only. Whether the source lets the studio change it is the
 * source index's answer ({@link SourceIndex.editability}); the inspector needs both.
 */
export interface FieldFact {
  /** Field registry id, e.g. `deploy`, `lambda.subnet`. */
  readonly field: string;
  readonly label: string;
  /** Property path inside the declaration, e.g. `["cloud", "subnet"]`. */
  readonly path: readonly string[];
  readonly domain: FieldDomain;
  /** The value the framework resolved, after defaults. */
  readonly effective: string | number | boolean;
  /** Where the effective value came from, in words. */
  readonly provenance: string;
  /** The value the evaluated declaration holds at `path`, before defaults; undefined when absent. */
  readonly authored?: string | number | boolean | null;
  /** What removing the property would resolve to, when removal is offered. */
  readonly inherited?: { readonly value: string | number | boolean; readonly from: string };
  /** Why the field is shown but cannot be changed by the studio. */
  readonly blocked?: string;
  /** Current workloads inheriting or overriding a shared default. */
  readonly usage?: { readonly inherited: number; readonly overridden: number };
}

export interface ModelDefaults {
  readonly ref: string;
  readonly title: string;
  readonly group: string;
  readonly origin: "defaults";
  readonly targets: readonly string[];
}

export interface SourceIndex {
  readonly triggerCapabilities?: readonly import("./triggers").TriggerCapability[];
  readonly permissionCapabilities?: readonly PermissionCapability[];
  readonly policyRules?: readonly import("./permission-rules").PolicyRule[];
  readonly capabilityFiles?: Readonly<Record<string, string>>;
  /** Studio-only scan output; never consumed by framework configuration or CDK. */
  readonly cdkLinks: CdkLinkIndex;
  /** Entity id (target ref, route id, resource id) to where it was written. */
  readonly entities: Readonly<Record<string, EntitySource>>;
  /** Target ref, then field id, to what the source allows for that field. */
  readonly editability: Readonly<Record<string, Readonly<Record<string, Editability>>>>;
  /** Catalog path (`cognito`) to where `linkResources`/`linkResource` binds it in application CDK. */
  readonly links: Readonly<Record<string, readonly SourceLocation[]>>;
  /** Static composition evidence. The actual factory call and writer binding are verified by synthesis. */
  readonly applicationDatabaseFactory?: {
    readonly status: "referenced" | "missing" | "unknown";
    readonly source?: SourceLocation;
  };
  /** Direct source-link evidence and the expressions that prevent proving a missing link. */
  readonly linkAnalysis?: {
    readonly complete: boolean;
    /** Paths linked as complete public stack groups by `linkResources`. */
    readonly groups: readonly string[];
    readonly unknown: readonly { readonly path?: string; readonly source?: SourceLocation; readonly reason: string }[];
  };
  /** Resource id to what its declaration says beyond its value. */
  readonly catalog: Readonly<
    Record<string, { readonly condition?: string; readonly stackClass?: string; readonly stackLocation?: SourceLocation; /** An uncataloged stack's entry in framework.config.ts stacks. */ readonly tagLocation?: SourceLocation }>
  >;
  /** Problems the index met, reported rather than thrown. */
  readonly problems: readonly string[];
}

export interface CdkLinkIndex {
  readonly version: 2;
  /** Only source hashes and relationships, never construct values or source text. */
  readonly files: Readonly<Record<string, string>>;
  readonly edges: readonly ModelEdge[];
  readonly notes: readonly string[];
  readonly manualWiring: readonly { readonly resource: string; readonly source: SourceLocation; readonly reason: string }[];
}

export interface Snapshot {
  readonly displayNames?: { readonly values: Readonly<Record<string, string>>; readonly problem?: string };
  readonly namingCapabilities?: Readonly<Record<string, import("./naming").NamingCapability>>;
  readonly descriptions: { readonly values: Readonly<Record<string, string>>; readonly problem?: string };
  /** The opening paragraph of the project's README, as plain text: its own account of what it is. Documentation only. */
  readonly projectSummary?: { readonly text: string; readonly file: string };
  readonly schema: DeclaredSchema;
  readonly databaseProblems: readonly string[];
  /** Changes whenever any watched file or input changes. */
  readonly revision: string;
  readonly generatedAt: string;
  readonly repositoryRoot: string;
  /**
   * framework:app in cdk-app/cdk.json, which names every deployment, and framework:appId,
   * which identifies them under any name; the navbar shows and renames the app.
   */
  readonly application?: { readonly name?: string; readonly appId?: string; readonly problem?: string; readonly legacy?: boolean; readonly needsId?: boolean };
  readonly models: { readonly dev: ModeModel; readonly prod: ModeModel };
  readonly source: SourceIndex;
  /** sha256 of each studio-editable file, which a plan is checked against before a write. */
  readonly files: Readonly<Record<string, string>>;
}
