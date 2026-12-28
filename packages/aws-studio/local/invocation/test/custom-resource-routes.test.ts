import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import test, { type TestContext } from "node:test";
import express from "express";
import { CUSTOM_RESOURCE_OPERATIONS, defineFrameworkConfig, getLocalTargets, type CustomResourceEvent, type LambdaTarget } from "aws-studio/config";
import { LocalLambdaExecutor } from "aws-studio/local";
import { copySourceFixtures } from "../../../test/cdk/support/source-fixtures";
import { registerCustomResourceRoutes } from "../src/custom-resource-routes";

async function endpointFor(context: TestContext, app: express.Express): Promise<string> {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(async () => { server.closeAllConnections(); await new Promise<void>(done => server.close(() => done())); });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/custom-resources/run`;
}

test("local Custom Resource tests validate the whole inventory and continue after a handler fails", async context => {
  const targets: LambdaTarget[] = ["lambda:a", "lambda:b", "lambda:c", "lambda:d", "lambda:e"];
  const calls: { target: LambdaTarget; event: CustomResourceEvent }[] = [];
  const app = express();
  app.use(express.json());
  let didStart!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { didStart = resolve; });
  const resume = new Promise<void>(resolve => { release = resolve; });
  registerCustomResourceRoutes(app, {
    targets: trigger => trigger === "lifecycle" ? [...targets].reverse() : [],
    closing: () => false,
    invoke: async (target, event) => {
      calls.push({ target, event });
      if (event.operation === "create" && target === "lambda:a") { didStart(); await resume; }
      if (target === "lambda:b") throw new Error("private handler error");
      return { private: "handler output" };
    },
  });
  const endpoint = await endpointFor(context, app);
  const submit = (body: unknown, origin?: string) => fetch(endpoint, {
    method: "POST", headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body),
  });
  assert.equal((await submit({ operation: "update", expectedTargets: targets })).status, 400);
  assert.equal((await submit({ operation: "create", expectedTargets: targets.slice(1) })).status, 409);
  assert.equal((await submit({ operation: "modify", expectedTargets: targets.slice(1), targets: ["lambda:b"] })).status, 409);
  assert.equal((await submit({ operation: "modify", expectedTargets: targets, targets: ["lambda:unknown"] })).status, 409);
  assert.equal((await submit({ operation: "modify", expectedTargets: targets, targets: targets.map(() => "lambda:b") })).status, 409);
  assert.equal((await submit({ operation: "create", expectedTargets: targets }, "http://localhost:4590")).status, 403);
  assert.equal(calls.length, 0);

  for (const operation of CUSTOM_RESOURCE_OPERATIONS) {
    const response = submit({ operation, expectedTargets: targets });
    if (operation === "create") {
      await started;
      try {
        const duplicate = await submit({ operation, expectedTargets: targets });
        assert.equal(duplicate.status, 409);
      } finally { release(); }
    }
    const completed = await response;
    assert.equal(completed.status, 200);
    const batch = await completed.json() as { operationId: string };
    assert.deepEqual(batch, { operationId: batch.operationId, operation, results: targets.map(target => ({
      target, status: target === "lambda:b" ? "failed" : "succeeded",
    })) });
    assert.match(batch.operationId, /^[a-f\d-]{36}$/);
    assert.deepEqual(calls.splice(0), targets.map(target => ({ target, event: { mode: "dev", operation, operationId: batch.operationId } })));
  }

  for (const selected of [["lambda:c"], [...targets].reverse()]) {
    const response = await submit({ operation: "modify", expectedTargets: targets, targets: selected });
    assert.equal(response.status, 200);
    const batch = await response.json() as { operationId: string; results: { target: string }[] };
    assert.deepEqual(batch.results.map(result => result.target), selected);
    assert.deepEqual(calls.splice(0), selected.map(target => ({ target, event: { mode: "dev", operation: "modify", operationId: batch.operationId } })));
  }
});

test("a run-once function only accepts its own single invocation, and lifecycle batches never include it", async context => {
  const calls: { target: LambdaTarget; event: CustomResourceEvent }[] = [];
  const app = express();
  app.use(express.json());
  registerCustomResourceRoutes(app, {
    targets: trigger => trigger === "manual" ? ["lambda:wipe", "lambda:seed"] : ["lambda:hook"],
    closing: () => false,
    invoke: async (target, event) => { calls.push({ target, event }); },
  });
  const endpoint = await endpointFor(context, app);
  const submit = (body: unknown) => fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const manual = ["lambda:seed", "lambda:wipe"];
  // An older Studio still lists every function in one inventory.
  assert.equal((await submit({ operation: "delete", expectedTargets: ["lambda:hook", ...manual] })).status, 409);
  assert.equal((await submit({ operation: "delete", expectedTargets: ["lambda:hook"], targets: ["lambda:wipe"] })).status, 409);
  assert.equal((await submit({ operation: "delete", expectedTargets: manual, targets: ["lambda:wipe"] })).status, 409);
  assert.equal((await submit({ operation: "invoke", expectedTargets: manual })).status, 409);
  assert.equal((await submit({ operation: "invoke", expectedTargets: manual, targets: manual })).status, 409);
  assert.equal((await submit({ operation: "invoke", expectedTargets: ["lambda:hook"], targets: ["lambda:hook"] })).status, 409);
  assert.deepEqual(calls, []);

  const response = await submit({ operation: "invoke", expectedTargets: manual, targets: ["lambda:seed"] });
  assert.equal(response.status, 200);
  const run = await response.json() as { operationId: string };
  assert.deepEqual(run, { operation: "invoke", operationId: run.operationId, results: [{ target: "lambda:seed", status: "succeeded" }] });
  assert.deepEqual(calls, [{ target: "lambda:seed", event: { mode: "dev", operation: "invoke", operationId: run.operationId } }]);
});

test("a long run sends its response headers early and still ends in one JSON result", async context => {
  const app = express();
  app.use(express.json());
  let release!: () => void;
  const resume = new Promise<void>(resolve => { release = resolve; });
  context.after(() => release());
  registerCustomResourceRoutes(app, {
    targets: () => ["lambda:slow"], closing: () => false, invoke: () => resume,
  }, 10);
  const endpoint = await endpointFor(context, app);
  // fetch resolves on headers, so this only settles before the handler does if the runner kept the response alive.
  const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ operation: "invoke", expectedTargets: ["lambda:slow"], targets: ["lambda:slow"] }), signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  release();
  assert.deepEqual((await response.json() as { results: unknown }).results, [{ target: "lambda:slow", status: "succeeded" }]);
});

test("the local runner delivers all three operations to a real Node Custom Resource Lambda", async context => {
  const fixture = copySourceFixtures(`custom-resource-${process.pid}`, ["workload-handler"]);
  const directory = fixture.directory("workload-handler");
  const output = path.join(fixture.root, directory, "events.jsonl");
  writeFileSync(path.join(fixture.root, directory, "index.ts"), `import { appendFileSync } from "node:fs";
export async function lambdaHandler(event) {
  appendFileSync(${JSON.stringify(output)}, JSON.stringify(event) + "\\n");
}`);
  const config = defineFrameworkConfig({
    defaults: { lambda: { runtime: "nodejs24", packaging: "zip", architecture: "arm64", memorySize: 128, timeoutSeconds: 10, bundling: {} } },
    http: [], services: [], events: [], webSocket: [],
    customResources: [{ probe: { directory, productionHooks: { postCreate: false, postModify: false, preDelete: false } } }],
  });
  const executor = new LocalLambdaExecutor({ config, repositoryRoot: fixture.root, pool: null });
  context.after(async () => { await executor.close(); fixture.cleanup(); });
  const app = express();
  app.use(express.json());
  registerCustomResourceRoutes(app, {
    targets: () => getLocalTargets(config, ["customResource"]).map(target => target.reference as LambdaTarget),
    closing: () => false,
    invoke: (target, event) => executor.invoke(target, event),
  });
  const endpoint = await endpointFor(context, app);
  const events: CustomResourceEvent[] = [];
  for (const operation of CUSTOM_RESOURCE_OPERATIONS) {
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ operation, expectedTargets: ["lambda:probe"] }) });
    assert.equal(response.status, 200);
    const batch = await response.json() as { operationId: string; results: unknown };
    assert.deepEqual(batch.results, [{ target: "lambda:probe", status: "succeeded" }]);
    events.push({ mode: "dev", operation, operationId: batch.operationId });
  }
  assert.deepEqual(readFileSync(output, "utf8").trim().split("\n").map(line => JSON.parse(line)), events);
});
