---
title: Stability Contract - Zero Focus Loss
tags: [stability, windows, hook, contract]
---

# Stability contract

Non-negotiable rules for every commit on `HY-4.1-Flash`. The driver must never lose focus, drop the input hook, or stutter during a game.

## Windows hook rules (`WH_MOUSE_LL` / `WH_KEYBOARD_LL`)

1. **Callback budget:** p99 < 100 µs, hard cap < 1 ms. Windows removes a low-level hook after `LowLevelHooksTimeout` (~300 ms default). No file I/O, no process spawn, no HID round-trip, no blocking channel send, and no uncontended-lock waits inside the callback.
2. **Lock discipline:** use `try_read` / `try_write` on `RwLock` with immediate pass-through fallback. Never block the hook thread waiting on the UI or device backend.
3. **Hot path allocation:** pre-allocate the job queue; no `String`/`Vec` allocation on mouse move events. Only button/wheel events enter the mapping path.
4. **Single dedicated thread:** hook installation and `GetMessageW` loop live on one named thread (`hy4-hook`), separate from the worker, HID, and IPC threads.
5. **Watchdog:** a separate thread verifies hook state every 1 s. If Windows removed the hook or the hook thread stopped pumping, reinstall within 50 ms, release held keys, and record a `watchdog_restart` event.
6. **Identity fast-path:** when a control maps to its own native mouse button, pass through without `SendInput` so games reading raw input see the physical event.

## Focus rules

1. The driver **never** calls `SetForegroundWindow`, `BringWindowToTop`, `AttachThreadInput`, or `ShowWindow(hwnd, SW_SHOW)`.
2. The radial wheel overlay uses `SW_SHOWNOACTIVATE` with `WS_EX_NOACTIVATE | WS_EX_TOPMOST | WS_EX_LAYERED`, and `SetWindowLongPtrW(GWL_EXSTYLE)` to keep it focus-free.
3. Any subprocess (optional Python script) is spawned with `CREATE_NO_WINDOW` and `DETACHED_PROCESS` where safe; no console flash.
4. The config UI window is closed (WebView2 process terminated) during gameplay; it never auto-raises on device events, hook restarts, or profile switches. Notifications are tray/toast without activation.
5. Foreground window detection uses `GetForegroundWindow` + `GetWindowThreadProcessId` read-only polling on a low-priority thread (no window activation).

## RAM budget

| Component | Idle working set |
| --- | ---: |
| Resident driver (hook + HID + registry + IPC + tray) | **3–8 MB** (hard cap < 10 MB) |
| Peak during macro playback | < 20 MB |
| Config UI window (only while explicitly open) | ~44–80 MB (WebView2) |
| Config UI when closed | **0 MB** (WebView2 destroyed) |
| Bundled Python runtime | 0 MB (removed) |

### Mandatory destroy-on-close rule

The current UniHub uses `window.hide()` for `close_to_tray`, which keeps WebView2 alive and wastes ~40–60 MB while the window is closed. HY 4.1 Flash forbids that:

1. The resident driver owns the tray icon and all input/device state; it never requires a WebView2 window to exist.
2. Closing the config window **destroys** the Tauri window and its WebView2 (`window.destroy()`), not `window.hide()`. Opening it again creates a fresh window and reconnects over the named pipe.
3. No background webview, hidden window or JS timer may remain after close. Verify with `Get-Process` that no `WebView2` / `msedgewebview2` child process remains for this app after ~10 s.
4. The driver's closed-window working set must stay in the 3–8 MB range over a 1-hour idle soak.

## Failure containment

- UI crash must not affect the driver: separate processes, named-pipe IPC with heartbeat and timeout.
- Device disconnect must not affect the hook: HID backend errors are isolated per device; hook keeps running.
- Unhandled panic in any worker thread is caught by a supervisor that logs and restarts only that worker.
- Panic hotkey (Ctrl+Alt+Shift+Q) suspends hooks and releases all held keys, matching UniHub's existing safety latch.

## Verification gates (Phase 5)

- [ ] 1-hour idle RAM plateau < 10 MB, no handle growth
- [ ] 8 kHz polling + continuous movement: hook callback p99 < 100 µs, zero watchdog restarts
- [ ] Fullscreen game alt-tab / Win-key / UAC prompt: zero focus theft, zero hook loss
- [ ] Forced hook removal test: watchdog recovers within 50 ms
- [ ] Device hotplug (unplug/replug during macro): no crash, no stuck keys
