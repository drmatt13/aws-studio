import assert from "./support/assert";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { EditError } from "aws-studio/source/io";
import express from "express";
import { sendLongJson } from "../server/http";
import { runLocalCustomResources } from "../server/custom-resources";
import { graphFixture } from "../scripts/support/graph-fixture";
import type { Snapshot } from "../shared/model";
import { snapshot } from "./browser/support/scenarios";
import { localRuntimeView } from "./browser/support/local-runtime";

test("Studio sends only its current Development inventory to the owned runner", async () => {
  const original = snapshot().snapshot;
  const model = graphFixture(9);
  const targets = model.targets.map((target, index) => ({
    ...target, role: index < 3 ? "customResource" as const : target.role,
    lanes: { ...target.lanes, local: index !== 1 },
  }));
  let graph: Snapshot = { ...original, models: { ...original.models, dev: { ...model, targets } } };
  let runtime = localRuntimeView();
  const requests: { url: string; input: { operation: string; expectedTargets: string[]; targets?: string[] } }[] = [];
  const run = (body: unknown) => runLocalCustomResources(body, {
    snapshot: () => graph,
    localStatus: async () => runtime,
    runnerOrigin: async () => "http://127.0.0.1:5209",
    fetch: async (url, options) => {
      const input = JSON.parse(String(options?.body));
      requests.push({ url: String(url), input });
      return Response.json({ operation: "delete", operationId: "local-delete",
        results: (input.targets ?? input.expectedTargets).map((target: string) => ({ target, status: "succeeded" })) });
    },
  });
  const body = { mode: "dev", operation: "delete", revision: graph.revision };
  await assert.rejects(run({ ...body, mode: "prod" }), /Development declaration mode/);
  await assert.rejects(run({ ...body, revision: "stale" }), /Refresh the Development map/);
  await assert.rejects(run(body), /Run the local stack/);
  runtime = { ...localRuntimeView("ready"), lifecycle: "outdated" };
  await assert.rejects(run(body), /Restart local runtime to apply changes before testing Custom Resources\./);
  runtime = localRuntimeView("ready");
  assert.equal((await run(body)).results[0]?.status, "succeeded");
  const expectedTargets = ["lambda:fixture-0", "lambda:fixture-2"];
  await assert.rejects(run({ ...body, targets: ["lambda:fixture-1"] }), /locally enabled Custom Resource/);
  await assert.rejects(run({ ...body, targets: ["lambda:fixture-2", "lambda:fixture-2"] }), /locally enabled Custom Resource/);
  const single = ["lambda:fixture-2"];
  const reversed = [...expectedTargets].reverse();
  assert.deepEqual((await run({ ...body, targets: single })).results.map(entry => entry.target), single);
  assert.deepEqual((await run({ ...body, targets: reversed })).results.map(entry => entry.target), reversed);
  assert.deepEqual(requests, [
    { url: "http://127.0.0.1:5209/custom-resources/run", input: { operation: "delete", expectedTargets } },
    { url: "http://127.0.0.1:5209/custom-resources/run", input: { operation: "delete", expectedTargets, targets: single } },
    { url: "http://127.0.0.1:5209/custom-resources/run", input: { operation: "delete", expectedTargets, targets: reversed } },
  ]);
  graph = { ...graph, models: { ...graph.models, dev: model } };
  await assert.rejects(run(body), /No locally enabled Custom Resources/);
  assert.equal(requests.length, 3);
});

test("a run-once function runs alone, by name, and never joins a lifecycle test", async () => {
  const original = snapshot().snapshot;
  const model = graphFixture(9);
  const targets = model.targets.map((target, index) => ({
    ...target, role: index < 4 ? "customResource" as const : target.role,
    ...(index === 1 || index === 2 || index === 3 ? { trigger: "manual" as const } : {}),
    lanes: { ...target.lanes, local: index !== 3 },
  }));
  const graph: Snapshot = { ...original, models: { ...original.models, dev: { ...model, targets } } };
  const requests: unknown[] = [];
  const run = (body: object) => runLocalCustomResources({ mode: "dev", revision: graph.revision, ...body }, {
    snapshot: () => graph,
    localStatus: async () => localRuntimeView("ready"),
    runnerOrigin: async () => "http://127.0.0.1:5209",
    fetch: async (_url, options) => {
      const input = JSON.parse(String(options?.body));
      requests.push(input);
      return Response.json({ operation: input.operation, operationId: "run",
        results: (input.targets ?? input.expectedTargets).map((target: string) => ({ target, status: "succeeded" })) });
    },
  });
  await assert.rejects(run({ operation: "delete", targets: ["lambda:fixture-1"] }), /locally enabled Custom Resource/);
  await assert.rejects(run({ operation: "invoke" }), /Choose one function to run/);
  await assert.rejects(run({ operation: "invoke", targets: ["lambda:fixture-1", "lambda:fixture-2"] }), /Choose one function to run/);
  for (const other of ["lambda:fixture-0", "lambda:fixture-3"])
    await assert.rejects(run({ operation: "invoke", targets: [other] }), /Choose one function to run/);
  assert.deepEqual(requests, []);

  await run({ operation: "delete" });
  assert.deepEqual((await run({ operation: "invoke", targets: ["lambda:fixture-2"] })).results, [{ target: "lambda:fixture-2", status: "succeeded" }]);
  assert.deepEqual(requests, [
    { operation: "delete", expectedTargets: ["lambda:fixture-0"] },
    { operation: "invoke", expectedTargets: ["lambda:fixture-1", "lambda:fixture-2"], targets: ["lambda:fixture-2"] },
  ]);
});

test("a run that outlasts the browser's wait still delivers its result or its error", async context => {
  const app = express();
  let finish!: (outcome: () => unknown) => void;
  app.get("/run", (_request, response) => sendLongJson(response, () => new Promise(resolve => { finish = resolve; }).then(outcome => (outcome as () => unknown)()), 10));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/run`;
  const refuse = () => { throw new EditError(409, "The stack stopped."); };
  for (const [outcome, body] of [[() => ({ results: [] }), { results: [] }], [refuse, { error: "The stack stopped." }]] as const) {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, 200);
    finish(outcome);
    assert.deepEqual(await response.json(), body);
  }
});

test("a refusal that arrives early keeps its own status", async context => {
  const app = express();
  app.get("/run", (_request, response) => sendLongJson(response, () => { throw new EditError(409, "Run the local stack."); }));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(() => { server.closeAllConnections(); server.close(); });
  const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/run`);
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: "Run the local stack." });
});
