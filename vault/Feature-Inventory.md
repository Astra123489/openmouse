---
title: Feature Inventory - UniHub to HY 4.1 Flash
tags: [features, inventory, scope]
---

# Feature inventory

Audited from `G:/macro uni` (UniHub 0.10.0, Tauri 2 + React 19 + Rust crates) and `OpenMouse-Project/openmouse` (fork baseline, AGPL-3.0).

## Removed (intentional)

| Feature | Old location | Reason |
| --- | --- | --- |
| Drag-and-drop button customization (repositioning/resizing pieces, adding pieces) | `src/pages/device/AssignmentsPage.tsx`, `src/components/MouseLayoutArt.tsx` | User decision: buttons come from auto-detection; the picture only takes click/drop assignment |
| Mouse appearance modal, finish picker and selectable illustration variants | `src/components/MouseAppearanceModal.tsx`, `src/styles/mouse.css`, `config.settings.mouse_layout/mouse_finish` | User decision: no customizer; the picture is derived from the detected device (`lib/deviceArt.ts`, fallback `MouseLayoutArt`) |
| Selectable custom wheel illustration rendering | `src/lib/wheelRender.ts`, `src/components/WheelPreview.tsx` | Replaced by capability-driven `WheelMenuEditor` + focusless overlay |
| Bundled Python runtime (116 `.py`, 29 `.pyd`, 8 `.dll`) | `src-tauri/resources/python` | RAM and spawn latency; scripts become optional via system Python |
| Always-resident WebView2 window | `src-tauri/src/lib.rs` tray mode | RAM and focus risk; UI becomes on-demand |
| PostHog analytics / telemetry | OpenMouse `src/platform/analytics` | Privacy + RAM; stripped from branch |

## Kept (full parity)

| Feature | Old location | New home |
| --- | --- | --- |
| Profiles + per-app/game auto-switch + lock | `src/pages/ProfilesPage.tsx`, `crates/unihub-engine/src/foreground.rs` | Rust profile engine + `ProfileSwitcher` / `AppProfileBinding` |
| Macro record, sequence, repeat, cancel-on-release | `src/pages/MacroEditorPage.tsx`, `crates/unihub-engine/src/worker.rs` | Rust macro engine + `MacroStepList` |
| DPI stages + polling rate + sensor tuning | `src/pages/device/DpiPage.tsx`, `src/components/DpiSlider.tsx` | `DpiStageEditor` + `PollingRateSelector` |
| Button remapping (key, mouse, media, macro, script, profile, scroll, text, launch) | `src/lib/actions.ts`, `src/components/ActionPicker` equivalent | `ButtonMapGrid` + `ActionPicker` |
| Lighting / RGB | `src/pages/device/LightsyncPage.tsx` | `LightingEffectEditor` |
| Radial wheel menu + focusless overlay | `src/pages/WheelOverlay.tsx`, `crates/unihub-engine/src/wheel.rs`, `raw_capture.rs` | `OverlaySurface` + `WheelMenuEditor` |
| Onboard profile slots, spy-bit host mode, factory reset | `src/components/OnboardSlotModal.tsx`, `src-tauri/src/lib.rs`, `crates/unihub-hidpp` | Rust device backends + `driver/src/spy.rs` (host mode, MouseButtonSpy 0x8110 listener for DPI Shift / DPI Up / DPI Down / Onboard Profile Cycle / Scroll Left-Right) |
| Input lab / hardware diagnostics | `src/components/InputLabModal.tsx`, `crates/unihub-probe` | Diagnostics page + `KeyValueGrid` |
| Optional Python scripts (editor, package list, run/stop) | `src/pages/ScriptsPage.tsx`, `crates/unihub-engine/src/scripts.rs` | `CodeEditor` + `LogConsole`; no bundled Python |
| Tray mode, start with Windows, notifications, close-to-tray | `src/components/AppSettingsModal.tsx`, `src-tauri/src/lib.rs` | Rust tray + `TrayMenuDescriptor` |
| Profile import/export | `src/pages/ProfilesPage.tsx` | Rust config serializer |

## Added (new in HY 4.1 Flash)

| Feature | Source |
| --- | --- |
| Automatic mouse detection on startup and hotplug (no manual add/select) | Win32 HID enumeration + `WM_DEVICECHANGE` + OpenMouse registry |
| Multi-brand device protocol support (40+ brands via OpenMouse codecs) | `@openmouse/protocol` ported to Rust |
| Nori UI design system | `Astra123489/nori-ui` |
| Driver health monitor (hook latency, watchdog restarts, RAM) | New Rust telemetry |
| Obsidian vault with `progress.md` + auto-refresher | `vault/` + `tools/` |
| Isolated branch with no merge to main until complete | `Astra123489/openmouse` @ `HY-4.1-Flash` |
