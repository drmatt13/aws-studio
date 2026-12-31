import assert from "./support/assert";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";

const studio = path.resolve(__dirname, "..");

// A separate process keeps this test's own tsx resolver from hiding an import that
// Vite's native config loader rejects.
function load(loader: "bundle" | "native", node: readonly string[]): { readonly warnings: readonly string[]; readonly preloads: number; readonly catalog: string } {
  const script = `
    import { loadConfigFromFile } from "vite";
    const warnings = [];
    const warn = message => { warnings.push(message); };
    const logger = { info() {}, warn, warnOnce: warn, error: warn, clearScreen() {}, hasErrorLogged: () => false, hasWarned: false };
    const { config } = await loadConfigFromFile({ command: "build", mode: "production" }, "vite.config.mts", process.cwd(), undefined, logger, ${JSON.stringify(loader)});
    const plugin = name => config.plugins.find(item => item?.name === name);
    const endpoints = plugin("studio-endpoint-catalog");
    const catalog = await endpoints.load(endpoints.resolveId("@repo/framework-generated/vpc-endpoint-services"));
    const preloads = await plugin("studio-map-icon-preloads").transformIndexHtml();
    process.stdout.write(JSON.stringify({ warnings, preloads: preloads.length, catalog }));
  `;
  const { VITE_CONFIG_NATIVE_IGNORE_WARNING: _ignored, NODE_OPTIONS: _options, ...env } = process.env;
  const run = spawnSync(process.execPath, [...node, "--input-type=module", "--eval", script], { cwd: studio, env, encoding: "utf8", windowsHide: true });
  assert.equal(run.status, 0, run.stderr);
  // Node reports a module whose package names no type here, not through Vite's logger.
  assert.doesNotMatch(run.stderr, /MODULE_TYPELESS_PACKAGE_JSON/);
  return JSON.parse(run.stdout);
}

for (const [name, loader, node] of [
  ["the Studio server, which runs through tsx", "bundle", ["--import", "tsx"]],
  ["vite build", "bundle", []],
  ["Vite's native config loader", "native", []],
] as const) {
  test(`Studio's Vite config loads without warnings in ${name}`, () => {
    const { warnings, preloads, catalog } = load(loader, node);
    assert.deepEqual(warnings, []);
    assert.ok(preloads > 0, "The page preloads the core icon catalog.");
    assert.match(catalog, /INTERFACE_ENDPOINT_SERVICES = \[\n {2}"/);
  });
}
