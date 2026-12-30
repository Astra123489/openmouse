---
title: HY 4.1 Flash Progress
project: HY 4.1 Flash
branch: HY-4.1-Flash
updated: 2026-12-30 23:31:18
percent: 100
tags: [progress, hy-4.1-flash]
---

# HY 4.1 Flash - Live Progress

> [!info] Branch policy
> **NO MERGE TO MAIN until Phase 6 sign-off**  |  Fork: `Astra123489/openmouse`  |  Upstream: `OpenMouse-Project/openmouse`

## Progress bar

```text
[██████████████████████████████] 100%  (37/37 steps)
```

## Where I am right now

- **Phase:** All phases complete
- **Step:** None - all steps complete
- **Last refresh:** 2026-12-30 23:31:18
- **Last edit:** no file list supplied (manual refresh)

## Phase status

| Phase | Title | Done | Total | Progress |
| --- | --- | ---: | ---: | --- |
| 0 | Branch, Vault & Audit Setup | 4 | 4 | ██████████ 100% |
| 1 | Architecture & Stability Contract | 4 | 4 | ██████████ 100% |
| 2 | Native Rust Driver Core | 8 | 8 | ██████████ 100% |
| 3 | UI Base & Config Shell | 3 | 3 | ██████████ 100% |
| 4 | Feature Migration (auto-detected buttons, no customizer) | 10 | 10 | ██████████ 100% |
| 5 | Hardening & Verification | 5 | 5 | ██████████ 100% |
| 6 | Release Readiness (merge gate) | 3 | 3 | ██████████ 100% |

## Done

- [x] **0.1** Fork OpenMouse-Project/openmouse into Astra123489/openmouse _(Phase 0)_
- [x] **0.2** Create isolated HY-4.1-Flash branch and local checkout (main untouched) _(Phase 0)_
- [x] **0.3** Create Obsidian vault, progress.md and auto-refresher _(Phase 0)_
- [x] **0.4** Audit UniHub features (keep/remove) and Nori UI component gaps _(Phase 0)_
- [x] **1.1** Choose framework/language for zero focus loss and low RAM _(Phase 1)_
- [x] **1.2** Write Stability-Contract.md (hook budget, watchdog, RAM budget) _(Phase 1)_
- [x] **1.3** Define driver-to-UI IPC protocol _(Phase 1)_
- [x] **1.4** Define auto-detection spec and OpenMouse protocol adoption plan _(Phase 1)_
- [x] **2.1** Split resident driver binary from on-demand UI (no WebView or Python in driver) _(Phase 2)_
- [x] **2.2** Dedicated hook thread with sub-1ms callback budget and watchdog _(Phase 2)_
- [x] **2.3** HID enumeration and hotplug auto-detection via WM_DEVICECHANGE _(Phase 2)_
- [x] **2.4** Port OpenMouse VID/PID device registry to Rust _(Phase 2)_
- [x] **2.5** Profile engine (foreground/game auto-switch, lock, onboard slots) _(Phase 2)_
- [x] **2.6** Macro engine (record, sequence, repeat, cancel-on-release) _(Phase 2)_
- [x] **2.7** Focusless radial wheel overlay (WS_EX_NOACTIVATE) _(Phase 2)_
- [x] **2.8** Hardware protocol backends (HID++ verified + registry detection for 65 vendors, embedded at compile time) _(Phase 2)_
- [x] **3.1** Implement missing components in Astra123489/nori-ui from gap analysis _(Phase 3)_
- [x] **3.2** Vendor nori-ui into the branch (kept available for component reuse) _(Phase 3)_
- [x] **3.3** Copy the complete UniHub UI into the branch and wire it to the driver IPC (Tauri 2 + React config window) _(Phase 3)_
- [x] **4.1** Auto-detected device home and status _(Phase 4)_
- [x] **4.2** DPI stages, polling rate and sensor tuning _(Phase 4)_
- [x] **4.3** Detected mouse picture with callout lines to every button (click a button or drop a command onto it) _(Phase 4)_
- [x] **4.4** Macro editor _(Phase 4)_
- [x] **4.5** Profiles, per-app/game bindings and import/export _(Phase 4)_
- [x] **4.6** Lighting / RGB controls _(Phase 4)_
- [x] **4.7** Wheel menu editor and overlay _(Phase 4)_
- [x] **4.8** Optional on-demand scripts (no bundled Python runtime) _(Phase 4)_
- [x] **4.9** Diagnostics and hardware test _(Phase 4)_
- [x] **4.10** G HUB-style mouse picture: VIEW 1 top + VIEW 2 side renders, callouts beside each button (Middle Click centered above the wheel with a vertical leader) and the G502 HERO's real 11 buttons (DPI Shift, Onboard Profile Cycle) fed by the HID++ button spy _(Phase 4)_
- [x] **5.1** RAM and hook-latency benchmarks (driver idle target < 10 MB) _(Phase 5)_
- [x] **5.2** Focus-stress automated harness + manual game checklist _(Phase 5)_
- [x] **5.3** Hook timeout and watchdog recovery test (real thread teardown, 0 ms reinstall) _(Phase 5)_
- [x] **5.4** Remove MouseAppearanceModal and drag-to-move pieces from the copied UI; keep a read-only mouse picture (G HUB render for known devices, vector fallback otherwise) _(Phase 5)_
- [x] **5.5** Full build, tests and bundle checks pass on branch _(Phase 5)_
- [x] **6.1** Hardware verification matrix per vendor (65 VIDs) + physical model checklist _(Phase 6)_
- [x] **6.2** Release notes and artefact SHA-256 checksums _(Phase 6)_
- [x] **6.3** Final branch handed off for user sign-off; main untouched _(Phase 6)_

## Not done

_All steps complete._

## Intentionally removed from scope

- Drag-and-drop button customization UI
- Mouse appearance modal, finish picker and selectable illustration variants
- Resident WebView2 and bundled Python runtime in the driver
- PostHog telemetry from the OpenMouse fork

## Notes & manual gates

- UI migration: the complete previous UniHub UI (App, components, pages, store, lib, styles) was copied into the branch as the base, then upgraded: backend/hardware/hid bridges now speak the driver named-pipe IPC and the mouse artwork is derived from the detected device (no saved mouse_layout/mouse_finish fields).
- Mouse picture: the connected mouse is drawn with its real product renders — for the G502 HERO the G HUB front (63 KB WebP) and side (59 KB WebP) renders with button markers taken from G HUB metadata. Assignments arranges the callouts like G HUB: labels beside each button at its own height (Primary Click, DPI Up, Scroll Left, Scroll Right, DPI Down on the left; Secondary Click and Onboard Profile Cycle on the right), Middle Click centered above the wheel with a vertical leader, and a VIEW 1 / VIEW 2 switch between the top and side pictures (side view: DPI Shift, Forward, Back). Default bindings show the G HUB button name; custom assignments show the command. Devices without a registered picture fall back to the restored vector mouse illustration (MouseLayoutArt). The appearance modal, finish picker and drag-to-move pieces stay removed.
- G502 HERO buttons: detection now reports the mouse's real 11 buttons instead of the generic nine (adds DPI Shift, DPI Up, DPI Down, Onboard Profile Cycle and the real Scroll Left / Scroll Right). The firmware-only buttons never reach Windows as HID buttons in host mode, so driver/src/spy.rs claims host mode, arms MouseButtonSpy (0x8110) and injects them into the engine, sharing one HID++ handle with device commands (bench: 8.86 MB working set / 8 threads, spy armed buttons=11 mode=0).
- Detection fix: the registry generator skipped product-less filters, which dropped Logitech's vendor-wide HID++ filters (0xFF00/0xFF43) — the G502 HERO showed 'No mouse detected'. Registry now supports wildcard PIDs (836 filters / 65 vendors), is embedded at compile time, and the driver detects the G502 HERO with read_dpi/read_report_rate returning real values.
- IPC fix: the 1 s watchdog HookHealth broadcast could be read as the reply to a short-lived UI request; broadcasts now go only to Hello-subscribed clients (12/12 device requests returned their own device_result during broadcasts).
- Live verification: installed config window + resident driver exchanged get_state/get_config/update_config/device_command over the named pipe; home page shows the auto-detected G502 HERO and its 11 controls; Assignments shows VIEW 1 (8 top buttons) and VIEW 2 (DPI Shift, Forward, Back) and the DPI page reads live values while the button spy is armed.
- Automated build, Rust/Node tests, RAM benchmark, focus/IPC stress and watchdog recovery harness all PASS.
- Physical hardware verification of your specific mice and the manual in-game focus stress remain in vault/Hardware-Verification.md and vault/Focus-Stress-Plan.md.
- NO MERGE TO MAIN: awaiting your review and explicit sign-off on HY-4.1-Flash.

## Recent activity

- 2026-12-30 23:11:55 | 100% | Complete | manual refresh
- 2026-12-30 22:49:54 | 100% | Complete | manual refresh
- 2026-12-30 22:39:50 | 100% | Complete | manual refresh
- 2026-12-30 22:08:39 | 100% | Complete | manual refresh
- 2026-12-30 21:56:47 | 100% | Complete | src/pages/WheelPage.tsx
- 2026-12-30 21:56:43 | 100% | Complete | src/pages/DeviceSettingsPage.tsx
- 2026-12-30 21:56:31 | 100% | Complete | src/pages/DeviceSettingsPage.tsx
- 2026-12-30 21:56:24 | 100% | Complete | src/pages/DeviceSettingsPage.tsx
- 2026-12-30 21:56:19 | 100% | Complete | src/pages/DevicesPage.tsx
- 2026-12-30 21:56:08 | 100% | Complete | src/App.tsx
- 2026-12-30 21:56:04 | 100% | Complete | src/App.tsx
- 2026-12-30 21:55:36 | 100% | Complete | src, src/components, src/components/Icons.tsx

---
Auto-generated by `tools/refresh-progress.mjs` from `vault/plan.json`. Do not hand-edit `progress.md`; edit `plan.json` or let the watcher update it.
