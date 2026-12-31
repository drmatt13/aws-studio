import { DECLARED_REQUIRED, isUndeclaredEnvironmentInput, type InputRequirement } from "../shared/deployment-inputs";
import type { DeploymentReadinessIssue, Diagnostic, Mode, ModelResource, ModelTarget } from "../shared/model";
import type { IconKey } from "./icons";
import { entryCount, groupEntries } from "./input-groups";

/**
 * Something wrong with an entity that its owner can fix. An error stops synthesis or a run; a
 * warning leaves something out of it. Every surface reads these producers, so the map badge and
 * caption, the hover card, the Resources row and the inspector notice say the same thing.
 */
export type IssueSeverity = "error" | "warning";

export interface EntityIssue {
  readonly severity: IssueSeverity;
  /** A few words: the notice heading, the badge's meaning and the Resources marker's name. */
  readonly title: string;
  /** What is wrong, one sentence or message each, in the issue's colour. Names and presence only, never a value. */
  readonly details: readonly string[];
  /** What to do about it. It closes the message: yellow on a hover card, the notice's own colour in the inspector. */
  readonly remedy?: string;
  /** Painted at the map icon's right corner; a connection marks its wire instead. */
  readonly badge: IconKey;
  /** An undeclared variable is one issue even when both input files write it. */
  readonly variable?: string;
}

const ENVIRONMENT: Readonly<Record<Mode, string>> = { dev: "Development", prod: "Production" };

/** Errors first, so the first issue is the one the map paints. */
const ordered = (issues: readonly EntityIssue[]): readonly EntityIssue[] =>
  [...issues].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1));

/**
 * `resources` is the viewed graph's catalog: a group's issue reads its entries there. Requirements
 * are per graph, so the other environment's missing values recede with it.
 */
export function resourceIssues(resource: ModelResource, resources?: Iterable<ModelResource>): readonly EntityIssue[] {
  if (resource.deploymentFiles && resources) {
    const files = new Set(Object.values(resource.deploymentFiles));
    const members = [...resources].filter((item) => files.has(item.id));
    return ordered([...undeclaredEnvironmentIssues(members), ...members.filter((item) => !item.absent)
      .flatMap((item) => resourceIssues(item).filter((issue) => !issue.variable))]);
  }
  const issues: EntityIssue[] = [];
  const file = resource.deploymentFile;
  // CDK environment shows both files' issues together, so each names its own file.
  const name = file && `.env.${file.mode}`;
  issues.push(...undeclaredEnvironmentIssues([resource]));
  if (file?.setupProblem) {
    issues.push({ severity: "error", title: `${name} could not be created`, badge: "error", details: [file.setupProblem] });
  } else if (file?.problem) {
    issues.push({ severity: "error", title: `${name} could not be read`, badge: "error", details: [file.problem] });
  } else if (file && !file.exists) {
    issues.push({ severity: "error", title: `${name} is missing`, badge: "error",
      details: [`${ENVIRONMENT[file.mode]} synthesis reads ${file.path}.`],
      remedy: `Create it from ${file.template} in CDK environment.` });
  }
  if (resource.stackUsage?.status === "unreferenced") issues.push(notCreatedIssue(resource));
  issues.push(...deploymentReadinessIssues(resource.readinessIssues));
  const unset = missingValueIssue(resource, resources);
  if (unset) issues.push(unset);
  return ordered(issues);
}

/** Where the application's own stacks are constructed; bin/app.ts loads it. */
export const CDK_APP_FILE = "cdk-app/lib/application.ts";

/**
 * A stack whose class no `new` reaches from the CDK app (application.ts and the files it imports).
 * A catalog stack's fix is the line Studio's own stack creation writes into application.ts.
 */
function notCreatedIssue(resource: ModelResource): EntityIssue {
  const className = resource.stackClass ?? resource.path[resource.path.length - 1]!;
  const declared = resource.frameworkStack ? `${className} exports environment values` : `stacks.${resource.path.join(".")} declares ${className}`;
  return { severity: "warning", title: "Not created in application.ts", badge: "unattached", details: [
    `${declared}, but ${CDK_APP_FILE} never creates it, so it is not synthesized or deployed.`,
  ], remedy: resource.frameworkStack
      ? "Construct it from that file or one it imports."
      : `In that file, add new ${className}(app, stackId("${className}"), { env: stackEnv }) under "Your application stacks go here".`,
  };
}

/** Both CDK files must be covered by the input model, regardless of the selected source mode. */
function undeclaredEnvironmentIssues(resources: readonly ModelResource[]): readonly EntityIssue[] {
  const variables = new Map<string, Set<string>>();
  for (const { deploymentFile: file } of resources) {
    if (!file?.exists || file.problem) continue;
    for (const entry of file.entries.filter(isUndeclaredEnvironmentInput))
      variables.set(entry.name, (variables.get(entry.name) ?? new Set()).add(`.env.${file.mode}`));
  }
  return [...variables].sort(([a], [b]) => a.localeCompare(b)).map(([variable, files]) => ({
    severity: "error", title: `${variable} is undeclared`, badge: "error", variable,
    details: [`Used in ${[...files].sort().join(" and ")}.`],
    remedy: "Create an input parameter or secret, or remove this variable in CDK environment.",
  }));
}

const valueMissing = (entry: ModelResource): boolean => !entry.absent && entry.inputRequirement?.status === "missing";

/** A parameter can define a default; a secret, or an input the framework reads without one, cannot. */
const takesDefault = (input: ModelResource | undefined): boolean =>
  input?.kind !== "secret" && !input?.inputChoices?.sensitive && (!input?.frameworkInput || !!input.inputChoices?.fallback);

const isSecret = (input: ModelResource | undefined): boolean => input?.kind === "secret";

/** The other end of the wire from the CDK environment file: "input parameter", "secret" or both. */
export function supplyDestination(inputs: readonly (ModelResource | undefined)[]): string {
  return !inputs.some(isSecret) ? "input parameter" : inputs.every(isSecret) ? "secret" : "input parameter or secret";
}

/**
 * Where a missing value can be set, in the same words wherever it is reported. Both places edit the
 * same file. `own` is the input's own card or inspector, which says "this" instead of its name.
 */
export function supplyRemedy(inputs: readonly (ModelResource | undefined)[], files: readonly string[], own = false): string {
  const one = inputs.length === 1, only = inputs[0], kind = supplyDestination(inputs);
  const name = only && (only.frameworkInput ? only.fromEnv : only.path.join("."));
  const place = !one ? `each ${kind}` : own ? `this ${kind}` : `the ${name ? `${name} ` : ""}${kind}`;
  const fallback = !inputs.some(takesDefault) ? "" : ` A default on ${inputs.every(takesDefault) ? "the parameter" : "an input parameter"} also works.`;
  return `Set ${one ? "it" : "them"} in the CDK environment file (${files.join(" and ")}) or on ${place}.${fallback}`;
}

/**
 * A required input or secret that no value or default supplies, or a group holding any. Hover cards
 * show these, so they name variables and files only, never values or private reasons.
 */
function missingValueIssue(resource: ModelResource, resources?: Iterable<ModelResource>): EntityIssue | undefined {
  if (resource.kind === "input" || resource.kind === "secret") {
    if (!valueMissing(resource)) return undefined;
    const { name, file, mode } = resource.inputRequirement!;
    return { severity: "error", title: "Required value missing", badge: "error",
      details: [`${name} has no value for ${ENVIRONMENT[mode]}.`], remedy: supplyRemedy([resource], [file], true) };
  }
  if (resource.kind !== "group" || !resources) return undefined;
  const unmet = groupEntries(resource, resources).filter(valueMissing);
  if (!unmet.length) return undefined;
  const one = unmet.length === 1;
  const files = [...new Set(unmet.map(entry => entry.inputRequirement!.file))];
  return { severity: "error", title: one ? "Required value missing" : "Required values missing", badge: "error",
    details: [`${entryCount(unmet)} ${one ? "has" : "have"} no value for ${ENVIRONMENT[unmet[0]!.inputRequirement!.mode]}.`], remedy: supplyRemedy(unmet, files) };
}

/** Why this workload needs a value: not the declaration's own policy, and not a sentence a longer one opens with. */
export const workloadReasons = (reasons: readonly string[]): readonly string[] =>
  reasons.filter(reason => reason !== DECLARED_REQUIRED && !reasons.some(other => other !== reason && other.startsWith(reason)));

/** Missing source artifacts, and the framework's own validation messages that name this workload. */
export function targetIssues(target: ModelTarget, diagnostics: readonly Diagnostic[] = []): readonly EntityIssue[] {
  const issues: EntityIssue[] = [...deploymentReadinessIssues(target.readinessIssues)];
  const missing = (target.inputRequirements ?? []).filter(requirement => requirement.status === "missing");
  if (missing.length) issues.push({ severity: "error", title: "Required inputs missing", badge: "error",
    details: missing.map(requirement => [`${requirement.name} has no value for ${ENVIRONMENT[requirement.mode]}.`, ...workloadReasons(requirement.reasons)].join(" ")),
    remedy: `Set ${missing.length === 1 ? "it" : "them"} in the CDK environment file (${[...new Set(missing.map(requirement => requirement.file))].join(" and ")}) or under Input parameters and secrets.` });
  const problems = target.implementation?.ready === false ? target.implementation.problems : [];
  if (target.implementation?.ready === false) {
    issues.push({ severity: "error", title: "Implementation needs attention", badge: "error",
      details: problems.length ? problems : ["Required source artifacts are missing."] });
  }
  for (const severity of ["error", "warning"] as const) {
    const messages = [...new Set(diagnostics
      .filter(diagnostic => diagnostic.entity === target.ref && diagnostic.severity === severity && !problems.includes(diagnostic.message))
      .map(diagnostic => diagnostic.message))];
    if (messages.length) issues.push({ severity, title: severity === "error" ? "Configuration error" : "Configuration warning",
      badge: severity === "error" ? "error" : "warning", details: messages });
  }
  return ordered(issues);
}

export function deploymentReadinessIssues(issues: readonly DeploymentReadinessIssue[] = []): readonly EntityIssue[] {
  return (["error", "warning"] as const).flatMap(severity => {
    const matching = issues.filter(issue => issue.severity === severity);
    if (!matching.length) return [];
    const title = matching.every(issue => issue.code === "database-factory-missing" || issue.code === "database-factory-unverified")
      ? severity === "error" ? "Production database factory is missing" : "Production database factory not verified"
      : severity === "warning" ? "Construction not verified"
      : matching.every(issue => issue.code === "invocation-deploy-mismatch") ? "Deploy settings don’t match"
      : "Declared access is not ready to deploy";
    return [{ severity, title, badge: severity, details: [...new Set(matching.map(issue => issue.message))] }];
  });
}

/**
 * A required input that no value or default supplies, as its connections report it. `input` is the
 * resource the requirement names. Reasons are inspector copy; previews never show them.
 */
export function requirementIssue(requirement: InputRequirement | undefined, input?: ModelResource): EntityIssue | undefined {
  if (!requirement?.required || requirement.status !== "missing") return undefined;
  return { severity: "error", title: "Required value missing", badge: "error",
    details: [`${requirement.name} has no value for ${ENVIRONMENT[requirement.mode]}.`, ...requirement.reasons], remedy: supplyRemedy([input], [requirement.file]) };
}
