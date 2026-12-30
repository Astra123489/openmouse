#!/usr/bin/env node
/**
 * Hook timeout / watchdog recovery harness (Phase 5.3).
 *
 * Launches the release driver with HY4FLASH_TEST_HOOK_LOSS=1, injects real
 * synthetic mouse input to measure hook callback latency, then asks the driver
 * to cleanly tear down its hook thread (WM_QUIT). Verifies the watchdog
 * detects the loss and reinstalls hooks within the 50 ms reinstall target,
 * and that callbacks stay within the 1000 us Stability-Contract budget
 * after recovery.
 *
 * The simulate_hook_loss IPC message is rejected unless the test env var is
 * set at driver startup, so this recovery path cannot be triggered in normal
 * use.
 */
import { spawn, execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const exe = join(root, 'driver', 'target', 'release', 'hy4flash-driver.exe');

const child = spawn(exe, [], {
  cwd: root,
  env: { ...process.env, HY4FLASH_TEST_HOOK_LOSS: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let stderr = '';
child.stderr.on('data', (chunk) => {
  stderr += chunk.toString();
});

const psPrelude = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Hy4Input {
  [DllImport("user32.dll")]
  public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
}
'@
function Get-State {
  $pipe = New-Object System.IO.Pipes.NamedPipeClientStream('.', 'hy4flash', [System.IO.Pipes.PipeDirection]::InOut)
  $pipe.Connect(5000)
  $writer = New-Object System.IO.StreamWriter($pipe)
  $reader = New-Object System.IO.StreamReader($pipe)
  $writer.WriteLine('{"type":"get_state"}')
  $writer.Flush()
  $line = $reader.ReadLine()
  $pipe.Dispose()
  return ($line | ConvertFrom-Json)
}
function Send-Message([string]$msg) {
  $pipe = New-Object System.IO.Pipes.NamedPipeClientStream('.', 'hy4flash', [System.IO.Pipes.PipeDirection]::InOut)
  $pipe.Connect(5000)
  $writer = New-Object System.IO.StreamWriter($pipe)
  $reader = New-Object System.IO.StreamReader($pipe)
  $writer.WriteLine($msg)
  $writer.Flush()
  $line = $reader.ReadLine()
  $pipe.Dispose()
  return ($line | ConvertFrom-Json)
}
function Inject-Moves([int]$count) {
  for ($i = 0; $i -lt $count; $i++) {
    [Hy4Input]::mouse_event(0x0001, 1, 0, 0, [UIntPtr]::Zero)
  }
}
`;

const prePs = `${psPrelude}
Inject-Moves 120
Start-Sleep -Milliseconds 250
$s = Get-State
[pscustomobject]@{
  p99 = $s.health.callback_p99_us
  max = $s.health.callback_max_us
  alive = $s.health.hook_thread_alive
  installed = $s.health.hook_installed
  restarts = $s.health.watchdog_restarts
} | ConvertTo-Json -Compress
`;

const triggerPs = `${psPrelude}
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$r = Send-Message '{"type":"simulate_hook_loss"}'
$deadline = (Get-Date).AddSeconds(6)
$recovered = $false
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 100
  $s = Get-State
  if ($s.health.watchdog_restarts -ge 1 -and $s.health.hook_thread_alive -and $s.health.hook_installed) {
    $recovered = $true
    break
  }
}
$sw.Stop()
[pscustomobject]@{
  recovered = $recovered
  detect_ms = [int]$sw.ElapsedMilliseconds
  restarts = (Get-State).health.watchdog_restarts
} | ConvertTo-Json -Compress
`;

const postPs = `${psPrelude}
Inject-Moves 120
Start-Sleep -Milliseconds 250
$s = Get-State
[pscustomobject]@{
  p99 = $s.health.callback_p99_us
  max = $s.health.callback_max_us
  alive = $s.health.hook_thread_alive
  installed = $s.health.hook_installed
  restarts = $s.health.watchdog_restarts
  dropped = $s.health.dropped_events
} | ConvertTo-Json -Compress
`;

const runPs = (script) =>
  JSON.parse(
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
    }).trim(),
  );

try {
  await new Promise((r) => setTimeout(r, 2000));
  const pre = runPs(prePs);
  const trigger = runPs(triggerPs);
  const post = runPs(postPs);

  // execFileSync blocks the Node event loop, so let queued stderr chunks drain.
  await new Promise((r) => setTimeout(r, 50));
  const reinstallMatch = stderr.match(/watchdog reinstalled hooks in (\d+) ms/);
  const reinstallMs = reinstallMatch ? Number(reinstallMatch[1]) : null;

  const pass =
    pre.alive &&
    pre.installed &&
    pre.p99 !== null &&
    pre.p99 <= 1000 &&
    trigger.recovered &&
    post.alive &&
    post.installed &&
    post.restarts === 1 &&
    post.dropped === 0 &&
    post.p99 !== null &&
    post.p99 <= 1000 &&
    reinstallMs !== null &&
    reinstallMs <= 50;

  const report = {
    pre_p99_us: pre.p99,
    pre_max_us: pre.max,
    recovered: trigger.recovered,
    detection_ms: trigger.detect_ms,
    reinstall_ms: reinstallMs,
    post_p99_us: post.p99,
    post_max_us: post.max,
    watchdog_restarts: post.restarts,
    dropped_events: post.dropped,
  };
  console.log(`watchdog recovery: ${pass ? 'PASS' : 'FAIL'} |`, JSON.stringify(report));
  if (!pass) {
    console.error('driver stderr:', stderr.trim());
    process.exitCode = 1;
  }
} finally {
  child.kill();
}
