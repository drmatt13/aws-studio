import { spawn, type ChildProcess } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { WINDOWS_JOB } from "aws-studio/cli/owned-process.cjs";
import { assertWindowsPrivatePaths, ensureWindowsPrivateDirectory } from "aws-studio/cli/windows-security";
import { start as startShipped, TETHER, type CommandSpec } from "aws-studio/source/process";

/**
 * The shipped Windows supervisor, compiled once.
 *
 * windows-job.ps1 compiles its own C# before every command, which costs about half a second and a
 * PowerShell process for as long as the command runs. This compiles that same source into a private
 * directory of this user and starts it directly. It is only ever an optimization: until the program is
 * compiled and has supervised a real command, and whenever it cannot be used, `start` answers undefined
 * and the caller uses the shipped supervisor.
 */

const PROGRAM = "supervisor.exe";
const PROOF = "supervisor.json";
/** The class inside windows-job.ps1 stays the single source; only this entry point is added. */
const ENTRY = `
public static class StudioWindowsLauncher {
  public static int Main(string[] arguments) {
    try {
      string[] rest = new string[arguments.Length - 2];
      System.Array.Copy(arguments, 2, rest, 0, rest.Length);
      return StudioWindowsJob.Run(arguments[1], rest, int.Parse(arguments[0]), new System.Collections.Hashtable());
    } catch {
      System.Console.Error.WriteLine("The Windows process job could not start or supervise its command. Inspect the operation before retrying.");
      return 127;
    }
  }
}
`;

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");

function programSource(): string {
  const source = /\$sourceCode = @'\r?\n([\s\S]*?)\r?\n'@/.exec(readFileSync(WINDOWS_JOB, "utf8"))?.[1];
  if (!source) throw new Error("The shipped Windows supervisor has no program source.");
  return source + ENTRY;
}

function installedCompiler(): string | undefined {
  const framework = path.join(process.env.SystemRoot ?? "C:\\Windows", "Microsoft.NET");
  return ["Framework64", "Framework"].map(name => path.join(framework, name, "v4.0.30319", "csc.exe")).find(file => existsSync(file));
}

interface Identity { readonly file: string; readonly size: number; readonly mtimeMs: number; readonly ino: number }
function identify(file: string): Identity {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1) throw new Error("The compiled supervisor is not a regular file.");
  return { file, size: stat.size, mtimeMs: stat.mtimeMs, ino: stat.ino };
}

export class WindowsLauncher {
  private program?: Identity;
  private preparing?: Promise<boolean>;

  constructor(private readonly directory: string, private readonly compiler = installedCompiler()) {}

  /** This user's launcher, shared by every checkout and reused by later Studio processes. */
  static forUser(env: NodeJS.ProcessEnv = process.env): WindowsLauncher | undefined {
    return process.platform === "win32" && env.LOCALAPPDATA && path.isAbsolute(env.LOCALAPPDATA)
      ? new WindowsLauncher(path.join(env.LOCALAPPDATA, "aws-studio", "supervisor")) : undefined;
  }

  /** Adopts or compiles the program once per process. Never throws: false means the shipped supervisor stays in use. */
  prepare(): Promise<boolean> {
    return this.preparing ??= (async () => {
      try {
        const source = programSource();
        const home = path.join(this.directory, sha256(source).slice(0, 32));
        if (!existsSync(home)) await this.compile(home, source);
        this.program = this.verified(home);
        return true;
      } catch { return false; }
    })();
  }

  /** The supervised command, or undefined when the shipped supervisor must run it. */
  start(spec: CommandSpec): ChildProcess | undefined {
    if (!spec.tethered || spec.file !== process.execPath || spec.args[0] !== TETHER) return undefined;
    if (!this.program) { void this.prepare(); return undefined; }
    try {
      const current = identify(this.program.file);
      if (current.size !== this.program.size || current.mtimeMs !== this.program.mtimeMs || current.ino !== this.program.ino) throw new Error("The compiled supervisor changed.");
    } catch { this.program = undefined; return undefined; }
    const input = spec.args[1] === "--forward-input";
    const child = spawn(this.program.file, [String(process.pid), ...spec.args.slice(input ? 2 : 1)], {
      cwd: spec.cwd, env: spec.env, shell: false, windowsHide: true, stdio: [input ? "pipe" : "ignore", "pipe", "pipe"],
    });
    // Security software can refuse a program compiled on this machine. A missing working directory is the command's own problem.
    child.once("error", () => { if (existsSync(spec.cwd)) this.program = undefined; });
    return child;
  }

  /** Only this user can write the directory; the recorded digest also refuses a damaged program. */
  private verified(home: string): Identity {
    const file = path.join(home, PROGRAM), proof = path.join(home, PROOF);
    assertWindowsPrivatePaths([this.directory, home, file, proof]);
    const program = identify(file);
    if (JSON.parse(readFileSync(proof, "utf8")).sha256 !== sha256(readFileSync(file))) throw new Error("The compiled supervisor does not match its record.");
    return program;
  }

  private async compile(home: string, source: string): Promise<void> {
    if (!this.compiler || !existsSync(this.compiler)) throw new Error("The .NET compiler is not installed.");
    ensureWindowsPrivateDirectory(this.directory);
    const staging = path.join(this.directory, `new-${randomUUID()}`);
    mkdirSync(staging);
    try {
      const code = path.join(staging, "supervisor.cs"), program = path.join(staging, PROGRAM);
      writeFileSync(code, source, { flag: "wx" });
      const compiled = await outcome(startShipped(supervised(this.compiler, ["/nologo", "/target:exe", "/optimize+", `/out:${program}`, code], staging)));
      if (compiled.code !== 0) throw new Error("The supervisor did not compile.");
      // The program must supervise a real command before anything depends on it.
      const phrase = 'ready "λ" \\';
      const proved = await outcome(spawn(program, [String(process.pid), process.execPath, "-e", "process.stdout.write(process.argv[1]);process.exit(23)", phrase],
        { cwd: staging, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }));
      if (proved.code !== 23 || proved.stdout !== phrase) throw new Error("The compiled supervisor did not run its test command.");
      writeFileSync(path.join(staging, PROOF), JSON.stringify({ sha256: sha256(readFileSync(program)) }), { flag: "wx" });
      rmSync(code);
      await publish(staging, home);
    } finally {
      // Ours alone: a fresh random name inside this user's private directory.
      rmSync(staging, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
  }
}

/** Another Studio may publish the same program first; antivirus scans can briefly hold a new one. */
async function publish(staging: string, home: string): Promise<void> {
  for (let attempt = 1; !existsSync(home); attempt++) {
    try { renameSync(staging, home); } catch (error) { if (attempt === 20) throw error; await delay(100); }
  }
}

function supervised(file: string, args: readonly string[], directory: string): CommandSpec {
  return { file: process.execPath, args: [TETHER, file, ...args], cwd: directory, tethered: true, display: path.basename(file),
    env: { ...process.env, TEMP: directory, TMP: directory } };
}

function outcome(child: ChildProcess): Promise<{ readonly code: number | null; readonly stdout: string }> {
  return new Promise(resolve => {
    let stdout = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), 20_000);
    child.stdout?.on("data", chunk => { stdout += chunk; });
    child.stderr?.resume();
    child.once("error", () => { clearTimeout(timer); resolve({ code: null, stdout }); });
    child.once("close", code => { clearTimeout(timer); resolve({ code, stdout }); });
  });
}
