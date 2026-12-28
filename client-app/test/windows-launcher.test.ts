import assert from "./support/assert";
import { spawn, type ChildProcess } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { tethered, type CommandSpec } from "aws-studio/source/process";
import { runCommand, start, stopTree, windowsLauncher } from "../server/deploy/process";
import { WindowsLauncher } from "../server/deploy/windows-launcher";

/**
 * The launcher is the shipped Windows supervisor, compiled once instead of before
 * every command. deploy-tether.test.ts holds the shipped one to the same contract.
 */
const windows = { skip: process.platform !== "win32", timeout: 60_000 };
const scratchRoot = path.resolve(__dirname, "..", "..", ".cache");
let directory = "", launcher: WindowsLauncher;

before(async () => {
  if (process.platform !== "win32") return;
  mkdirSync(scratchRoot, { recursive: true });
  directory = path.join(mkdtempSync(path.join(scratchRoot, "studio-launcher-λ ")), "launcher");
  launcher = new WindowsLauncher(directory);
  assert.equal(launcher.start(node("process.exit(0)")), undefined, "the shipped supervisor serves commands until the compiled one is proven");
  assert.equal(await launcher.prepare(), true, "the installed .NET compiler produces a launcher that supervises a real command");
});
after(() => { if (directory) rmSync(path.dirname(directory), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });

function node(program: string, options: { readonly args?: readonly string[]; readonly env?: NodeJS.ProcessEnv; readonly cwd?: string; readonly input?: boolean } = {}): CommandSpec {
  return tethered({ file: process.execPath, args: ["-e", program, ...(options.args ?? [])], cwd: options.cwd ?? process.cwd(), env: options.env ?? process.env, display: "fixture" }, { forwardInput: options.input });
}

async function finish(child: ChildProcess | undefined): Promise<{ readonly code: number | null; readonly stdout: string; readonly stderr: string }> {
  assert.ok(child, "the compiled launcher starts this command");
  let stdout = "", stderr = "";
  child.stdout!.on("data", chunk => { stdout += chunk; }); child.stderr!.on("data", chunk => { stderr += chunk; });
  return new Promise(resolve => child.once("close", code => resolve({ code, stdout, stderr })));
}
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (accepts: () => boolean, milliseconds = 8000) => {
  for (const deadline = Date.now() + milliseconds; Date.now() < deadline && !accepts();) await new Promise(resolve => setTimeout(resolve, 25));
  return accepts();
};
const executable = () => path.join(directory, readdirSync(directory)[0]!, "supervisor.exe");

test("arguments, exit codes and a missing program behave as under the shipped supervisor", windows, async () => {
  const values = ["", "space in argument", 'embedded"quote', "trailing\\", 'slash\\"quote', "$value;$(ignored)&|<>%PATH%!`", "unicode-☃"];
  const echoed = await finish(launcher.start(node("console.log(JSON.stringify(process.argv.slice(1)));process.exit(23)", { args: values })));
  assert.equal(echoed.code, 23, echoed.stderr);
  assert.deepEqual(JSON.parse(echoed.stdout), values);
  const missing = await finish(launcher.start(tethered({ file: path.join(process.cwd(), "missing-executable"), args: [], cwd: process.cwd(), env: process.env, display: "missing" })));
  assert.equal(missing.code, 127);
  assert.match(missing.stderr, /^The requested executable was not found \(ENOENT\)\.\r?\n$/);
});

test("a command receives exactly the environment it would receive without supervision", windows, async () => {
  const env = { PATH: process.env.PATH, HOME: "isolated-home", USERPROFILE: "isolated-profile" };
  const program = "console.log(JSON.stringify(process.env))";
  const expected = await finish(spawn(process.execPath, ["-e", program], { env, stdio: ["ignore", "pipe", "pipe"] }));
  const observed = await finish(launcher.start(node(program, { env })));
  const keys = (text: string) => Object.fromEntries(Object.entries(JSON.parse(text)).map(([name, value]) => [name.toUpperCase(), value]));
  assert.equal(observed.code, 0, observed.stderr);
  assert.deepEqual(keys(observed.stdout), keys(expected.stdout));
});

test("protocol input reaches the command unchanged", windows, async () => {
  const child = launcher.start(node("process.stdin.once('data',value=>{console.log(JSON.stringify(value.toString()));process.exit(0)})", { input: true }))!;
  const input = '{"text":"space $value & \\"quote\\" ☃"}\n';
  child.stdin!.write(input);
  assert.equal(JSON.parse((await finish(child)).stdout), input);
});

const family = `const {spawn}=require("node:child_process");const inner=spawn(process.execPath,["-e","setInterval(()=>{},1000)"],{stdio:"ignore"});console.log(inner.pid);setInterval(()=>{},1000)`;
const firstLine = (child: ChildProcess) => new Promise<string>(resolve => child.stdout!.once("data", chunk => resolve(String(chunk).trim())));

test("stopping a command stops everything it started", windows, async () => {
  const child = launcher.start(node(family))!;
  const pid = Number(await firstLine(child));
  assert.ok(alive(pid));
  child.kill("SIGTERM");
  assert.ok(await until(() => !alive(pid)));
});

test("Studio's commands use the compiled launcher once it is ready, and stop with it", windows, async () => {
  assert.equal(await windowsLauncher!.prepare(), true);
  const child = start(node(family));
  assert.match(child.spawnfile, /supervisor\.exe$/);
  const pid = Number(await firstLine(child));
  stopTree(child, false);
  assert.ok(await until(() => !alive(pid)));
  const missing = await runCommand({ file: path.join(process.cwd(), "missing-executable"), args: [], cwd: process.cwd(), env: process.env, display: "missing" });
  assert.equal(missing.missing, true);
  const slow = await runCommand(node("setInterval(()=>{},1000)"), { timeoutMs: 500 });
  assert.equal(slow.code, null); assert.match(slow.stderr, /timed out after 500 ms/);
});

test("a command and its descendants stop when Studio is killed outright", windows, async () => {
  const { file } = { file: executable() };
  const parent = spawn(process.execPath, ["-e", `const child=require("node:child_process").spawn(${JSON.stringify(file)},[String(process.pid),process.execPath,"-e",${JSON.stringify(family)}],{stdio:["ignore","pipe","ignore"]});child.stdout.pipe(process.stdout);setInterval(()=>{},1000)`], { stdio: ["ignore", "pipe", "ignore"] });
  const pid = Number(await firstLine(parent));
  assert.ok(alive(pid));
  parent.kill("SIGKILL");
  assert.ok(await until(() => !alive(pid)));
});

test("a later Studio reuses the compiled launcher, and never one whose bytes changed", windows, async () => {
  const compiled = statSync(executable()).mtimeMs;
  const next = new WindowsLauncher(directory);
  assert.equal(await next.prepare(), true);
  assert.equal(statSync(executable()).mtimeMs, compiled, "nothing is compiled again");
  assert.equal((await finish(next.start(node("process.exit(5)")))).code, 5);
  appendFileSync(executable(), "changed");
  assert.equal(next.start(node("process.exit(0)")), undefined, "a running Studio stops using it at once");
  assert.equal(await new WindowsLauncher(directory).prepare(), false, "and a new one does not adopt it");
  assert.ok(existsSync(executable()), "evidence is left in place");
});

test("without a compiler every command keeps the shipped supervisor", windows, async () => {
  const other = path.join(path.dirname(directory), "no-compiler");
  const unavailable = new WindowsLauncher(other, path.join(directory, "missing-csc.exe"));
  assert.equal(await unavailable.prepare(), false);
  assert.equal(unavailable.start(node("process.exit(0)")), undefined);
  assert.deepEqual(existsSync(other) ? readdirSync(other) : [], [], "a failed build leaves nothing behind");
  assert.ok(readFileSync(executable()).length > 0);
});
