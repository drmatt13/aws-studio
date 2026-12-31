import assert from "./support/assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { after, afterEach, before, test } from "node:test";
import { createElement as h } from "react";
import { readGraphQLWorkspace } from "../server/graphql-workspace/inventory";
import { setupDom, withUiWaits } from "./support/ui-harness";

const require = createRequire(import.meta.url);
let harness: ReturnType<typeof setupDom>, ui: typeof import("@testing-library/react");
let view: typeof import("../src/views/graphql/GraphQLSchema");
const roots: string[] = [];
before(async () => {
  harness = setupDom(); ui = withUiWaits(require("@testing-library/react"));
  view = await import("../src/views/graphql/GraphQLSchema");
});
afterEach(() => { ui.cleanup(); for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
after(() => harness.cleanup());

const everyKind = `scalar JSON
interface Node { id: ID! }
union Search = Member | Project
enum MemberRole { CASE_MANAGER OWNER }
input ProjectFilter { archived: Boolean }
type Project implements Node { id: ID! name: String! settings: JSON }
type Member implements Node { id: ID! role: MemberRole! }
type Mutation { archive(id: ID!): Project! }
type Query {
  "People who share a workspace with the caller."
  members: [Member!]!
  projects(filter: ProjectFilter): [Project!]!
  search(text: String!): [Search!]!
}`;

/** Render the page from the inventory Studio reads for this saved schema. */
function show(sdl = everyKind): void {
  const root = mkdtempSync(path.join(os.tmpdir(), "studio-graphql-schema-ui-")); roots.push(root);
  const file = path.join(root, "client-app/src/api/generated/schema.graphql");
  mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, sdl);
  const { schema } = readGraphQLWorkspace(root);
  assert.equal(schema.status, "available");
  ui.render(h(view.GraphQLSchema, { schema }));
}
const catalog = () => ui.within(ui.screen.getByRole("region", { name: "GraphQL types" }));
/** Each group's heading text with its rows, in page order. */
const listed = () => catalog().queryAllByRole("group").map(group => [
  ui.within(group).getByRole("heading").textContent,
  ...ui.within(group).getAllByRole("button").map(button => button.textContent),
]);
const search = (value: string) => ui.fireEvent.change(catalog().getByRole("searchbox"), { target: { value } });

test("types are grouped by kind, with the root types first", () => {
  show();
  assert.deepEqual(listed(), [
    ["Root types 2", "Query", "Mutation"],
    ["Objects 2", "Member", "Project"],
    ["Interfaces 1", "Node"],
    ["Unions 1", "Search"],
    ["Inputs 1", "ProjectFilter"],
    ["Enums 1", "MemberRole"],
    ["Scalars 1", "JSON"],
  ]);
});

test("a group is named by its title alone, without its count", () => {
  show();
  assert.ok(ui.within(catalog().getByRole("group", { name: "Enums" })).getByRole("button", { name: "MemberRole" }));
});

test("search keeps only groups with a matching type and counts what is listed", () => {
  show(); search("project");
  // Query matches through its projects field.
  assert.deepEqual(listed(), [["Root types 1", "Query"], ["Objects 1", "Project"], ["Inputs 1", "ProjectFilter"]]);
  assert.ok(catalog().getByRole("heading", { name: /^Types ?3$/ }));
  search("unmatched");
  assert.deepEqual(listed(), []);
  assert.ok(catalog().getByText("No types match “unmatched”."));
});

test("search finds an enum by one of its values", () => {
  show(); search("case_man");
  assert.deepEqual(listed(), [["Enums 1", "MemberRole"]]);
});

test("a field's description is shown with the field", () => {
  show();
  const fields = ui.within(ui.screen.getByRole("region", { name: "Query fields" }));
  const row = fields.getByText("People who share a workspace with the caller.").closest("tr")!;
  assert.ok(ui.within(row).getByText("members"));
});

test("a schema whose query root has another name opens on that root", () => {
  show("schema { query: Root } type Account { id: ID! } type Root { account: Account }");
  assert.deepEqual(listed(), [["Root types 1", "Root"], ["Objects 1", "Account"]]);
  assert.ok(ui.screen.getByRole("region", { name: "Root fields" }));
});
