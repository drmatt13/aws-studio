import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, runnerImport } from "vite";

const endpointCatalog = "\0studio-vpc-endpoint-services.js";

// These modules belong to packages without "type": "module", so Vite's native config loader
// (its future default) cannot import them statically. Vite's module runner transforms them
// itself. Load each once, when a hook first needs it.
function lazyModule<T>(file: string): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () => loaded ??= runnerImport<T>(fileURLToPath(new URL(file, import.meta.url))).then(({ module }) => module);
}
const endpointServices = lazyModule<typeof import("../packages/aws-studio/scripts/vpc-endpoint-services.ts")>("../packages/aws-studio/scripts/vpc-endpoint-services.ts");
const mapIcons = lazyModule<typeof import("./src/icons.ts")>("./src/icons.ts");

// The studio's page. The server runs Vite in middleware mode and injects the
// session token into index.html, so `vite dev` on its own is never used.
export default defineConfig({
  base: "/",
  plugins: [tailwindcss(), viteReact(), {
    // Source-only bootstrap peers use CDK at runtime. Keep CDK on the host and
    // deliver the same static catalog as the packaged framework to the browser.
    name: "studio-endpoint-catalog",
    enforce: "pre",
    resolveId(id) {
      if (id === "@repo/framework-generated/vpc-endpoint-services") return endpointCatalog;
    },
    async load(id) {
      if (id !== endpointCatalog) return;
      const { vpcEndpointServicesModule } = await endpointServices();
      const catalog = vpcEndpointServicesModule(fileURLToPath(new URL("../", import.meta.url)));
      return stripTypeScriptTypes(catalog);
    },
  }, {
    name: "studio-map-icon-preloads",
    async transformIndexHtml() {
      const { ICONS, iconUrl } = await mapIcons();
      // Discover the small core catalog in HTML, ahead of the application/module waterfall.
      // The much larger endpoint catalog stays demand-loaded by the scene.
      return (Object.keys(ICONS) as (keyof typeof ICONS)[]).map(key => ({
        tag: "link",
        attrs: { rel: "preload", as: "image", type: "image/svg+xml", href: iconUrl(key), fetchpriority: "high" },
        injectTo: "head-prepend" as const,
      }));
    },
  }],
  // Building the isolated browser gallery must not reload an active Studio draft.
  server: { watch: { ignored: ["**/test/browser/.dist/**"] } },
  build: { outDir: "dist", emptyOutDir: true },
});
