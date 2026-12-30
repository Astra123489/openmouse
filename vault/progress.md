---
title: HY 4.1 Flash Progress
project: HY 4.1 Flash
branch: HY-4.1-Flash
updated: 2026-12-30 20:27:43
percent: 25
tags: [progress, hy-4.1-flash]
---

# HY 4.1 Flash - Live Progress

> [!info] Branch policy
> **NO MERGE TO MAIN until Phase 6 sign-off**  |  Fork: `Astra123489/openmouse`  |  Upstream: `OpenMouse-Project/openmouse`

## Progress bar

```text
[████████░░░░░░░░░░░░░░░░░░░░░░] 25%  (9/36 steps)
```

## Where I am right now

- **Phase:** Phase 2 - Native Rust Driver Core
- **Step:** 2.1 - Split resident driver binary from on-demand UI (no WebView or Python in driver) (in_progress)
- **Last refresh:** 2026-12-30 20:27:43
- **Last edit:** vault/plan.json

## Phase status

| Phase | Title | Done | Total | Progress |
| --- | --- | ---: | ---: | --- |
| 0 | Branch, Vault & Audit Setup | 4 | 4 | ██████████ 100% |
| 1 | Architecture & Stability Contract | 4 | 4 | ██████████ 100% |
| 2 | Native Rust Driver Core | 1 | 8 | █░░░░░░░░░ 13% |
| 3 | Nori UI Updates & Config Shell | 0 | 3 | ░░░░░░░░░░ 0% |
| 4 | Feature Migration (no drag-drop, no illustrations) | 0 | 9 | ░░░░░░░░░░ 0% |
| 5 | Hardening & Verification | 0 | 5 | ░░░░░░░░░░ 0% |
| 6 | Release Readiness (merge gate) | 0 | 3 | ░░░░░░░░░░ 0% |

## Done

- [x] **0.1** Fork OpenMouse-Project/openmouse into Astra123489/openmouse _(Phase 0)_
- [x] **0.2** Create isolated HY-4.1-Flash branch and local checkout (main untouched) _(Phase 0)_
- [x] **0.3** Create Obsidian vault, progress.md and auto-refresher _(Phase 0)_
- [x] **0.4** Audit UniHub features (keep/remove) and Nori UI component gaps _(Phase 0)_
- [x] **1.1** Choose framework/language for zero focus loss and low RAM _(Phase 1)_
- [x] **1.2** Write Stability-Contract.md (hook budget, watchdog, RAM budget) _(Phase 1)_
- [x] **1.3** Define driver-to-UI IPC protocol _(Phase 1)_
- [x] **1.4** Define auto-detection spec and OpenMouse protocol adoption plan _(Phase 1)_
- [x] **2.4** Port OpenMouse VID/PID device registry to Rust _(Phase 2)_

## Not done

- [-] **2.1** Split resident driver binary from on-demand UI (no WebView or Python in driver) **IN PROGRESS** _(Phase 2)_
- [ ] **2.2** Dedicated hook thread with sub-1ms callback budget and watchdog _(Phase 2)_
- [ ] **2.3** HID enumeration and hotplug auto-detection via WM_DEVICECHANGE _(Phase 2)_
- [ ] **2.5** Profile engine (foreground/game auto-switch, lock, onboard slots) _(Phase 2)_
- [ ] **2.6** Macro engine (record, sequence, repeat, cancel-on-release) _(Phase 2)_
- [ ] **2.7** Focusless radial wheel overlay (WS_EX_NOACTIVATE) _(Phase 2)_
- [ ] **2.8** Hardware protocol backends (HID++, Razer, SteelSeries, ATK/VXE/Lamzu, ...) _(Phase 2)_
- [ ] **3.1** Implement missing components in Astra123489/nori-ui from gap analysis _(Phase 3)_
- [ ] **3.2** Wire nori-ui into the branch _(Phase 3)_
- [ ] **3.3** Build on-demand Tauri 2 + React + Nori UI config window _(Phase 3)_
- [ ] **4.1** Auto-detected device home and status _(Phase 4)_
- [ ] **4.2** DPI stages, polling rate and sensor tuning _(Phase 4)_
- [ ] **4.3** Button map (auto-detected, read-only layout + ActionPicker) _(Phase 4)_
- [ ] **4.4** Macro editor _(Phase 4)_
- [ ] **4.5** Profiles, per-app/game bindings and import/export _(Phase 4)_
- [ ] **4.6** Lighting / RGB controls _(Phase 4)_
- [ ] **4.7** Wheel menu editor and overlay _(Phase 4)_
- [ ] **4.8** Optional on-demand scripts (no bundled Python runtime) _(Phase 4)_
- [ ] **4.9** Diagnostics and hardware test _(Phase 4)_
- [ ] **5.1** RAM and hook-latency benchmarks (driver idle target < 10 MB) _(Phase 5)_
- [ ] **5.2** Focus-stress test in games (alt-tab, fullscreen, high polling) _(Phase 5)_
- [ ] **5.3** Hook timeout and watchdog recovery test _(Phase 5)_
- [ ] **5.4** Remove legacy drag-drop customization, mouse illustrations, bundled Python and telemetry _(Phase 5)_
- [ ] **5.5** Full build, tests and bundle checks pass on branch _(Phase 5)_
- [ ] **6.1** Hardware verification reports per brand/model _(Phase 6)_
- [ ] **6.2** Release notes and installer checksums _(Phase 6)_
- [ ] **6.3** User sign-off before any merge to main _(Phase 6)_

## Intentionally removed from scope

- Drag-and-drop button customization UI
- Selectable mouse illustration variants / MouseAppearanceModal / MouseLayoutArt
- Resident WebView2 and bundled Python runtime in the driver
- PostHog telemetry from the OpenMouse fork

## Recent activity

- 2026-12-30 20:27:38 | 17% | Phase 1 / Step 1.3 | HY-4.1-FLASH.md
- 2026-12-30 20:27:34 | 17% | Phase 1 / Step 1.3 | .gitignore
- 2026-12-30 20:27:22 | 17% | Phase 1 / Step 1.3 | package.json
- 2026-12-30 20:26:57 | 17% | Phase 1 / Step 1.3 | driver, driver/targetVcrlve, driver/targetVcrlve/CACHEDIR.TAG
- 2026-12-30 20:26:56 | 17% | Phase 1 / Step 1.3 | driver, driver/Cargo.lock
- 2026-12-30 20:26:53 | 17% | Phase 1 / Step 1.3 | driver/Cargo.toml
- 2026-12-30 20:26:46 | 17% | Phase 1 / Step 1.3 | driver/src, driver/src/main.rs
- 2026-12-30 20:26:42 | 17% | Phase 1 / Step 1.3 | driver/src, driver/src/health.rs
- 2026-12-30 20:26:38 | 17% | Phase 1 / Step 1.3 | driver/src, driver/src/ipc.rs
- 2026-12-30 20:26:32 | 17% | Phase 1 / Step 1.3 | driver/src, driver/src/registry.rs
- 2026-12-30 20:26:25 | 17% | Phase 1 / Step 1.3 | driver, driver/src, driver/src/lib.rs
- 2026-12-30 20:26:19 | 17% | Phase 1 / Step 1.3 | driver, driver/Cargo.toml

---
Auto-generated by `tools/refresh-progress.mjs` from `vault/plan.json`. Do not hand-edit `progress.md`; edit `plan.json` or let the watcher update it.
