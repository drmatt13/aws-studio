# syntax=docker/dockerfile:1-labs@sha256:63e440b412b6acba117974e793b7e7f702e58ee65e044bdff1b8d388ee0d853b
# The Dockerfile syntax frontend is pinned by digest; update it deliberately.
# Keep both Node stages on the same multi-platform digest. Review Node and Docker CLI digest updates together.
#
# The one image every local container runs. Compose Watch synchronizes source
# into it; dependencies, the Prisma client and the framework's generated
# contracts are owned by the image, so a host node_modules cannot shadow them.
FROM docker:28-cli@sha256:625d9431a9f54c5a2bc90f24f0e1c3d55b1349fd857dd85035f98c2c9acbdd4d AS docker-cli

# Dependencies and the framework reach the image separately, so a framework update
# does not reinstall the workspace. /install holds what decides the dependencies: the
# manifest, the lockfile and a stand-in for the framework with only what npm reads.
# /framework holds what the stand-in replaced, once npm's own integrity check has been
# made on the real archive. Both serve the platform workspace and a vendored app.
# Only this stage sees the source bind; each later layer is keyed by one output.
FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS release-inputs
RUN --mount=type=bind,source=.,target=/app node - /app /install /framework <<'EOF'
const fs = require("node:fs"), path = require("node:path");
const { createHash } = require("node:crypto"), { execFileSync, execSync } = require("node:child_process");
const [app, install, framework] = process.argv.slice(2);
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), "utf8"));
const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof content === "object" && !Buffer.isBuffer(content) ? JSON.stringify(content, null, 2) + "\n" : content);
};
const manifest = read("package.json"), lock = read("package-lock.json");
const workspace = "packages/aws-studio", installed = "node_modules/aws-studio";

// npm links each bin during the install and may read its first line, so the stand-in has them.
function standIn(directory, declared) {
  write(path.join(directory, "package.json"), declared);
  for (const bin of Object.values(declared.bin ?? {})) write(path.join(directory, bin), "#!/usr/bin/env node\n");
}

let home, declared;
if (fs.existsSync(path.join(app, workspace, "package.json"))) {
  home = path.join(framework, workspace);
  declared = read(workspace + "/package.json");
  for (const entry of ["package.json", "src", "scripts", "cli", "cdk", "database", "local", "dev"]) {
    fs.cpSync(path.join(app, workspace, entry), path.join(home, entry), { recursive: true });
  }
  standIn(path.join(install, workspace), declared);
} else {
  const pin = manifest.dependencies?.["aws-studio"];
  if (!/^file:vendor\/aws-studio-[A-Za-z0-9.-]+\.tgz$/.test(pin)) throw Error("Expected a vendored aws-studio archive.");
  const file = pin.slice(5), archive = fs.readFileSync(path.join(app, file));
  const { resolved, integrity, ...locked } = lock.packages[installed];
  if (integrity !== "sha512-" + createHash("sha512").update(archive).digest("base64")) {
    throw Error(file + " is not the archive in package-lock.json. Run npm install.");
  }
  home = path.join(framework, installed);
  declared = { name: "aws-studio", ...locked };
  fs.mkdirSync(home, { recursive: true });
  execFileSync("tar", ["-xzf", "-", "--strip-components=1"], { cwd: home, input: archive });
  write(path.join(framework, file), archive);

  // The lockfile's own entry is what npm installs from. npm packs it byte for byte the same each time.
  const packed = path.join(install, path.dirname(file), "package");
  standIn(packed, declared);
  const name = execSync("npm pack --silent --ignore-scripts --pack-destination ..", { cwd: packed, encoding: "utf8" }).trim();
  fs.renameSync(path.join(packed, "..", name), path.join(install, file));
  fs.rmSync(packed, { recursive: true });
  delete lock.packages[installed].integrity;
}
for (const bin of Object.values(declared.bin ?? {})) fs.chmodSync(path.join(home, bin), 0o755);
for (const file of ["package.json", "package-lock.json"]) write(path.join(framework, file), fs.readFileSync(path.join(app, file)));
// The root's Prisma postinstall needs sources that are copied after the install.
delete manifest.scripts?.postinstall;
write(path.join(install, "package.json"), manifest);
write(path.join(install, "package-lock.json"), lock);
EOF

FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54
WORKDIR /workspace
ENV FRAMEWORK_REPOSITORY_ROOT=/workspace

# OpenSSL remains part of the image's existing system toolset; the application
# database runtime is Rust-free. docker and buildx: local-invocation-runner builds
# and runs task and container-Lambda images through the mounted socket, and a
# CLI this recent dispatches `docker build` to the buildx plugin.
# ca-certificates: the slim base ships none and Node brings its own, but buildx
# fetches registry tokens itself, so a base image the daemon has not cached
# fails with "x509: certificate signed by unknown authority" without them.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker-cli /usr/local/libexec/docker/cli-plugins/docker-buildx \
     /usr/local/libexec/docker/cli-plugins/docker-buildx

# Manifests before sources: editing a handler must not reinstall the workspace.
# The glob reaches every depth, so adding a workspace needs no edit here. The
# prepared root manifest and lockfile follow it, never the app's own lockfile:
# that one names the framework archive and would key this layer by its bytes.
COPY --parents .nvmrc ./**/package.json ./
COPY --from=release-inputs /install/ ./
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --no-audit --no-fund

# The framework in place of its stand-in, with the app's own manifest and lockfile.
COPY --from=release-inputs /framework/ ./

# Prisma generation loads the project-owned framework projections through the framework CLI.
COPY packages/framework-generated/src ./packages/framework-generated/src
# Copy database inputs before the remaining application source to keep this layer cacheable.
COPY packages/database/prisma.config.ts ./packages/database/prisma.config.ts
COPY packages/database/prisma ./packages/database/prisma
RUN npm --workspace @repo/database run generate

COPY . .
RUN npm run framework:generate
