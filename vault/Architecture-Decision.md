---
title: Architecture Decision - HY 4.1 Flash
tags: [architecture, decision, stability, ram]
---

# Architecture decision: Rust native driver + on-demand React/Nori UI

## Decision

**Rust native resident driver + Tauri 2 / React / Nori UI configuration window with strict destroy-on-close (never `window.hide()`).**

Confirmed 2026-12-30 after comparing closed-window RAM. When the window is closed, WebView2 must be fully destroyed; the tray icon and all input/device logic live in the resident Rust driver, so closed-window RAM is ~3–8 MB. WebView2 (~44–80 MB) exists only while the user has the config window open.

| Layer | Technology | Resident in game? | Target RAM |
| --- | --- | --- | --- |
| Input + device driver | Rust 2024, Win32 `WH_MOUSE_LL` / `WH_KEYBOARD_LL`, HIDAPI / Win32 HID | Yes | 3–8 MB |
| Device protocol | Rust port of `@openmouse/protocol` codecs + VID/PID registry | Yes (in driver) | < 2 MB |
| Config UI | Tauri 2 + React 19 + `nori-ui` v0.4.0 (80 components) | No — **destroyed** on close | 0 MB WebView2 when closed |
| IPC | Named pipe `\\.\pipe\hy4flash`, JSON-lines + heartbeat | Driver-side listener only | negligible |
| Python scripts | Optional, user-selected system Python, spawned with `CREATE_NO_WINDOW` only when a script runs | No | 0 MB idle |

### RAM evidence

| Measured app | Stack | Closed / tray | Open |
| --- | --- | ---: | ---: |
| PeriHub 0.17.0 (median of 7 clean-VM runs, Windows, 21 Dec 2026) | Tauri 2 + Svelte | **3 MB** | 44 MB |
| TwinDesk Native 0.104.0 (same PC: Win 10 Pro 19045, i5-10400, 16 GB, RTX 3050) | Rust + egui 0.38.1 (glow/OpenGL), 1 process, 17.2 MB binary | 3–8 MB (with context teardown) | 74.4 MB WS / 84.2 MB private |
| TwinDesk Electron 3.5.1 (8 processes, 245.8 MB exe) | Electron 44 / Chromium + Node | 875–896 MB | 895.6 MB |

Conclusion: Nori UI does not prevent minimal RAM while the window is closed; **hide-instead-of-destroy does**. See `Stability-Contract.md` for the mandatory teardown rule.

## Why not the alternatives

| Option | Verdict | Reason |
| --- | --- | --- |
| Electron / WebHID (OpenMouse web app model) | Rejected | 150–250 MB RAM; WebHID requires a Chromium device picker per device so silent auto-detection is impossible; GPU/compositor hitches during fullscreen games. |
| Single Tauri 2 app, WebView2 always alive | Rejected | WebView2 (~40–80 MB + child processes) stays resident; WebView2 has no WebHID API; component updates and window show/hide can disturb focus. |
| Pure Rust/egui (low-RAM native UI) | Rejected for UI | Excellent RAM/stability, but cannot use your Nori UI React component library. Rust is still the right choice for the driver. |
| **Rust driver + on-demand Tauri/Nori UI** | **Chosen** | Satisfies zero-focus-loss, low RAM, Nori UI, and OpenMouse multi-brand protocol adoption simultaneously. |

## Root causes diagnosed in the current UniHub (`G:/macro uni`)

1. **Bundled Python runtime** in `src-tauri/resources/python`: 116 `.py`, 29 `.pyd`, 8 `.dll`. Loaded for package listing and script execution; process spawn adds latency and memory spikes that can stall the hook's message pump.
2. **Resident WebView2** in tray mode (`close_to_tray`); `clean_webview_caches_at()` deletes cache directories at startup, and `show_main_window()` calls `window.set_focus()` on tray activation.
3. **`WH_MOUSE_LL` timeout discipline**: Windows gives a low-level hook ~300 ms (`LowLevelHooksTimeout`) before silently removing it from the hook chain. The current hook thread also pumps all hook messages; any blocking on that thread makes the driver "give up and come back" precisely as described. Evidence: OpenMouse/UniHub `crates/unihub-engine/src/hook.rs` installs `WH_MOUSE_LL` + `WH_KEYBOARD_LL` on one dedicated thread and calls `GetMessageW` in a loop.
4. **Foreground polling from React every 500 ms** (`src/App.tsx`) plus an IPC round-trip on every tick, competing with the engine for lock time.
5. **OpenMouse fork adds PostHog analytics and a large TypeScript UI** (547 files, 12 themes, i18n), which increases bundle and runtime footprint; the branch will strip telemetry and unused UI rather than carry all of it.

## OpenMouse adoption strategy

OpenMouse (`OpenMouse-Project/openmouse`, AGPL-3.0-or-later) ships `@openmouse/protocol` 0.95.0 and `@openmouse/keyboard-protocol` 1.30.0 with codecs and device definitions for 40+ brands. Because WebHID is Chromium-only, the branch will:

1. Extract the VID/PID + usage-page + capability registry into a Rust data table (`driver/registry/`), generated from the protocol packages so device detection stays in sync with upstream.
2. Port the HID feature-report codecs to Rust incrementally, ordered by real hardware availability: Logitech HID++, Razer, SteelSeries, Corsair, ATK/VXE/Lamzu/Pulsar, Aula, Dareu, MCHOSE, Attack Shark, Glorious, Endgame Gear.
3. Reuse the existing UniHub Rust crates (`unihub-core`, `unihub-hidpp`, `unihub-engine`) as the starting point for the new driver rather than starting from an empty folder — the macro/profile/hook logic is already written and can be hardened.
4. Keep the fork AGPL-3.0-or-later to respect upstream licensing; note that distributing a closed-source product with ported OpenMouse codecs would not be permitted.

## Auto-detection flow

```
Driver start
  -> Enumerate HID devices (Win32 HidD_GetAttributes + hidapi)
  -> Match VID/PID + usage page against OpenMouse registry
  -> Load matching protocol backend + user's stored profile for that device
  -> Register WM_DEVICECHANGE hotplug listener
  -> On plug/unplug: re-enumerate, load/unload backend, emit state over named pipe
  -> UI (when open) simply renders detected state; no manual "Add device" or layout picker
```

## Measurement targets

- Driver idle RAM: **< 10 MB** (working set), peak < 20 MB during macro playback.
- Hook callback duration: **p99 < 100 µs, hard cap < 1 ms** (no I/O, no blocking locks, no heap allocation on the hot path).
- Watchdog: health check every 1 s; if hook is removed by Windows, reinstall within 50 ms and log an event.
- Focus: **zero** `SetForegroundWindow` / `ShowWindow(SW_SHOW)` calls from the driver; overlay uses `SW_SHOWNOACTIVATE` + `WS_EX_NOACTIVATE`.
