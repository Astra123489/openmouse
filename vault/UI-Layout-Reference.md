---
title: UI Layout Reference (UniHub base copy)
tags: [ui, design, unihub, migration]
---

# UI layout reference — copy the UniHub UI first, upgrade on top

The earlier attempt to re-create the old UniHub look with Nori UI components from scratch never
matched closely enough. The strategy is now simpler and exact:

1. **Copy the complete previous UniHub UI** (`App.tsx`, `components/`, `pages/`, `store/`,
   `lib/`, `styles/`) into `hy-4.1-flash/src` as the base — commit `21fa217`.
2. **Upgrade on top of that base** with HY 4.1 Flash behaviour, without changing the layout.

## What the upgrade changed on top of the copied UI

| Layer | Change |
| --- | --- |
| `lib/driver.ts` | Named-pipe IPC client (`\\.\pipe\hy4flash`), `ensureDriver()` auto-launches the resident driver, `deviceCommand()` helper |
| `lib/backend.ts` | `loadState` / `saveConfig` / `saveRuntime` / `clearLocalState` now read and write the driver's config (`get_config`, `update_config`, `select_profile`, `set_profile_locked`); localStorage remains the browser-preview fallback |
| `lib/hardware.ts` | `probe_hardware`, `set_dpi`, `set_report_rate`, `sync_engine`, `engine_status` go through driver IPC; `foregroundProfile()` mirrors the driver's own foreground auto-switch; unported write codecs and removed Python runtime return graceful no-ops/errors |
| `lib/hid.ts` | HID inventory is built from the driver's auto-detection registry instead of a separate WebView scan |
| Removed | `MouseAppearanceModal`, `MouseLayoutArt`, `lib/mouseAppearance.ts`, `styles/mouse.css`, all appearance triggers ("Mouse appearance", "Edit shell"), and `mouse_layout` / `mouse_finish` config fields |
| Added | `DeviceGlyph` (neutral detection ring) and `DeviceControlMap` (auto-detected button grid for Assignments) + `styles/autodetect.css` |
| Tauri shell | `tauri-plugin-dialog` registered so the copied UI's file pickers work; `dialog:default` capability added |

## Layout (unchanged from UniHub)

- Top bar (64 px): brand diamond + `Devices / Profiles / Scripts` + `Desktop: Default · AUTO` pill + settings gear.
- Frameless window with custom `− □ ×` controls, 1440×900, dark theme.
- Devices home: centered 360×492 device card with cyan glow, connection badge and footer
  (`Auto-detected · N buttons`). The mouse illustration is replaced by the neutral detection ring.
- Device page: top bar hidden; back arrow + uppercase device name; 76 px icon rail
  (Sensitivity, Assignments, LIGHTSYNC, Macro Wheel, Device Settings); 310 px feature panel with
  lock button, tabs and `TEST INPUT`; main stage.
- Assignments stage: auto-detected control map grouped by Primary / Side / Wheel / DPI / Custom.
  Controls are fixed targets — click one to assign or inspect, or drop a command/macro row onto it.
- Profiles, Scripts, Macro editor, Macro Wheel editor, Settings modal: identical to UniHub.

## Visual verification

Headless Chrome screenshots at 1440×900 of the old UniHub `dist/` and the new `dist/` were compared
side by side (home, assignments, DPI, LIGHTSYNC, settings) plus a live WebView2 capture of the
Tauri window connected to the resident driver. All layout positions, spacing and palette match; only
the intentionally removed illustration/customizer areas differ.

## Explicitly not restored

- Mouse appearance modal, mouse illustrations and draggable button pieces (`application/x-unihub-piece`)
- Resident WebView2 in the driver, bundled Python runtime, PostHog telemetry
- `tools/check-legacy.mjs` enforces the removed-scope markers on every run
