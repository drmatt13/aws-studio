import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { request } from "node:http";
import path from "node:path";
import type { CommandResult, CommandSpec, Runner } from "./process";

/**
 * Docker's read-only questions, answered without starting a program for each.
 *
 * Observing the local runtime asks Docker about ten things every few seconds. The engine answers in
 * milliseconds over the local socket the CLI itself uses, so the questions Studio asks are sent there
 * and returned as the CLI prints them. Facts that change only with an installation or a file are kept
 * until they can have changed. Every other command, a remote engine, and any answer that is not a plain
 * success go to the CLI, which stays the authority on what went wrong.
 */

/** The engine is local, so a slower answer means it is starting or stopping; the CLI explains that. */
const ENGINE_TIMEOUT_MS = 3000;
/** Installed tools: `docker compose` and Docker Desktop do not change under a running Studio. */
const INSTALLATION_MS = 10 * 60_000;
/** Bounds a Compose file Studio does not know is included. */
const COMPOSE_MS = 30_000;

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const printed = (stdout: string): CommandResult => ({ code: 0, stdout, stderr: "" });

interface EngineContainer { readonly Id: string; readonly Names?: readonly string[]; readonly State: string; readonly Status: string;
  readonly Labels?: Readonly<Record<string, string>> | null;
  readonly Ports?: readonly { readonly IP?: string; readonly PrivatePort: number; readonly PublicPort?: number; readonly Type: string }[] }
interface EngineInspection { readonly Id: string; readonly Config: { readonly Labels?: Readonly<Record<string, string>> | null }; readonly State: { readonly StartedAt: string; readonly FinishedAt: string } }

/** `docker ps --format {{json .}}`, for the columns Studio reads. */
function listRow(container: EngineContainer): string {
  const ports = (container.Ports ?? []).map(port => port.PublicPort
    ? `${port.IP?.includes(":") ? `[${port.IP}]` : port.IP}:${port.PublicPort}->${port.PrivatePort}/${port.Type}` : `${port.PrivatePort}/${port.Type}`);
  return JSON.stringify({ ID: container.Id.slice(0, 12), Names: (container.Names ?? []).map(name => name.replace(/^\//, "")).join(","),
    State: container.State, Status: container.Status, Ports: [...new Set(ports)].join(", "),
    Labels: Object.entries(container.Labels ?? {}).map(([key, value]) => `${key}=${value}`).join(",") });
}

/** The exact inspection formats Studio asks for, and nothing else. */
const INSPECTIONS: Readonly<Record<string, (container: EngineInspection) => string>> = {
  "{{json .Config.Labels}}": container => JSON.stringify(container.Config.Labels ?? {}),
  "{{.Id}}|{{.State.StartedAt}}": container => `${container.Id}|${container.State.StartedAt}`,
  '{"id":{{json .Id}},"startedAt":{{json .State.StartedAt}},"finishedAt":{{json .State.FinishedAt}}}':
    container => JSON.stringify({ id: container.Id, startedAt: container.State.StartedAt, finishedAt: container.State.FinishedAt }),
};

/** The Node socket path of a local engine; undefined for one reached over a network. */
function localSocket(endpoint: string): string | undefined {
  const pipe = /^npipe:\/\/(\/\/\.\/pipe\/[^/]+)$/.exec(endpoint)?.[1];
  return pipe ?? /^unix:\/\/(\/.+)$/.exec(endpoint)?.[1];
}

function ask(socketPath: string, route: string, timeout: number): Promise<any> {
  return new Promise((resolve, reject) => {
    const outgoing = request({ socketPath, path: route, headers: { host: "docker" }, agent: false, signal: AbortSignal.timeout(timeout) }, response => {
      const chunks: Buffer[] = [];
      response.on("data", chunk => chunks.push(chunk)).on("error", reject).on("end", () => {
        if (response.statusCode !== 200) { reject(new Error(`Docker answered ${response.statusCode}.`)); return; }
        try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch (error) { reject(error); }
      });
    });
    outgoing.on("error", reject).end();
  });
}

function stamp(file: string): string {
  try { const stat = statSync(file); return `${file}|${stat.size}|${stat.mtimeMs}`; } catch { return `${file}|missing`; }
}

/** Everything a checkout's own Compose model is read from: its files, their settings and the environment. */
function composeInputs(spec: CommandSpec): string {
  const authored = readdirSync(spec.cwd).filter(name => /^(?:docker-)?compose.*\.ya?ml$/.test(name) || name === ".env");
  const named = spec.args.filter((_value, index) => ["-f", "--file"].includes(spec.args[index - 1] ?? ""));
  return digest([spec.args, spec.cwd, Object.entries(spec.env).sort(([a], [b]) => a < b ? -1 : 1),
    [...authored, "node_modules/aws-studio/dev/compose.yml", ...named].map(file => stamp(path.resolve(spec.cwd, file)))]);
}

const isComposeModel = (args: readonly string[]) => args[0] === "compose" && args.slice(-3).join(" ") === "config --format json";
const INSTALLATION: ReadonlySet<string> = new Set(["context show", "compose version --short", "desktop version", "compose watch --help"]);

/** Wraps the ordinary runner. A simulated Docker is a script run by Node, so it is never bypassed. */
export function fastDockerReads(run: Runner): Runner {
  const remembered = new Map<string, { readonly key: string; readonly until: number; readonly result: CommandResult }>();
  const engines = new Map<string, Promise<string | undefined>>();

  const remember = async (name: string, key: string, milliseconds: number, read: () => Promise<CommandResult>) => {
    const known = remembered.get(name);
    if (known?.key === key && Date.now() < known.until) return known.result;
    const result = await read();
    if (result.code === 0) remembered.set(name, { key, until: Date.now() + milliseconds, result }); else remembered.delete(name);
    return result;
  };

  /** What selects an engine: the environment, then the context saved in Docker's own settings. */
  const selection = (env: NodeJS.ProcessEnv): string => {
    const settings = path.join(env.DOCKER_CONFIG ?? path.join((process.platform === "win32" ? env.USERPROFILE : env.HOME) ?? "", ".docker"), "config.json");
    let saved: unknown;
    // Only the context's name is kept: the same file can hold registry credentials.
    try { saved = JSON.parse(readFileSync(settings, "utf8")).currentContext; } catch { /* Docker then uses its default. */ }
    return JSON.stringify([settings, saved, env.DOCKER_HOST, env.DOCKER_CONTEXT]);
  };
  const socket = (spec: CommandSpec, key: string): Promise<string | undefined> => {
    let found = engines.get(key);
    if (!found) {
      found = run({ ...spec, args: ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], display: "docker context inspect" }, { timeoutMs: 10_000 }).then(result => {
        if (result.code !== 0) { engines.delete(key); return undefined; }
        return localSocket(result.stdout.trim());
      });
      engines.set(key, found);
    }
    return found;
  };

  const fromEngine = async (socketPath: string, args: readonly string[], timeout: number): Promise<CommandResult | undefined> => {
    if (args.join(" ") === "version --format {{json .}}") {
      const { Version, Os, Platform } = await ask(socketPath, "/version", timeout);
      return Version ? printed(JSON.stringify({ Server: { Version, Os, Platform } })) : undefined;
    }
    if (args[0] === "ps") {
      const label = args[3]!.slice("label=".length);
      const listed: EngineContainer[] = await ask(socketPath, `/containers/json?all=1&filters=${encodeURIComponent(JSON.stringify({ label: [label] }))}`, timeout);
      return printed(listed.map(listRow).join("\n"));
    }
    const print = INSPECTIONS[args[2]!]!;
    const found = await Promise.all(args.slice(3).map(id => ask(socketPath, `/containers/${encodeURIComponent(id)}/json`, timeout) as Promise<EngineInspection>));
    return printed(found.map(print).join("\n"));
  };
  const known = (args: readonly string[]) => args.join(" ") === "version --format {{json .}}"
    || args[0] === "ps" && args.length === 6 && args[1] === "-a" && args[2] === "--filter" && args[3]!.startsWith("label=") && args[4] === "--format" && args[5] === "{{json .}}"
    || args[0] === "inspect" && args[1] === "--format" && args.length > 3 && Object.hasOwn(INSPECTIONS, args[2]!);

  return async (spec, options) => {
    if (spec.file !== "docker" || options?.inputLine !== undefined) return run(spec, options);
    const command = spec.args.join(" ");
    if (INSTALLATION.has(command)) return remember(command, selection(spec.env), INSTALLATION_MS, () => run(spec, options));
    if (isComposeModel(spec.args)) {
      let inputs: string;
      try { inputs = composeInputs(spec); } catch { return run(spec, options); }
      return remember("compose model", inputs, COMPOSE_MS, () => run(spec, options));
    }
    if (!known(spec.args)) return run(spec, options);
    try {
      const found = await socket(spec, selection(spec.env));
      const answer = found && await fromEngine(found, spec.args, Math.min(options?.timeoutMs ?? ENGINE_TIMEOUT_MS, ENGINE_TIMEOUT_MS));
      if (answer) return answer;
    } catch { /* The CLI reports the reason. */ }
    return run(spec, options);
  };
}
