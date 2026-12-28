import assert from "./support/assert";
import { mkdtempSync, rmSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { startWorkflowFixture } from "../../packages/aws-studio/test/support/workflow-fixture";
import { runCommand } from "../server/deploy/process";
import { runLocalWorkflow } from "../server/workflow-run";
import type { Snapshot } from "../shared/model";
import { localRuntimeView } from "./browser/support/local-runtime";
import { snapshot } from "./browser/support/scenarios";

test("Studio invokes the owned local interpreter with JSON sent through stdin", async context => {
  const root = mkdtempSync(path.join(tmpdir(), "studio-workflow-run-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const { engine, port, close } = await startWorkflowFixture(root);
  context.after(close);
  const original = snapshot().snapshot;
  const development = original.models.dev;
  const target = { ...development.targets[0]!, ref: "workflow:fixture", kind: "workflow", role: "workflow" } as const;
  let graph: Snapshot = { ...original, models: { ...original.models, dev: { ...development, targets: [target] } } };
  let runtime = localRuntimeView();
  let changeDuringResolution = false;
  let calls = 0;
  const run = (body: unknown) => runLocalWorkflow(body, {
    snapshot: () => graph,
    localStatus: async () => runtime,
    runnerCommand: async () => {
      if (changeDuringResolution) graph = { ...graph, revision: "changed" };
      return (script, inputLine) => {
        calls++;
        assert.ok(!script.includes("operator fixture"));
        return runCommand({ file: process.execPath, args: ["-e", script], cwd: root,
          env: { ...process.env, PORT: String(port) }, display: "fixture runner" }, { timeoutMs: 15_000, inputLine });
      };
    },
  });
  const input = { text: "operator fixture\n漢字" };
  const request = { mode: "dev", revision: graph.revision, target: target.ref, input };
  await assert.rejects(run({ ...request, mode: "prod" }), /workflow in Development/);
  await assert.rejects(run({ ...request, revision: "old" }), /Refresh the Development map/);
  await assert.rejects(run({ ...request, target: "lambda:fixture" }), /workflow enabled for local execution/);
  await assert.rejects(run(request), /Run the local stack/);
  runtime = { ...localRuntimeView("ready"), lifecycle: "outdated" };
  await assert.rejects(run(request), /Restart local runtime to apply changes before invoking the workflow\./);
  runtime = localRuntimeView("ready");
  await assert.rejects(run({ ...request, input: "漢".repeat(90_000) }), /payload limit/);
  const directPost = (headers: Record<string, string>) => new Promise<number | undefined>((resolve, reject) => {
    const direct = httpRequest(`http://127.0.0.1:${port}/workflows/run`, {
      method: "POST", headers: { "content-type": "application/json", ...headers },
    }, response => { response.resume(); resolve(response.statusCode); });
    direct.on("error", reject);
    direct.end(JSON.stringify({ target: target.ref, input }));
  });
  assert.equal(await directPost({ origin: "http://127.0.0.1:4590" }), 403);
  assert.equal(await directPost({ host: "local-invocation-runner:8090" }), 403);
  assert.equal(engine.list().length, 0);
  const result = await run(request);
  assert.deepEqual(Object.keys(result), ["executionId"]);
  for (let tries = 0; tries < 40 && engine.get(result.executionId)?.status === "running"; tries++) await delay(25);
  assert.equal(engine.get(result.executionId)?.status, "succeeded");
  assert.deepEqual(engine.get(result.executionId)?.output, input);
  changeDuringResolution = true;
  await assert.rejects(run(request), /Refresh the Development map/);
  assert.equal(calls, 1);
});
