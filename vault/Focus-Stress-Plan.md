---
title: Focus-Stress Verification Plan
tags: [stability, verification, games]
---

# Focus-stress verification plan

## Automated part (passes on this PC)

`node tools/focus-stress.mjs` launches the release driver, sends 200 named-pipe IPC requests, and asserts:
- 200/200 responses parsed
- `hook_installed == true` and `hook_thread_alive == true`
- `watchdog_restarts == 0`, `dropped_events == 0`
- `MainWindowHandle == 0` (driver never creates a focusable window)
- working set < 10 MB

`node tools/bench-driver.mjs` measures idle RAM over 7.5 s and writes `vault/benchmarks.md`.

`node tools/watchdog-test.mjs` verifies hook-timeout / watchdog recovery against a real hook-thread
teardown: it injects synthetic mouse input to measure callback p99/max, sends the test-only
`simulate_hook_loss` message (accepted only when `HY4FLASH_TEST_HOOK_LOSS=1` is set at startup),
and asserts that the watchdog detects the dead thread, reinstalls hooks within the 50 ms target,
and returns to `callback_p99_us <= 1000` with `dropped_events == 0`. This test exposed and fixed a
real recovery bug: `HOOK_SHARED` was a `OnceLock` that permanently blocked hook reinstallation;
it is now a reinstallable `RwLock<Option<Arc<Shared>>>` cleared on hook-loop exit.

## Manual game part (requires a real game + physical mouse)

1. Start `hy4flash-driver.exe` (or let the config window launch it).
2. Launch a fullscreen/borderless game and confirm the game window stays foreground.
3. Hold an assigned button, alt-tab out and back, press Win key, trigger a UAC prompt, and return to the game.
4. Move continuously for 10 minutes at the mouse's highest polling rate; watch `HookHealthIndicator` in the config window (opened with Alt+Tab, then **closed**, not hidden).
5. Unplug and replug the mouse/receiver while a macro is running.
6. Confirm: zero watchdog restarts, zero stuck keys, zero focus theft, no `msedgewebview2` child process after closing the config window.
7. Record results using `templates/Step-Note.md`.

## Recovery guarantee

If Windows removes `WH_MOUSE_LL` after `LowLevelHooksTimeout`, the watchdog detects the dead hook thread within 1 s and reinstalls within 50 ms, releasing held keys first. Panic hotkey `Ctrl+Alt+Shift+Q` suspends hooks and releases all held keys.
