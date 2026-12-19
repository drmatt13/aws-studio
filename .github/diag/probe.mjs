import { spawnSync } from "node:child_process";
import path from "node:path";
const ps = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
const body = `$p=Get-CimInstance -ClassName Win32_Process -Filter 'ProcessId = ${process.pid}'; if ($null -eq $p) { 'null'; exit 0 }; $o=Invoke-CimMethod -InputObject $p -MethodName GetOwnerSid; if ($o.ReturnValue -ne 0) { throw 'Process owner unavailable' }; [ordered]@{ pid=[int]$p.ProcessId; userSid=[string]$o.Sid; currentUserSid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value } | ConvertTo-Json -Compress`;
const plain = `$ErrorActionPreference='Stop'; ${body}`;
const pinned = `$ErrorActionPreference='Stop'; $env:PSModulePath = [IO.Path]::Combine($PSHOME, 'Modules'); ${body}`;
const minimal = { PATH: process.env.PATH, HOME: process.env.HOME, SystemRoot: process.env.SystemRoot, USERPROFILE: process.env.USERPROFILE, TEMP: process.env.TEMP, TMP: process.env.TMP };
const variants = { "full/plain": [process.env, plain], "full/pinned": [process.env, pinned], "minimal/plain": [minimal, plain], "minimal/pinned": [minimal, pinned] };
for (let round = 1; round <= 3; round++) for (const [name, [env, script]] of Object.entries(variants)) {
  const started = performance.now();
  const r = spawnSync(ps, ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], { encoding: "utf8", timeout: 60000, env, windowsHide: true, shell: false });
  console.log(JSON.stringify({ round, name, ms: Math.round(performance.now() - started), status: r.status, signal: r.signal, error: r.error?.message, stdout: r.stdout?.trim().slice(0, 300), stderr: r.stderr?.trim().slice(0, 1500) }));
}
