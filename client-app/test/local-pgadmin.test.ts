import assert from "./support/assert";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { LocalEnvironment } from "../server/deploy/local";
import { Tools, type Runner } from "../server/deploy/process";

const ids = { api: "a".repeat(12), postgres: "b".repeat(12), pgadmin: "c".repeat(12) };

/** A checkout whose Docker answers from memory, with a real HTTP server standing in for pgAdmin's published port. */
async function fixture(options: { readonly unready?: number; readonly pgadmin?: "running" | "exited" } = {}) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "studio-pgadmin-")));
  writeFileSync(path.join(root, "docker-compose.yml"), "services:\n  api: {}\n");
  mkdirSync(path.join(root, "state"));
  let unready = options.unready ?? 0;
  const pings: string[] = [];
  const server: Server = createServer((request, response) => {
    pings.push(request.url!);
    response.statusCode = unready-- > 0 ? 503 : 200;
    response.end("PING");
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  const states: Record<keyof typeof ids, string | undefined> = { api: "running", postgres: "running", pgadmin: options.pgadmin };
  const calls: string[][] = [];
  const f = {
    root, port, pings, calls, states,
    onUp: () => {}, upFailure: undefined as string | undefined,
    changes: () => calls.filter(args => !["ps", "inspect"].includes(args[0]!)),
    local: undefined as unknown as LocalEnvironment,
    async dispose() { await new Promise(resolve => server.close(resolve)); rmSync(root, { recursive: true, force: true }); },
  };
  const env = { ...process.env, COMPOSE_PROJECT_NAME: "pgadmin-fixture" };
  const run: Runner = async command => {
    const args = [...command.args]; calls.push(args);
    if (args[0] === "ps") return { code: 0, stderr: "", stdout: (Object.keys(ids) as (keyof typeof ids)[]).filter(name => states[name]).map(name => JSON.stringify({
      ID: ids[name], Names: `pgadmin-fixture-${name}-1`, State: states[name], Status: states[name] === "running" ? "Up" : "Exited (0)",
      Ports: name === "pgadmin" && states[name] === "running" ? `127.0.0.1:${port}->80/tcp, 443/tcp` : "", Labels: `com.docker.compose.service=${name}`,
    })).join("\n") };
    if (args[0] === "inspect") return { code: 0, stderr: "", stdout: args.slice(3).map(() => JSON.stringify({
      "com.docker.compose.project": "pgadmin-fixture", "com.docker.compose.project.working_dir": root,
      "com.docker.compose.project.config_files": path.join(root, "docker-compose.yml"),
    })).join("\n") };
    if (args.includes("up")) {
      if (f.upFailure) return { code: 1, stdout: "", stderr: f.upFailure };
      states.pgadmin = "running"; f.onUp();
    }
    if (args[0] === "stop") states.pgadmin = "exited";
    return { code: 0, stdout: "", stderr: "" };
  };
  f.local = new LocalEnvironment(root, new Tools(path.resolve(__dirname, "../.."), env), run, env, root, path.join(root, "state"));
  return f;
}

test("pgAdmin starts on request beside the running database and is returned once it answers", async () => {
  const f = await fixture({ unready: 2 });
  try {
    assert.deepEqual(await f.local.openPgAdmin(), { url: `http://127.0.0.1:${f.port}` });
    const [start, ...others] = f.changes();
    assert.deepEqual(others, [], "nothing but pgAdmin is touched");
    assert.deepEqual(start!.slice(start!.indexOf("--profile")), ["--profile", "pgadmin", "up", "--detach", "--no-deps", "pgadmin"],
      "without --no-deps Compose could recreate the in-memory database");
    assert.equal(start![start!.indexOf("--project-name") + 1], "pgadmin-fixture");
    assert.equal(f.pings.length, 3, "the address is not handed over before pgAdmin answers");
  } finally { await f.dispose(); }
});

test("a pgAdmin that is already running is opened without another Compose run", async () => {
  const f = await fixture({ pgadmin: "running" });
  try {
    assert.deepEqual(await f.local.openPgAdmin(), { url: `http://127.0.0.1:${f.port}` });
    assert.deepEqual(f.changes(), []);
  } finally { await f.dispose(); }
});

test("two requests share one start", async () => {
  const f = await fixture({ unready: 1 });
  try {
    const [first, second] = await Promise.all([f.local.openPgAdmin(), f.local.openPgAdmin()]);
    assert.deepEqual(first, second);
    assert.equal(f.changes().length, 1);
  } finally { await f.dispose(); }
});

for (const [name, off] of [
  ["only Docker-revived Postgres is up", (f: Awaited<ReturnType<typeof fixture>>) => { f.states.api = "exited"; }],
  ["the database is not running", (f: Awaited<ReturnType<typeof fixture>>) => { f.states.postgres = "exited"; }],
  ["the runtime was turned off", (f: Awaited<ReturnType<typeof fixture>>) => { f.local.markStopped(); }],
] as const) test(`pgAdmin is not started while ${name}`, async () => {
  const f = await fixture();
  try {
    off(f);
    await assert.rejects(f.local.openPgAdmin(), { status: 409, message: "Turn on Local runtime to open pgAdmin." });
    assert.deepEqual(f.changes(), []);
  } finally { await f.dispose(); }
});

test("a pgAdmin start overtaken by turning the runtime off does not outlive it", async () => {
  const f = await fixture();
  try {
    f.onUp = () => f.local.markStopped();
    await assert.rejects(f.local.openPgAdmin(), { status: 409, message: /turned off/ });
    assert.deepEqual(f.changes().at(-1), ["stop", ids.pgadmin]);
    assert.equal(f.states.pgadmin, "exited");
  } finally { await f.dispose(); }
});

test("a failed start explains itself and the next request tries again", async () => {
  const f = await fixture();
  try {
    f.upFailure = "Container starting\nBind for 127.0.0.1:5050 failed: port is already allocated\n";
    await assert.rejects(f.local.openPgAdmin(), /pgAdmin did not start.*port is already allocated/);
    f.upFailure = undefined;
    assert.deepEqual(await f.local.openPgAdmin(), { url: `http://127.0.0.1:${f.port}` });
  } finally { await f.dispose(); }
});

test("a pgAdmin that exits while starting is reported at once", async () => {
  const f = await fixture({ unready: 1000 });
  try {
    f.onUp = () => { f.states.pgadmin = "exited"; };
    await assert.rejects(f.local.openPgAdmin(), /pgAdmin stopped while it was starting/);
  } finally { await f.dispose(); }
});
