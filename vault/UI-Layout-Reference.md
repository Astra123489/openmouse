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
| Removed | `MouseAppearanceModal`, `styles/mouse.css`, all appearance triggers ("Mouse appearance", "Edit shell"), `mouse_layout` / `mouse_finish` config fields, the finish picker and drag-to-move pieces |
| Added | `components/DeviceMouseArt.tsx` + `lib/deviceArt.ts`: real product picture per VID:PID (`src/assets/mice/<vid>-<pid>.webp`) with button markers and callout lines; falls back to the restored read-only `MouseLayoutArt` vector illustration built from `layoutForControls(device.controls)` |
| Tauri shell | `tauri-plugin-dialog` registered so the copied UI's file pickers work; `dialog:default` capability added |

## Layout (unchanged from UniHub)

- Top bar (64 px): brand diamond + `Devices / Profiles / Scripts` + `Desktop: Default · AUTO` pill + settings gear.
- Frameless window with custom `− □ ×` controls, 1440×900, dark theme.
- Devices home: centered 360×492 device card with cyan glow, connection badge and footer
  (`Auto-detected · N buttons`). The card shows the connected mouse's real product picture
  (G HUB render for the G502 HERO), or the vector illustration when no picture is registered.
- Device page: top bar hidden; back arrow + uppercase device name; 76 px icon rail
  (Sensitivity, Assignments, LIGHTSYNC, Macro Wheel, Device Settings); 310 px feature panel with
  lock button, tabs and `TEST INPUT`; main stage.
- Assignments stage: the mouse picture with callout lines from each detected button to its current
  action (`Left`, `Right`, `Middle`, `Back`, `Forward`, `Wheel up`, `Wheel down`, `Tilt left`,
  `Tilt right` until something is assigned). Buttons are fixed targets — click a hotspot or label to
  assign or inspect, or drop a command/macro row onto it. No drag-to-move pieces.
- Profiles, Scripts, Macro editor, Macro Wheel editor, Settings modal: identical to UniHub.

## Visual verification

Headless Chrome screenshots at 1440×900 of the dev build and a live WebView2 capture of the
installed Tauri window connected to the resident driver (G502 HERO, 9 detected buttons, 9 callouts,
no overlapping labels; assigning a command updates its callout) confirmed the layout. The vector
fallback was checked by forcing an unregistered product id.

## Explicitly not restored

- Mouse appearance modal, finish picker, selectable illustration variants and drag-to-move pieces
  (`application/x-unihub-piece`)
- Resident WebView2 in the driver, bundled Python runtime, PostHog telemetry
- `tools/check-legacy.mjs` enforces the removed-scope markers on every run
