import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, execSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

const dockerfile = readFileSync(path.resolve(__dirname, "../dev/Dockerfile"), "utf8").replaceAll("\r\n", "\n");
const pin = "vendor/aws-studio-1.1.0.tgz";
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

function write(root: string, files: Record<string, string | Buffer>): string {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), content);
  }
  return root;
}
function contents(root: string): Record<string, string> {
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => {
    const file = path.join(entry.parentPath, entry.name);
    return [path.relative(root, file).replaceAll("\\", "/"), createHash("sha256").update(readFileSync(file)).digest("hex")];
  }).sort());
}
function temporary(t: TestContext): string {
  const directory = mkdtempSync(path.join(os.tmpdir(), "development image "));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}
/** An app whose vendored framework prints `says`. */
function vendoredApp(t: TestContext, says: string, dependencies: Record<string, string> = {}): string {
  const locked = { version: "1.1.0", dependencies, bin: { "aws-studio": "cli/aws-studio.cjs" } };
  const source = write(temporary(t), {
    "package/package.json": json({ name: "aws-studio", ...locked, exports: { [`./${says}`]: "./src/index.ts" } }),
    "package/cli/aws-studio.cjs": `#!/usr/bin/env node\nconsole.log(${JSON.stringify(says)});\n`,
    "package/src/index.ts": `export default ${JSON.stringify(says)};\n`,
  });
  const archive = execFileSync("tar", ["-czf", "-", "package"], { cwd: source });
  const manifest = { name: "app", version: "1.0.0", dependencies: { "aws-studio": `file:${pin}` } };
  return write(temporary(t), {
    "package.json": json({ ...manifest, private: true, scripts: { postinstall: "node -e process.exit(9)", hello: "aws-studio" } }),
    "package-lock.json": json({
      name: "app", version: "1.0.0", lockfileVersion: 3, requires: true,
      packages: {
        "": manifest,
        "node_modules/aws-studio": {
          ...locked, resolved: `file:${pin}`, integrity: "sha512-" + createHash("sha512").update(archive).digest("base64"),
        },
      },
    }),
    [pin]: archive,
  });
}
/** Run the image's own preparation stage: `install` keys the dependency layer, `framework` follows it. */
function prepare(t: TestContext, app: string) {
  const script = /\bnode - \/app \/install \/framework <<'EOF'\n([\s\S]*?)\nEOF\n/.exec(dockerfile)?.[1];
  assert.ok(script, "the image prepares its dependency inputs apart from the framework");
  const output = temporary(t), install = path.join(output, "install"), framework = path.join(output, "framework");
  const result = spawnSync(process.execPath, ["-", app, install, framework], { cwd: output, input: script, encoding: "utf8" });
  return { install, framework, status: result.status, stderr: result.stderr };
}

test("a framework update reuses the development image's installed dependencies", t => {
  const before = prepare(t, vendoredApp(t, "before")), app = vendoredApp(t, "after"), after = prepare(t, app);
  assert.equal(after.status, 0, after.stderr);
  assert.deepEqual(contents(after.install), contents(before.install));
  assert.notDeepEqual(contents(after.framework), contents(before.framework));

  execSync("npm ci --offline --no-audit --no-fund --silent", { cwd: after.install });
  cpSync(after.framework, after.install, { recursive: true });
  assert.equal(execSync("npm run --silent hello", { cwd: after.install, encoding: "utf8" }).trim(), "after");
  const installed = contents(after.install);
  for (const [name, digest] of Object.entries(contents(app))) assert.equal(installed[name], digest, `${name} is the app's own`);
  assert.ok(installed["node_modules/aws-studio/src/index.ts"]);
});

test("a framework with other dependencies installs them again", t => {
  const before = prepare(t, vendoredApp(t, "same")), after = prepare(t, vendoredApp(t, "same", { zod: "^4.4.3" }));
  assert.equal(after.status, 0, after.stderr);
  assert.notDeepEqual(contents(after.install), contents(before.install));
});

test("the development image refuses a framework archive its lockfile does not name", t => {
  const app = vendoredApp(t, "expected");
  cpSync(path.join(vendoredApp(t, "other"), pin), path.join(app, pin));
  const result = prepare(t, app);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /vendor\/aws-studio-1\.1\.0\.tgz is not the archive in package-lock\.json/);
});

test("a platform workspace installs its dependencies without the framework source", t => {
  const folders = ["src", "scripts", "cli", "cdk", "database", "local", "dev"];
  const app = write(temporary(t), {
    "package.json": json({ name: "platform", workspaces: ["packages/*"] }),
    "package-lock.json": json({ name: "platform", lockfileVersion: 3, packages: {} }),
    "packages/aws-studio/package.json": json({ name: "aws-studio", bin: { "aws-studio": "./cli/aws-studio.cjs" } }),
    ...Object.fromEntries(folders.map(folder => [`packages/aws-studio/${folder}/index.ts`, "export {};\n"])),
    "packages/aws-studio/cli/aws-studio.cjs": "console.log(1);\n",
  });
  const { install, framework, status, stderr } = prepare(t, app);
  assert.equal(status, 0, stderr);
  assert.deepEqual(Object.keys(contents(install)), [
    "package-lock.json", "package.json", "packages/aws-studio/cli/aws-studio.cjs", "packages/aws-studio/package.json",
  ]);
  assert.deepEqual(contents(framework), contents(app));
});
