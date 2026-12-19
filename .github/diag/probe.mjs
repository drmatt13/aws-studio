import { spawnSync } from "node:child_process";
import path from "node:path";
const ps = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
const script = `$ErrorActionPreference='Stop'; $p=Get-CimInstance -ClassName Win32_Process -Filter 'ProcessId = ${process.pid}'; if ($null -eq $p) { 'null'; exit 0 }; $o=Invoke-CimMethod -InputObject $p -MethodName GetOwnerSid; if ($o.ReturnValue -ne 0) { throw 'Process owner unavailable' }; [ordered]@{ pid=[int]$p.ProcessId; userSid=[string]$o.Sid; currentUserSid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value } | ConvertTo-Json -Compress`;
const minimal = { PATH: process.env.PATH, HOME: process.env.HOME, SystemRoot: process.env.SystemRoot, USERPROFILE: process.env.USERPROFILE, TEMP: process.env.TEMP, TMP: process.env.TMP };
const variants = {
  full: process.env,
  minimal,
  "minimal+windir": { ...minimal, windir: process.env.windir },
  "minimal+PSModulePath": { ...minimal, PSModulePath: process.env.PSModulePath },
  "minimal+LOCALAPPDATA+APPDATA": { ...minimal, LOCALAPPDATA: process.env.LOCALAPPDATA, APPDATA: process.env.APPDATA },
  "minimal+ProgramFiles+SystemDrive": { ...minimal, ProgramFiles: process.env.ProgramFiles, SystemDrive: process.env.SystemDrive, ComSpec: process.env.ComSpec, PATHEXT: process.env.PATHEXT },
};
for (let round = 1; round <= 2; round++) for (const [name, env] of Object.entries(variants)) {
  const started = performance.now();
  const r = spawnSync(ps, ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], { encoding: "utf8", timeout: 60000, env, windowsHide: true, shell: false });
  console.log(JSON.stringify({ round, name, ms: Math.round(performance.now() - started), status: r.status, signal: r.signal, error: r.error?.message, stdout: r.stdout?.trim().slice(0, 300), stderr: r.stderr?.trim().slice(0, 1500) }));
}
