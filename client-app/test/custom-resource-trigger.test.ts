import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { SnapshotBuilder } from "../server/snapshot";
import { EditService } from "../server/edits/transaction";
import { readDraftEdits } from "../server/server";
import assert from "./support/assert";
import { installFixtureRelease } from "./support/project-cli";
import { studioProjectScratch } from "./support/source-fixture";

const hook = "lambda:hook", done = "lambda:done";
const runOnce = { kind: "field", intent: { target: hook, field: "trigger", value: "manual" } } as const;
const devOnly = { kind: "deploy", target: hook, value: "local-only" } as const;

function project() {
  const root = studioProjectScratch("run-once-");
  for (const id of ["hook", "done"]) {
    mkdirSync(path.join(root, "compute/custom-resources", id), { recursive: true });
    writeFileSync(path.join(root, "compute/custom-resources", id, "index.ts"), "export const lambdaHandler = async () => {};\n");
  }
  mkdirSync(path.join(root, "cdk-app"));
  writeFileSync(path.join(root, "framework.config.ts"), `import { defineFrameworkConfig } from "aws-studio/config";
export default defineFrameworkConfig({
  defaults: { lambda: { runtime: "nodejs24", packaging: "zip", architecture: "arm64", memorySize: 128, timeoutSeconds: 10, bundling: {} } },
  http: [], webSocket: [], services: [], events: [],
  customResources: [{ hook: { timeoutSeconds: 20 }, done: { trigger: "manual", deploy: "local-only" } }],
});
`);
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: "run-once-fixture", private: true, workspaces: [] }));
  installFixtureRelease(root);
  return root;
}

test("Run once is reviewed with Dev only, and refused while a deployment could still call it", async () => {
  const root = project(), builder = new SnapshotBuilder(root), edits = new EditService(root, builder);
  try {
    const { snapshot } = await builder.refresh();
    const { dev } = snapshot.models;
    assert.equal(dev.status, "ok", JSON.stringify(dev.diagnostics));
    const trigger = (ref: string) => dev.fields[ref]?.find(fact => fact.field === "trigger")?.effective;
    assert.deepEqual([trigger(hook), trigger(done)], ["lifecycle", "manual"]);
    assert.deepEqual([hook, done].map(ref => dev.targets.find(target => target.ref === ref)?.trigger), [undefined, "manual"]);

    const plan = (batch: Parameters<typeof edits.planBatch>[0]) => edits.planBatch(readDraftEdits(batch), snapshot.revision);
    const refused = await plan([runOnce]);
    assert.equal(refused.ok, false);
    assert.match(JSON.stringify(refused.preflight), /Development only for now/);
    const hooked = await plan([runOnce, devOnly, { kind: "field", intent: { target: hook, field: "productionHooks.preDelete", value: true } }]);
    assert.equal(hooked.ok, false);
    assert.match(JSON.stringify(hooked.preflight), /Turn off its productionHooks/);

    const added = await plan([runOnce, devOnly]);
    assert.ok(added.ok, JSON.stringify(added.preflight));
    assert.match(added.changes[0]!.diff.unified, /trigger: "manual"/);
    assert.match(added.changes[0]!.diff.unified, /deploy: "local-only"/);
    const removed = await plan([{ kind: "field", intent: { target: done, field: "trigger", inherit: true } }]);
    assert.ok(removed.ok, JSON.stringify(removed.preflight));
    assert.match(removed.changes[0]!.diff.unified, /^-.*trigger: "manual"/m);
    assert.doesNotMatch(removed.changes[0]!.diff.unified, /^\+.*trigger/m);

    // An older framework would ignore the setting and keep sending lifecycle events.
    const manifest = path.join(root, "node_modules/aws-studio/package.json");
    const installed = JSON.parse(readFileSync(manifest, "utf8"));
    installed.studioCompatibility.capabilities = installed.studioCompatibility.capabilities.filter((item: string) => item !== "custom-resource-run-once");
    writeFileSync(manifest, JSON.stringify(installed));
    await assert.rejects(plan([runOnce, devOnly]), /Upgrade this project's framework/);
  } finally { await builder.dispose(); rmSync(root, { recursive: true, force: true }); }
});
