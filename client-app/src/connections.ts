import { CDK_ENVIRONMENT_ID, FRAMEWORK_INPUT_GROUPS } from "../shared/deployment-inputs";
import type { Mode, ModeModel, ModelEdge, Snapshot } from "../shared/model";
import { availabilityBadge, connectionDisabledEndpoints, type Availability, type DeploymentBadgeKind } from "./deployment";
import { withinGroup } from "./input-groups";
import { CATEGORY_LABEL, edgeCategory, indexModel, type EdgeCategory, type ModelIndex } from "./lookup";

export function edgeAvailability(edge: ModelEdge, models: Snapshot["models"], indexes?: Readonly<Record<Mode, ModelIndex>>): Availability {
  const enabled = (mode: Mode) => {
    const version = models[mode].edges.find((candidate) => candidate.id === edge.id);
    return !!version && connectionDisabledEndpoints(indexes?.[mode] ?? indexModel(models[mode]), mode, version).length === 0;
  };
  return { dev: enabled("dev"), prod: enabled("prod") };
}

/** Group by meaning, never by a display title or the incidental underlying CDK relation. */
export function connectionType(edge: Pick<ModelEdge, "relation" | "permissionContext">): string {
  const kind = edge.permissionContext?.kind;
  return kind === "subscription" ? kind : kind === "trigger-dlq" || kind === "failure" ? "failure-delivery" : edge.relation;
}

export interface ConnectionMember {
  readonly edge: ModelEdge;
  /** Physical relationships retained when the two modes use different backing entities. */
  readonly sourceIds?: readonly string[];
  /** Retain each graph's evidence and requirement status, including differences under the same id. */
  readonly models: Readonly<Partial<Record<Mode, ModelEdge>>>;
  readonly availability: Availability;
}

export interface ConnectionGroup {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  /** Representative for styling; original relationships remain in members. */
  readonly edge: ModelEdge;
  readonly members: readonly ConnectionMember[];
  /** Every relationship category in the union topology, independent of the styling representative. */
  readonly categories: readonly EdgeCategory[];
  readonly availability: Availability;
  readonly badge?: DeploymentBadgeKind;
  readonly otherLens?: Mode;
  readonly enabledInLens?: boolean;
  readonly mode?: Mode;
}

export const connectionHasSource = (connection: Pick<ConnectionGroup, "members">, id: string): boolean =>
  connection.members.some(member => member.edge.id === id || member.sourceIds?.includes(id));

/** The database parameters group presents the routes while each member retains its declaration. */
export const connectionOrigin = (edge: Pick<ModelEdge, "from" | "relation">, hasEntity: (id: string) => boolean): string =>
  edge.relation === "databaseSetting" && hasEntity(FRAMEWORK_INPUT_GROUPS.database.id) ? FRAMEWORK_INPUT_GROUPS.database.id : edge.from;

/** Bundle only the same relationship type between visible nodes, across both graphs. */
export function aggregateConnections(model: ModeModel, layoutModels: readonly ModeModel[] = [model]): readonly ConnectionGroup[] {
  const models = [model, ...layoutModels.filter((other) => other.mode !== model.mode)];
  const indexes = new Map(models.map((item) => [item.mode, indexModel(item)]));
  const representatives = Object.assign({}, ...[...indexes.values()].map(index => index.representatives)) as Record<string, string>;
  const ownRepresentatives = indexes.get(model.mode)!.representatives;
  // A database declared in one mode does not replace a standalone backend in the other.
  for (const [id, representative] of Object.entries(representatives)) {
    const ownRepresentative = ownRepresentatives[id];
    if (!representative.startsWith("database:") && !ownRepresentative?.startsWith("database:")) continue;
    if (ownRepresentative) representatives[id] = ownRepresentative;
    else delete representatives[id];
  }
  const productionDatabase = indexes.get("prod")?.managedDatabase;
  const members = new Map<string, Partial<Record<Mode, ModelEdge>>>();
  for (const item of models) {
    const index = indexes.get(item.mode)!;
    const localDatabase = item.mode === "dev" && index.managedDatabase?.id === productionDatabase?.id
      ? index.managedDatabase?.local : undefined;
    const edgeIds = localDatabase && new Set(item.edges.map(edge => edge.id));
    for (const edge of item.edges) {
      const file = index.resources.get(edge.from)?.deploymentFile;
      const combined = edge.relation === "supplies" && !!file && representatives[edge.from] === CDK_ENVIRONMENT_ID;
      // Both raw graphs retain both files as source evidence. A logical member takes each
      // physical file only from its own graph, keeping requirements and availability independent.
      if (combined && item.mode !== file.mode && indexes.has(file.mode)) continue;
      // The local projection appends :local to its cloud binding. Join its production version
      // unless development already has both paths, in which case each path is separate evidence.
      const localBinding = edge.relation === "database" && edge.to === localDatabase?.id && edge.id.endsWith(":local")
        ? edge.id.slice(0, -":local".length) : undefined;
      const key = combined ? JSON.stringify([CDK_ENVIRONMENT_ID, edge.to, edge.label])
        : localBinding && !edgeIds?.has(localBinding) ? localBinding : edge.id;
      const versions = members.get(key) ?? {};
      versions[combined ? file.mode : item.mode] = edge;
      members.set(key, versions);
    }
  }
  const groups = new Map<string, { from: string; to: string; type: string; members: ConnectionMember[] }>();
  for (const versions of members.values()) {
    const edge = versions[model.mode] ?? versions.dev ?? versions.prod!;
    const origin = connectionOrigin(edge, id => indexes.get(model.mode)!.resources.has(id));
    const from = representatives[origin] ?? origin;
    const to = representatives[edge.to] ?? edge.to;
    if (from === to) continue;
    const type = connectionType(edge);
    const key = JSON.stringify([from, to, type]);
    const group = groups.get(key) ?? { from, to, type, members: [] };
    const enabled = (mode: Mode) => {
      const version = versions[mode], index = indexes.get(mode);
      return !!version && !!index && connectionDisabledEndpoints(index, mode, version).length === 0;
    };
    const differentIds = versions.dev && versions.prod && versions.dev.id !== versions.prod.id;
    group.members.push({ edge, models: versions,
      ...(from === CDK_ENVIRONMENT_ID || differentIds ? { sourceIds: [...new Set(Object.values(versions).map(version => version.id))].sort() } : {}),
      availability: { dev: enabled("dev"), prod: enabled("prod") } });
    groups.set(key, group);
  }
  return [...groups.values()].map(({ from, to, type, members }): ConnectionGroup => {
    const order = (member: ConnectionMember) => from === CDK_ENVIRONMENT_ID ? JSON.stringify([member.edge.to, member.edge.label]) : member.edge.id;
    members.sort((a, b) => order(a).localeCompare(order(b)));
    // Keep missing-input and permission evidence first; scene styling considers every member separately.
    const priority = (member: ConnectionMember) => (member.models[model.mode] ? 0 : 10) +
      (member.edge.inputRequirement?.status === "missing" ? 0 : member.edge.relation === "grant" || member.edge.relation === "secret" ? 1 : 2);
    const edge = [...members].sort((a, b) => priority(a) - priority(b))[0]!.edge;
    const availability = { dev: members.some((item) => item.availability.dev), prod: members.some((item) => item.availability.prod) };
    const otherLens = members.some((item) => item.models[model.mode]) ? undefined : models.find((item) => item.mode !== model.mode)?.mode;
    const presentCategories = new Set(members.flatMap((member) => Object.values(member.models).map(edgeCategory)));
    const categories = (Object.keys(CATEGORY_LABEL) as EdgeCategory[]).filter((category) => presentCategories.has(category));
    return { id: members.length === 1 && !members[0]!.sourceIds ? edge.id : `connection:${encodeURIComponent(from)}:${encodeURIComponent(to)}:${type}`,
      from, to, edge, members, categories, availability, mode: model.mode, enabledInLens: availability[model.mode], badge: availabilityBadge(availability), ...(otherLens ? { otherLens } : {}) };
  }).sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * How the map marks a wire with a problem. "error" (red) runs to whatever fails without the value;
 * "unset" (gray) is the CDK environment's own wire, the way back to where the value can be set.
 */
export type ConnectionMark = "error" | "unset";

/** The mark for a connection's members in its environment; a real failure outranks an unset supply. */
export const connectionMark = (connection: Pick<ConnectionGroup, "members" | "mode">): ConnectionMark | undefined => {
  const own = connection.mode && connection.members.some(member => member.models[connection.mode!]);
  const marks = connection.members.map(member => {
    // Other-environment database failures are visible when inspecting the
    // relationship, but are not an error in the current map environment.
    const database = member.edge.relation === "database" || member.edge.relation === "databaseSetting";
    const edge = connection.mode && (own || database) ? member.models[connection.mode] : member.edge;
    if (edge?.readinessIssues?.some(issue => issue.severity === "error")) return "error";
    return edge?.inputRequirement?.status !== "missing" ? undefined : edge.relation === "supplies" ? "unset" : "error";
  });
  return marks.includes("error") ? "error" : marks.find(Boolean);
};

export const missingConnectionInput = (connection: Pick<ConnectionGroup, "members" | "mode">): boolean => !!connectionMark(connection);

/**
 * Whether a CDK environment wire carries nothing and nothing is wrong: its file sets none of these
 * inputs, and defaults or their being optional cover them. The map draws it gray and still. `entry`
 * is the selected input, which answers for itself; its group moves while the file sets any entry.
 */
export function suppliesNothing(connection: Pick<ConnectionGroup, "members" | "mode">, entry?: string): boolean {
  if (missingConnectionInput(connection)) return false;
  const own = connection.mode && connection.members.some(member => member.models[connection.mode!]);
  const edges = connection.members.flatMap(member => (own ? member.models[connection.mode!] : member.edge) ?? []);
  const selected = entry ? edges.filter(edge => withinGroup(entry, edge.to)) : [];
  return (selected.length ? selected : edges).every(edge => edge.relation === "supplies" &&
    (edge.inputRequirement?.status === "default" || edge.inputRequirement?.status === "optional"));
}

export function connectionLabel(connection: ConnectionGroup): string {
  return [connection.members.length > 1 ? String(connection.members.length) : undefined,
    connection.badge === "dev" ? "Dev" : connection.badge === "prod" ? "Prod" : connection.badge === "off" ? "Off" : undefined].filter(Boolean).join(" · ");
}

