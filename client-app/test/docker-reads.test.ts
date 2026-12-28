import assert from "./support/assert";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fastDockerReads } from "../server/deploy/docker-reads";
import { engineState } from "../server/deploy/prereqs";
import type { CommandResult, CommandSpec, Runner } from "../server/deploy/process";

const LABELS = { "com.docker.compose.project": "app", "com.docker.compose.service": "api", "com.docker.compose.project.working_dir": "/work/a,b" };
const ID = "a".repeat(64);

/** A real local engine socket with recorded answers, beside a CLI that says when it was needed. */
async function engine(context: TestContext, options: { readonly endpoint?: string } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "studio-docker-reads-"));
  mkdirSync(path.join(directory, ".docker"));
  const name = `studio-test-${randomUUID()}`;
  const socket = process.platform === "win32" ? `\\\\.\\pipe\\${name}` : path.join(directory, "docker.sock");
  const endpoint = options.endpoint ?? (process.platform === "win32" ? `npipe:////./pipe/${name}` : `unix://${socket}`);
  const requests: string[] = [], commands: string[] = [];
  let containers: unknown[] = [{ Id: ID, Names: ["/app-api-1"], State: "running", Status: "Up 2 minutes (healthy)", Labels: LABELS,
    Ports: [{ PrivatePort: 9229, Type: "tcp" }, { IP: "127.0.0.1", PrivatePort: 8080, PublicPort: 18080, Type: "tcp" }, { IP: "::", PrivatePort: 53, PublicPort: 53, Type: "udp" }] }];
  const server: Server = createServer((request, response) => {
    requests.push(decodeURIComponent(request.url!));
    const url = new URL(request.url!, "http://docker");
    const inspected = /^\/containers\/([^/]+)\/json$/.exec(url.pathname)?.[1];
    const body = url.pathname === "/version" ? { Version: "29.1.0", Os: "linux", Platform: { Name: "Docker Desktop 4.1" } }
      : url.pathname === "/containers/json" ? containers
      : inspected && ID.startsWith(inspected) ? { Id: ID, Config: { Labels: LABELS }, State: { StartedAt: "2026-12-27T10:00:00Z", FinishedAt: "0001-01-01T00:00:00Z" } } : undefined;
    response.writeHead(body ? 200 : 404, { "content-type": "application/json" });
    response.end(JSON.stringify(body ?? { message: "No such container" }));
  });
  await new Promise<void>(resolve => server.listen(socket, resolve));
  const close = async () => { if (server.listening) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); } };
  context.after(async () => { await close(); rmSync(directory, { recursive: true, force: true }); });
  let answer = (_args: readonly string[]): Partial<CommandResult> => ({ stdout: "from the CLI" });
  const cli: Runner = async spec => {
    commands.push(spec.args.join(" "));
    if (spec.args[0] === "context") return { code: 0, stdout: `${endpoint}\n`, stderr: "" };
    return { code: 0, stdout: "", stderr: "", ...answer(spec.args) };
  };
  const env: NodeJS.ProcessEnv = { USERPROFILE: directory, HOME: directory };
  const read = fastDockerReads(cli);
  const docker = (args: readonly string[], patch: Partial<CommandSpec> = {}) => read({ file: "docker", args, cwd: directory, env, display: "docker", ...patch }, { timeoutMs: 5000 });
  return { directory, requests, commands, docker, close, env, answer: (next: typeof answer) => { answer = next; }, setContainers: (next: unknown[]) => { containers = next; } };
}
const LIST = ["ps", "-a", "--filter", "label=com.docker.compose.project=app", "--format", "{{json .}}"];

test("container reads come from the engine and match what the CLI prints", async context => {
  const f = await engine(context);
  assert.deepEqual(engineState(await f.docker(["version", "--format", "{{json .}}"])), { engine: "running", serverVersion: "29.1.0", os: "linux", platform: "Docker Desktop 4.1" });
  const listed = await f.docker(LIST);
  assert.equal(listed.code, 0);
  assert.deepEqual(JSON.parse(listed.stdout), { ID: ID.slice(0, 12), Names: "app-api-1", State: "running", Status: "Up 2 minutes (healthy)",
    Ports: "9229/tcp, 127.0.0.1:18080->8080/tcp, [::]:53->53/udp",
    Labels: "com.docker.compose.project=app,com.docker.compose.service=api,com.docker.compose.project.working_dir=/work/a,b" });
  assert.deepEqual(JSON.parse((await f.docker(["inspect", "--format", "{{json .Config.Labels}}", ID.slice(0, 12)])).stdout), LABELS);
  assert.equal((await f.docker(["inspect", "--format", "{{.Id}}|{{.State.StartedAt}}", ID.slice(0, 12), ID])).stdout, `${ID}|2026-12-27T10:00:00Z\n${ID}|2026-12-27T10:00:00Z`);
  assert.deepEqual(JSON.parse((await f.docker(["inspect", "--format", '{"id":{{json .Id}},"startedAt":{{json .State.StartedAt}},"finishedAt":{{json .State.FinishedAt}}}', ID])).stdout),
    { id: ID, startedAt: "2026-12-27T10:00:00Z", finishedAt: "0001-01-01T00:00:00Z" });
  assert.ok(f.requests.includes('/containers/json?all=1&filters={"label":["com.docker.compose.project=app"]}'), f.requests.join("\n"));
  assert.deepEqual(f.commands, ["context inspect --format {{.Endpoints.docker.Host}}"], "the CLI only names the engine, once");
  f.setContainers([]);
  assert.deepEqual(await f.docker(LIST), { code: 0, stdout: "", stderr: "" });
});

test("anything that changes Docker, or that is not a known question, always goes to the CLI", async context => {
  const f = await engine(context);
  for (const args of [["stop", ID], ["unpause", ID], ["compose", "up", "--detach"], ["exec", ID, "ls"], ["inspect", "--format", "{{.Image}}", ID], ["ps", "-q"], ["logs", ID]])
    assert.equal((await f.docker(args)).stdout, "from the CLI", args.join(" "));
  assert.equal((await f.docker(LIST, { file: process.execPath })).stdout, "from the CLI", "a simulated Docker is never bypassed");
  assert.deepEqual(f.requests, []);
});

test("an engine that does not answer, or a container it does not know, is left to the CLI to explain", async context => {
  const f = await engine(context);
  f.answer(() => ({ code: 1, stdout: "", stderr: "Error: No such object" }));
  assert.equal((await f.docker(["inspect", "--format", "{{json .Config.Labels}}", "b".repeat(12)])).code, 1);
  await f.close();
  f.answer(() => ({ code: 1, stdout: "", stderr: "error during connect" }));
  assert.equal((await f.docker(LIST)).stderr, "error during connect");
});

test("a remote engine is never read directly", async context => {
  const f = await engine(context, { endpoint: "tcp://10.0.0.5:2376" });
  assert.equal((await f.docker(LIST)).stdout, "from the CLI");
  assert.equal((await f.docker(LIST)).stdout, "from the CLI");
  assert.equal(f.commands.filter(command => command.startsWith("context")).length, 1);
});

test("switching Docker's context finds the new engine", async context => {
  const f = await engine(context);
  await f.docker(LIST); await f.docker(LIST);
  assert.equal(f.commands.length, 1);
  writeFileSync(path.join(f.directory, ".docker", "config.json"), JSON.stringify({ currentContext: "other", auths: { private: { auth: "secret" } } }));
  await f.docker(LIST);
  assert.equal(f.commands.length, 2, "the saved context changed");
  f.env.DOCKER_HOST = "tcp://10.0.0.5:2376";
  await f.docker(LIST);
  assert.equal(f.commands.length, 3, "an environment override changed");
});

test("the Compose model is read again only after its files or settings change", async context => {
  const f = await engine(context);
  const config = ["compose", "config", "--format", "json"];
  let version = 0;
  f.answer(() => ({ stdout: `{"version":${++version}}` }));
  writeFileSync(path.join(f.directory, "docker-compose.yml"), "services: {}\n");
  assert.equal((await f.docker(config)).stdout, '{"version":1}');
  assert.equal((await f.docker(config)).stdout, '{"version":1}');
  writeFileSync(path.join(f.directory, "docker-compose.yml"), "services: { api: {} }\n");
  assert.equal((await f.docker(config)).stdout, '{"version":2}');
  writeFileSync(path.join(f.directory, ".env"), "NAME=changed\n");
  assert.equal((await f.docker(config)).stdout, '{"version":3}');
  f.env.COMPOSE_PROFILES = "extra";
  assert.equal((await f.docker(config)).stdout, '{"version":4}');
  f.answer(() => ({ code: 1, stdout: "", stderr: "invalid" }));
  writeFileSync(path.join(f.directory, ".env"), "NAME=broken now\n");
  assert.equal((await f.docker(config)).code, 1);
  f.answer(() => ({ stdout: '{"version":"repaired"}' }));
  assert.equal((await f.docker(config)).stdout, '{"version":"repaired"}', "a failure is never remembered");
});

test("installed tool versions are asked once; a missing tool is asked again", async context => {
  const f = await engine(context);
  f.answer(args => args[0] === "desktop" ? { code: 1, stdout: "", stderr: "unknown command" } : { stdout: "5.1.0\n" });
  for (let read = 0; read < 3; read++) {
    assert.equal((await f.docker(["compose", "version", "--short"])).stdout, "5.1.0\n");
    assert.equal((await f.docker(["desktop", "version"])).code, 1);
  }
  assert.equal(f.commands.filter(command => command.startsWith("compose version")).length, 1);
  assert.equal(f.commands.filter(command => command === "desktop version").length, 3);
});
