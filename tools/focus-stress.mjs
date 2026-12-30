#!/usr/bin/env node
/**
 * Focus-stability harness (automated part).
 *
 * Launches the release driver, hammers the named-pipe IPC with 200 requests
 * while verifying hook health and watchdog restarts stay clean, and confirms
 * the driver never creates a foreground window of its own.
 *
 * Manual game focus-stress procedure is in vault/Focus-Stress-Plan.md.
 */
import { spawn, execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const exe = join(root, 'driver', 'target', 'release', 'hy4flash-driver.exe');
const child = spawn(exe, [], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });

const ps = `
$p = Get-Process hy4flash-driver -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $p) { Write-Output 'MISSING'; exit 1 }
$pipe = New-Object System.IO.Pipes.NamedPipeClientStream('.', 'hy4flash', [System.IO.Pipes.PipeDirection]::InOut)
$pipe.Connect(5000)
$writer = New-Object System.IO.StreamWriter($pipe)
$reader = New-Object System.IO.StreamReader($pipe)
$ok = 0
for ($i = 0; $i -lt 200; $i++) {
  $msg = if ($i % 2 -eq 0) { '{"type":"ping"}' } else { '{"type":"get_state"}' }
  $writer.WriteLine($msg)
  $writer.Flush()
  $line = $reader.ReadLine()
  if ($line -and $line.Contains('"type"')) { $ok++ }
}
$writer.WriteLine('{"type":"get_state"}')
$writer.Flush()
$state = $reader.ReadLine()
$pipe.Dispose()
$obj = $state | ConvertFrom-Json
[pscustomobject]@{
  ok = $ok
  hook_installed = $obj.health.hook_installed
  hook_thread_alive = $obj.health.hook_thread_alive
  watchdog_restarts = $obj.health.watchdog_restarts
  dropped_events = $obj.health.dropped_events
  ws_mb = [math]::Round($p.WorkingSet64 / 1MB, 2)
  main_window_handle = $p.MainWindowHandle
} | ConvertTo-Json -Compress
`;

try {
  await new Promise((r) => setTimeout(r, 2000));
  const result = JSON.parse(
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
      encoding: 'utf8',
    }).trim(),
  );
  const pass =
    result.ok === 200 &&
    result.hook_installed &&
    result.hook_thread_alive &&
    result.watchdog_restarts === 0 &&
    result.main_window_handle === 0 &&
    result.ws_mb < 10;
  console.log(`focus/IPC stress: ${pass ? 'PASS' : 'FAIL'} |`, JSON.stringify(result));
  if (!pass) process.exitCode = 1;
} finally {
  child.kill();
}
