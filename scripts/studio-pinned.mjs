import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { platformRoot, readStarterFiles, readStarterSelection } from "./test-project-source.mjs";
import { runStudioChild, studioArguments } from "./studio-bootstrap.mjs";

// A source checkout can be ahead of the published verifier even when both versions
// read the same. Build an ordinary distribution from the pinned starter's archive.
// No host module or archive is selected by the project being opened.
export function studioBuildKey(root) {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--",
    "LICENSE", "package.json", "package-lock.json", "scripts", "packages/aws-studio/cli", "packages/aws-studio/scripts",
    "client-app/package.json", "client-app/index.html", "client-app/launch.mjs", "client-app/vite.config.mts",
    "client-app/public", "client-app/src", "client-app/shared", "client-app/server",
  ], { cwd: root, encoding: "utf8", windowsHide: true });
  const hash = createHash("sha256");
  for (const name of [...new Set(files.split("\0").filter(Boolean))].sort()) {
    if (name.split("/").some(part => part.startsWith(".") || part === "node_modules")) continue;
    if (!name.startsWith("client-app/public/") && !/\.(?:[cm]?[jt]sx?|json|css|html|md|ps1|svg)$/.test(name) && name !== "LICENSE") continue;
    const file = path.join(root, name);
    if (!existsSync(file)) continue;
    if (!lstatSync(file).isFile() || realpathSync(file) !== file) throw new Error(`Unexpected linked Studio input: ${name}`);
    const bytes = readFileSync(file);
    hash.update(JSON.stringify([name, bytes.length])).update(bytes);
  }
  return hash.digest("hex");
}

export function pinnedStudio(root = platformRoot) {
  const key = studioBuildKey(root);
  const cache = path.join(root, ".cache", "studio-pinned"), target = path.join(cache, key);
  const entry = path.join(target, "aws-studio", "scripts", "studio.mjs");
  mkdirSync(cache, { recursive: true });
  if (realpathSync(cache) !== cache) throw new Error("Use a local, unlinked .cache/studio-pinned directory.");
  if (!existsSync(target)) {
    const release = JSON.parse(readFileSync(path.join(root, "scripts/studio-release.json"), "utf8"));
    const name = `aws-studio-${release.frameworkVersion}.tgz`;
    const framework = readStarterFiles(readStarterSelection(root)).find(item => item.relative === "vendor/" + name);
    if (!framework || "sha512-" + createHash("sha512").update(framework.bytes).digest("base64") !== release.frameworkIntegrity) {
      throw new Error("The pinned starter does not contain the exact framework archive in scripts/studio-release.json. Use the matching Studio distribution.");
    }
    const stage = mkdtempSync(path.join(cache, "building-"));
    try {
      const source = path.join(stage, name);
      writeFileSync(source, framework.bytes, { flag: "wx" });
      const options = { cwd: root, stdio: "inherit", windowsHide: true };
      execFileSync(process.execPath, ["--import", "tsx", "scripts/pack-studio.ts", stage, source], options);
      const version = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;
      // GNU tar reads "C:" in an archive path as a remote host, so name the archive relative to its folder.
      execFileSync("tar", ["-xzf", `aws-studio-${version}-distribution.tar.gz`], { ...options, cwd: stage });
      if (studioBuildKey(root) !== key) throw new Error("Studio source changed while building. Run studio:pinned again.");
      if (!existsSync(target)) renameSync(stage, target);
    } finally {
      if (existsSync(stage)) rmSync(stage, { recursive: true, force: true });
    }
  }
  if (!existsSync(entry) || realpathSync(entry) !== entry) throw new Error(`Incomplete pinned Studio installation at ${target}. Move it aside and run studio:pinned again.`);
  return entry;
}

async function main() {
  try {
    const args = studioArguments(process.argv.slice(2), process.env.INIT_CWD || process.cwd());
    const launcher = pinnedStudio();
    process.exitCode = await runStudioChild(process.execPath, [launcher, ...args], {
      cwd: path.resolve(path.dirname(launcher), ".."), stdio: "inherit",
    });
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
