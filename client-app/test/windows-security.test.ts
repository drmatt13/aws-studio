import assert from "./support/assert";
import childProcess, { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { applyWindowsSecurityDescriptor, assertWindowsUserContext, captureWindowsSecurityDescriptor, replaceOpenWindowsFile } from "aws-studio/cli/windows-security";

test("native Windows startup context accepts an unelevated owner or explicitly rejects an unsupported token", { skip: process.platform !== "win32", timeout: 15_000 }, context => {
  const powershell = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32/WindowsPowerShell/v1.0/powershell.exe");
  const result = spawnSync(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "$identity = [Security.Principal.WindowsIdentity]::GetCurrent(); [ordered]@{ user = $identity.User.Value; owner = $identity.Owner.Value; elevated = (New-Object Security.Principal.WindowsPrincipal($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) } | ConvertTo-Json -Compress"], { encoding: "utf8", windowsHide: true, timeout: 10_000 });
  assert.equal(result.status, 0, result.stderr);
  const token = JSON.parse(result.stdout) as { user: string; owner: string; elevated: boolean };
  if (token.elevated || token.user !== token.owner) {
    assert.throws(assertWindowsUserContext, /Studio requires an unelevated Windows terminal/);
    context.diagnostic("Native token is unsupported; startup rejection was verified. This does not establish supported developer startup.");
  } else {
    assert.doesNotThrow(assertWindowsUserContext);
    context.diagnostic("Native token is unelevated with current-user default ownership.");
  }
});

test("Windows startup refuses elevated and foreign-default-owner tokens with an exact remedy", { skip: process.platform !== "win32" }, context => {
  let token = { user: "S-1-5-21-123-1001", owner: "S-1-5-21-123-1001", elevated: true };
  context.mock.method(childProcess, "spawnSync", () => ({ status: 0, signal: null, stdout: JSON.stringify(token), stderr: "" }));
  syncBuiltinESMExports();
  try {
    assert.throws(assertWindowsUserContext, /open PowerShell or Windows Terminal normally.*npm run studio.*Preserve existing private and recovery state/);
    token = { ...token, elevated: false, owner: "S-1-5-32-544" };
    assert.throws(assertWindowsUserContext, /unelevated Windows terminal with current-user file ownership/);
    token = { ...token, owner: token.user };
    assert.doesNotThrow(assertWindowsUserContext);
  } finally { context.mock.restoreAll(); syncBuiltinESMExports(); }
});

test("unsupported Windows startup exits before finding a checkout or initializing state", { skip: process.platform !== "win32", timeout: 15_000 }, () => {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "studio startup é ")));
  try {
    const preload = path.join(root, "elevated-token.mjs");
    writeFileSync(preload, `import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; cp.spawnSync = () => ({ status: 0, signal: null, stdout: JSON.stringify({ user: 'S-1-5-21-123-1001', owner: 'S-1-5-32-544', elevated: true }), stderr: '' }); syncBuiltinESMExports();`);
    const entry = path.resolve(__dirname, "../server/index.ts");
    const result = spawnSync(process.execPath, ["--import", pathToFileURL(require.resolve("tsx")).href, "--import", pathToFileURL(preload).href, entry, "--print"], { cwd: root, encoding: "utf8", windowsHide: true, timeout: 12_000 });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Studio requires an unelevated Windows terminal/);
    assert.equal(result.stdout, "");
    assert.deepEqual(readdirSync(root), ["elevated-token.mjs"]);
  } finally {
    if (path.dirname(root) !== realpathSync(os.tmpdir()) || !path.basename(root).startsWith("studio startup é ")) throw new Error("Unexpected startup fixture directory.");
    rmSync(root, { recursive: true, force: true });
  }
});

function descriptorFixture(use: (file: string, owner: string, sid: string) => void): void {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "studio-descriptor-"))), file = path.join(root, "source.ts");
  try {
    writeFileSync(file, "source\n");
    // The token tests above replace the module's cached SID, so take it from the file.
    const [owner, sid] = /^O:(S-1-[\d-]+)G:S-1-[\d-]+(?=D:)/.exec(captureWindowsSecurityDescriptor(file))!;
    use(file, owner, sid!);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
}

test("a restored Windows descriptor keeps its auto-inherited flag", { skip: process.platform !== "win32", timeout: 30_000 }, () => descriptorFixture((file, owner, sid) => {
  // Files below a user profile usually carry D:AI; most other folders do not.
  for (const dacl of [`D:AI(A;ID;FA;;;${sid})`, `D:PAI(A;;FA;;;${sid})`, `D:(A;ID;FA;;;${sid})`, `D:P(A;;FA;;;${sid})`]) {
    applyWindowsSecurityDescriptor(file, owner + dacl);
    assert.equal(captureWindowsSecurityDescriptor(file), owner + dacl);
  }
}));

test("an owner granted only Modify can still restore a file's Windows descriptor", { skip: process.platform !== "win32", timeout: 30_000 }, () => descriptorFixture((file, owner, sid) => {
  // Modify omits WRITE_OWNER. Owners always hold WRITE_DAC, so the DACL stays replaceable.
  const modify = `${owner}D:P(A;;0x1301bf;;;${sid})`, shared = `${owner}D:P(A;;FR;;;WD)(A;;0x1301bf;;;${sid})`;
  applyWindowsSecurityDescriptor(file, modify);
  applyWindowsSecurityDescriptor(file, shared);
  assert.equal(captureWindowsSecurityDescriptor(file), shared);
  assert.throws(() => applyWindowsSecurityDescriptor(file, shared.replace(`O:${sid}`, "O:SY")), /filesystem permissions/);
  assert.equal(captureWindowsSecurityDescriptor(file), shared, "a refused owner change leaves the file as it was");
}));

test("a file Windows can move but refuses to overwrite is replaced, or left as it was", { skip: process.platform !== "win32", timeout: 30_000 }, async () => {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "studio-refused-"))), at = (name: string) => path.join(root, name);
  // A running program is refused exactly like a file the kernel still holds after a write.
  const program = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32/sort.exe"), original = readFileSync(program);
  copyFileSync(program, at("held.exe"));
  const running = spawn(at("held.exe"), [], { stdio: ["pipe", "ignore", "ignore"], windowsHide: true }), exited = once(running, "exit");
  try {
    await once(running, "spawn");
    writeFileSync(at("new"), "replacement");
    const [owner, sid] = /^O:(S-1-[\d-]+)G:S-1-[\d-]+(?=D:)/.exec(captureWindowsSecurityDescriptor(at("new")))!, descriptor = `${owner}D:P(A;;FA;;;${sid})`;
    applyWindowsSecurityDescriptor(at("new"), descriptor);
    assert.throws(() => renameSync(at("new"), at("held.exe")), { code: "EPERM" });
    assert.equal(replaceOpenWindowsFile(at("missing"), at("held.exe"), at("aside")), false);
    assert.deepEqual(readFileSync(at("held.exe")), original, "a refused replacement leaves the original in place");
    assert.equal(replaceOpenWindowsFile(at("new"), at("held.exe"), at("aside")), true);
    assert.equal(readFileSync(at("held.exe"), "utf8"), "replacement");
    assert.equal(captureWindowsSecurityDescriptor(at("held.exe")), descriptor, "the replacement keeps its own access list");
    assert.equal(running.exitCode, null, "the original stayed in use throughout");
  } finally { running.stdin.end(); await exited; rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test("replacing a file never overrides its read-only attribute or takes a directory's name", { skip: process.platform !== "win32", timeout: 30_000 }, () => {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "studio-readonly-"))), at = (name: string) => path.join(root, name);
  try {
    writeFileSync(at("new"), "replacement");
    writeFileSync(at("readonly"), "original");
    chmodSync(at("readonly"), 0o444);
    mkdirSync(at("directory"));
    writeFileSync(at("directory/kept"), "kept");
    for (const name of ["readonly", "directory"]) assert.equal(replaceOpenWindowsFile(at("new"), at(name), at("aside")), false, name);
    assert.equal(readFileSync(at("readonly"), "utf8"), "original");
    assert.equal(readFileSync(at("directory/kept"), "utf8"), "kept");
    assert.equal(readFileSync(at("new"), "utf8"), "replacement");
    assert.equal(existsSync(at("aside")), false);
  } finally {
    if (existsSync(at("readonly"))) chmodSync(at("readonly"), 0o666);
    rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
