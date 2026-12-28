import assert from "./support/assert";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { identityAlive, inspectProcess } from "aws-studio/source/identity";
import { OperationsClient } from "../server/operations/client";
import { startCoordinator } from "../server/operations/coordinator";
import { callIpc, privateEndpoint, type CoordinatorInfo } from "../server/operations/ipc";

/** A host in this process, running from `source`; its replacement is a real one. Docker is simulated as stopped. */
async function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "studio-host-refresh-"))), state = path.join(root, ".state");
  mkdirSync(state, { mode: 0o700 });
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: "host-refresh-fixture", private: true }));
  symlinkSync(path.resolve(__dirname, "../../node_modules"), path.join(root, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  const docker = path.join(root, "docker.mjs"), source = path.join(root, "host-source.ts");
  writeFileSync(docker, 'if (process.argv[2] === "version") console.log(JSON.stringify({ Server: null })); else process.exit(1);\n');
  writeFileSync(source, "export const version = 1;\n");
  const env = { ...process.env, FRAMEWORK_DOCKER_CLI: docker, FRAMEWORK_AWS_CLI: docker };
  const endpoint = privateEndpoint(root, state);
  const host = await startCoordinator(root, state, { runtime: { env }, sources: () => [source] });
  const client = new OperationsClient(root, state, env);
  const ping = (query = "") => callIpc<CoordinatorInfo>(endpoint.socket, `/ping${query}`, undefined, 5000);
  t.after(async () => {
    client.close();
    const current = await ping().catch(() => undefined);
    await host.close();
    const identity = current && current.pid !== process.pid ? inspectProcess(current.pid) : undefined;
    if (identity) {
      process.kill(current!.pid, "SIGTERM");
      while (identityAlive({ ...identity, token: "fixture-cleanup" }) !== false) await new Promise(resolve => setTimeout(resolve, 50));
    }
    await rm(endpoint.directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
    await rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
  });
  return { client, ping, editSource: () => writeFileSync(source, "export const version = 2; // edited\n") };
}

test("an operation after Studio's code changed runs on a new host, while status reads keep the old one", { timeout: 45_000 }, async t => {
  const f = await fixture(t);
  assert.equal((await f.client.ping()).pid, process.pid);
  f.editSource();
  await f.client.localStatus();
  assert.equal((await f.client.ping()).pid, process.pid, "saving a file does not restart the host by itself");

  let polling = true;
  const answered: string[] = [];
  const poll = (async () => { while (polling) { answered.push((await f.client.localStatus()).project); await new Promise(resolve => setTimeout(resolve, 50)); } })();
  const stopped = await f.client.localPerform({ kind: "local-stop", params: {} });
  polling = false;
  await poll;
  assert.equal(stopped.kind, "local-stop");
  assert.notEqual((await f.client.ping()).pid, process.pid);
  assert.ok(answered.length, "status stayed available during the change");
});

test("a host whose code is current keeps running", { timeout: 45_000 }, async t => {
  const f = await fixture(t);
  await f.client.localPerform({ kind: "local-stop", params: {} });
  assert.equal((await f.client.ping()).pid, process.pid, "nothing changed");
});
