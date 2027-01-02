---
title: HY 4.1 Flash Progress
project: HY 4.1 Flash
branch: HY-4.1-Flash
updated: 2027-01-02 19:07:08
percent: 100
tags: [progress, hy-4.1-flash]
---

# HY 4.1 Flash - Live Progress

> [!info] Branch policy
> **NO MERGE TO MAIN until Phase 6 sign-off**  |  Fork: `Astra123489/openmouse`  |  Upstream: `OpenMouse-Project/openmouse`

## Progress bar

```text
[██████████████████████████████] 100%  (38/38 steps)
```

## Where I am right now

- **Phase:** All phases complete
- **Step:** None - all steps complete
- **Last refresh:** 2027-01-02 19:07:08
- **Last edit:** no file list supplied (manual refresh)

## Phase status

| Phase | Title | Done | Total | Progress |
| --- | --- | ---: | ---: | --- |
| 0 | Branch, Vault & Audit Setup | 4 | 4 | ██████████ 100% |
| 1 | Architecture & Stability Contract | 4 | 4 | ██████████ 100% |
| 2 | Native Rust Driver Core | 8 | 8 | ██████████ 100% |
| 3 | UI Base & Config Shell | 3 | 3 | ██████████ 100% |
| 4 | Feature Migration (auto-detected buttons, no customizer) | 11 | 11 | ██████████ 100% |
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
- [x] **4.11** Nori UI implemented end to end: app primitives backed by Nori components (Switch, Select, Modal, ConfirmDialog, ToastProvider/Toast, SettingsRow, KeyValueGrid, PollingRateSelector, Alert, Button, Badge, SegmentedControl, Checkbox, Spinner, EmptyState, ErrorBoundary); persisted settings.ui_skin (unihub | nori) switches the whole config window between the UniHub classic dark/cyan skin and the Nori native matte dark / leaf green / Nunito / squircle skin from the Settings modal; custom title bar (minimize, maximize/restore, close, drag) enabled by Tauri window permissions; Assignments uses G HUB-style two-column callouts (underlined labels with diagonal leaders) and a smaller mouse picture on a dedicated 1000x700 stage _(Phase 4)_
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
- Nori UI: nori-ui/styles.css is loaded and Nori components now back the config window — Toggle uses Switch, Select uses the portaled Select, toasts go through ToastProvider/useToast, confirmations use ConfirmDialog, the settings/onboard/input-lab/packages dialogs use Modal, device info uses KeyValueGrid, settings lists use SettingsRow, report rate uses PollingRateSelector, plus Alert, Button, Badge, SegmentedControl, Checkbox, Spinner, EmptyState and ErrorBoundary. A new persisted AppSettings.ui_skin (Rust + TS, serde default "unihub") is exposed as Settings -> Appearance -> Interface skin (UniHub classic | Nori native). src/styles/nori-skin.css maps --nori-* tokens onto the UniHub palette for the classic skin and points the app tokens at Nori tokens for the native skin; hardcoded cyan/red/yellow/surface colours in the app CSS were tokenized so both skins recolour cleanly.
- Title bar: the custom minimise / maximise-restore / close buttons were inert because ui/src-tauri/capabilities/default.json only granted core:default (read-only window ops). Added core:window:allow-minimize, allow-toggle-maximize, allow-maximize, allow-unmaximize, allow-close, allow-destroy, allow-start-dragging and allow-set-fullscreen; WindowChrome logs failures. Verified on the installed build over CDP: maximise -> is_maximized true, restore -> false, minimise -> is_minimized true, close destroys the window.
- Assignments artwork: photo callouts copied 1:1 from G HUB's G502 HERO screens (779x590 top, 397x514 side) onto a 1000x700 stage: picture box 274.7x448.5 at (355.6, 215.9), label columns at x 77 and x 917.8, rules at G HUB's measured rows with a tick at the outer end, diagonal leaders from the picture edge to 14.4 px dots, Middle Click centred above the wheel, and a side view at x 634.4 with rows 351 / 426.9 / 501.6. Markers were re-derived from the reference dots so every dot sits where G HUB puts it.
- Nori UI pass 2: converted the remaining custom controls to Nori components — Tabs for the assignment library, top-nav, LIGHTSYNC zones and VIEW 1/VIEW 2; SegmentedControl for the layer switch, Macro Wheel placement/classification and Home layout; Slider for effect rate/brightness and wheel size; ColorPicker for LIGHTSYNC colour; Input for all search/text fields; Chip for modifier chips and DPI levels; Button/IconButton across Assignments, Profiles, Scripts, Macro editor, Macro Wheel, DPI, device header/rail/settings and FeaturePanel; macro discard prompt now a Nori ConfirmDialog; DPI stage thumbs restyled as Nori squircle thumbs. nori-skin.css keeps Nori inputs and tabs intact against the legacy element rules.
- No-picture fallback: on the interactive Assignments page only, mice without a registered product picture use Nori's card-style ButtonMapGrid (components/ButtonCardFallback.tsx) built from the auto-detected controls — 11 cards grouped Primary/Side/Wheel/DPI & Shift/Custom, clickable to select/assign, accepting command drops, native button names shown for unbound controls. The Home lobby card and other preview stages keep the original vector MouseLayoutArt illustration (user explicitly does not want button cards on the home lobby).
- Per-button raw input / game mode: replaced the all-or-nothing raw_mouse_buttons toggle with Application.native_controls + Profiles -> Buttons left native for this app (Nori Chips for LMB/RMB/MMB/B4/B5; firmware-only HID++ controls disabled with tooltip). Engine::set_foreground_native_controls + Shared::is_control_native in handle_button/handle_wheel pass only selected buttons through while all other controls keep their UniHub assignments. Legacy raw_mouse_buttons=true configs normalize to all five native buttons. Ctrl+Alt+Shift+R / Settings -> Rebind mode (30 s all-buttons) remains. Verified live over CDP: native_controls persists through the driver config and rebind mode still toggles.
- Kestrel branding + logo: renamed the display product to Kestrel (window title, HTML title, top-nav wordmark, Settings/about text, NSIS productName/publisher, installer Kestrel_4.1.0_x64-setup.exe) and added the user-supplied pixel-art mouse logo as public/kestrel-logo.png plus a 6-size ui/src-tauri/icons/icon.ico. Internal executable, IPC pipe, Tauri identifier and branch names stay hy4flash-* / HY-4.1-Flash per scope.
- Transparent enlarged Kestrel logo + tray icon + artwork alignment: replaced the dark-background logo with the user-supplied transparent PNG (public/kestrel-logo.png at 512 px, 6-size ui/src-tauri/icons/icon.ico for taskbar/installer); in-app brand logo enlarged to 42 px. Added driver/src/tray.rs: message-only tray icon on the resident driver using the embedded ICO, click launches hy4flash-ui.exe if not already running (no focusable driver window, no focus steal). Stretched the G502 HERO top picture 40 px upward (y 176.3, h 488.1, bottom fixed) so the mouse top reaches the first callout line, with y markers compensated so every dot stays on its button; moved VIEW 2 side picture left to x 407 to align with the top view centre and the requested red-box area.
- Swapped Kestrel logo to the user-supplied circular gear/dial art (transparent corners cleaned of stray speckles): public/kestrel-logo.png 512 px, ui/src-tauri/icons/icon.ico (6 sizes) and tray.ico (5 sizes, 48x48 load). In-app 42 px brand mark, Windows taskbar/installer icon and tray icon all use the new gear badge.
- UI polish pass (8 items): vertically centred Home device card (.home-main flex centre); reduced DPI slider gap (track 91->40px, area 155->96px) with label-to-knob connector lines and padded DPI chip pills; removed hover background change on selected rail icon; disabled segmented indicator transition/overflow on report-rate row; added gaps between OPEN AT / CLASSIFICATION labels and Nori segmented controls, footer padding and subtle full-width Add a command button; restyled WheelPreview to the Duolingo CSS wheel theme from /g/macrowheel (matte #1a1d1a slices, #2f332e hairlines, leaf-green #6da34d->#7cb35a active gradient, green hub ring on #0d0f0e disc).
- Nori widget reskin pass (layout preserved): WindowChrome -> Nori TitleBar (3 controls positioned top-right); ProfileSwitcher -> Nori Popover; DeviceRail + FeaturePanel -> Nori Tooltip; AssignmentsPage -> Nori Keycap + Tag; ScriptsPage -> Nori CodeEditor + LogConsole; MacroEditorPage -> Nori NumberInput / Textarea / Checkbox / ColorPicker / Input / Toolbar; InputLabModal -> Nori Tag; all remaining simple text inputs -> Nori Input; WheelActionPicker -> Nori Input. Custom domain widgets kept where Nori lacks an exact equivalent (G HUB callout stage, non-linear DPI track, Duolingo wheel preview, command library, macro timeline, HID inventory).

## Recent activity

- 2027-01-02 19:06:27 | 100% | Complete | manual refresh
- 2027-01-02 19:03:03 | 100% | Complete | manual refresh
- 2027-01-02 18:47:27 | 100% | Complete | manual refresh
- 2027-01-02 18:46:38 | 100% | Complete | manual refresh
- 2027-01-02 18:27:59 | 100% | Complete | manual refresh
- 2027-01-02 18:21:09 | 100% | Complete | manual refresh
- 2027-01-02 18:20:39 | 100% | Complete | manual refresh
- 2027-01-02 18:13:14 | 100% | Complete | manual refresh
- 2027-01-02 18:09:42 | 100% | Complete | manual refresh
- 2027-01-02 17:53:49 | 100% | Complete | manual refresh
- 2027-01-02 17:39:26 | 100% | Complete | manual refresh
- 2027-01-02 16:54:01 | 100% | Complete | manual refresh

---
Auto-generated by `tools/refresh-progress.mjs` from `vault/plan.json`. Do not hand-edit `progress.md`; edit `plan.json` or let the watcher update it.
