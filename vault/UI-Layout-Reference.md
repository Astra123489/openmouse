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
| Added | `components/DeviceMouseArt.tsx` + `lib/deviceArt.ts`: real product pictures per VID:PID (`src/assets/mice/<vid>-<pid>.webp`, plus `-side` for the side view) with G HUB-style callout placement and a `VIEW 1 / VIEW 2` switch; no-picture fallback is the read-only `MouseLayoutArt` vector illustration on preview stages and Nori's card-style button map (`components/ButtonCardFallback.tsx`, `ButtonMapGrid` + `Keycap`) on the interactive Assignments page |
| Nori UI | `nori-ui/styles.css` loaded; primitives backed by Nori: `Toggle`→`Switch`, `Select`→portaled `Select`, `ToastViewport`→`ToastProvider`/`useToast`, `ConfirmDialog`→Nori `ConfirmDialog`, settings/onboard/input-lab/packages dialogs→`Modal`, device info→`KeyValueGrid`, settings rows→`SettingsRow`, report rate→`PollingRateSelector`, plus `Alert`, `Button`, `Badge`, `SegmentedControl`, `Checkbox`, `Spinner`, `EmptyState`, `ErrorBoundary`. `styles/nori-skin.css` bridges the two skins and the app CSS cyan/red/yellow/surface literals were tokenized |
| Skins | `settings.ui_skin` (`unihub` default, `nori`) applied as `<html data-skin>`; `Settings → Appearance → Interface skin` switches live. UniHub classic = dark/cyan/Inter with Nori tokens mapped onto the UniHub palette; Nori native = matte dark, leaf green `#6da34d`, Nunito, squircle corners, larger radii |
| Title bar | `ui/src-tauri/capabilities/default.json` grants `core:window:allow-minimize`, `allow-toggle-maximize`, `allow-maximize`, `allow-unmaximize`, `allow-close`, `allow-destroy`, `allow-start-dragging`, `allow-set-fullscreen` so the frameless `− □ ×` controls and drag regions work; `WindowChrome.tsx` logs any failure |
| Tauri shell | `tauri-plugin-dialog` registered so the copied UI's file pickers work; `dialog:default` capability added |
| Raw input / game mode | `Application.native_controls` (`Profiles → Application settings → Buttons left native for this app`, Nori `Chip`s) lets you choose which physical buttons pass straight through while that app is focused; all other controls keep their UniHub assignments, so four remapped buttons still inject while MMB/B4 stay bindable by Valorant. Only the 5 native HID buttons (`LMB`, `RMB`, `MMB`, `B4`, `B5`) are selectable — firmware-only HID++ controls have no native Windows event and are disabled with a tooltip. The foreground watcher calls `Engine::set_foreground_native_controls`; `handle_button`/`handle_wheel` check `Shared::is_control_native` before remapping. `Ctrl+Alt+Shift+R` (or `Settings → Input safety → Rebind mode`) still starts a 30 s all-buttons rebind window (`Shared::rebind_until`); `HookHealth` reports `rebind_active` / `game_mode_active` and TopNav shows a `RAW INPUT` badge. |

## Layout (unchanged from UniHub)

- Top bar (64 px): Kestrel transparent pixel-art mouse logo (42 px) + `KESTREL` wordmark + `Devices / Profiles / Scripts` + `Desktop: Default · AUTO` pill + settings gear. The resident driver also shows the same transparent Kestrel icon in the Windows tray (click to open the config window); `public/kestrel-logo.png` and `ui/src-tauri/icons/icon.ico` (6 PNG sizes) both use the user-supplied transparent, enlarged art.
- Frameless window with custom `− □ ×` controls, 1440×900, dark theme.
- Devices home: centered 360×492 device card with cyan glow, connection badge and footer
  (`Auto-detected · N buttons`). The card shows the connected mouse's real product picture
  (G HUB render for the G502 HERO), or the vector illustration when no picture is registered.
- Device page: top bar hidden; back arrow + uppercase device name; 76 px icon rail
  (Sensitivity, Assignments, LIGHTSYNC, Macro Wheel, Device Settings); 310 px feature panel with
  lock button, tabs and `TEST INPUT`; main stage.
- Assignments stage: the mouse picture with G HUB's callout layout copied 1:1 from G HUB's own
  G502 HERO screens (779×590 top view, 397×514 side view) onto a 1000×700 stage. Top view: picture
  box x 355.6–630.3, y 176.3–664.4 (274.7×488.1, stretched upward ~40 px so the mouse body top meets the first callout row); label columns end at
  x 77 (left) and x 917.8 (right); rules at y 200.5 / 263.4 / 329.2 / 396.9 on the left (Primary
  Click, DPI Up, Scroll Left, DPI Down) and y 200.5 / 329.2 / 423.6 on the right (Secondary Click,
  Scroll Right, Onboard Profile Cycle). Left labels are left-aligned 4 px right of a 6.5 px tick at
  the column end, sit 5.3 px above their rule, which runs to the picture edge (x 355.6) and bends
  into a diagonal leader to the dot; right labels are right-aligned and mirrored (rule from x 630.3
  to the outer tick). Scroll Left / Scroll Right / Onboard Profile rows are collinear with their
  dots, so they read as one straight line. Middle Click is centred over the wheel dot (x ≈ 513.7,
  baseline 110.5) with a vertical leader from y 118.6. Dots are 14.4 px white circles with a soft
  glow (selected: 16 px + 28 px accent ring + accent label). Text: Inter 700, 17 px, 1.1 px tracking.
  Side view (VIEW 2): picture 171.2×488.1 at x 407 (aligned with the top view's centre), rules at y 351 / 426.9 / 501.6 from x 77
  (DPI Shift, Forward, Back). A `VIEW 1 / VIEW 2` Nori `Tabs` strip above a DEFAULT / G-SHIFT Nori
  `SegmentedControl` swaps the picture. Default bindings show the G HUB button name, custom
  assignments show the command. Buttons are fixed targets — click a hotspot or label to assign or
  inspect, or drop a command/macro row onto it. No drag-to-move pieces.
- Nori controls across the app: feature-panel tabs (`COMMANDS/KEYS/ACTIONS`, `MACROS/SCRIPTS/SYSTEM`),
  top-nav (`Devices / Profiles / Scripts`), LIGHTSYNC zones and `VIEW 1 / VIEW 2` use Nori `Tabs`;
  layer switch, Macro Wheel placement/classification, Home grid/list use Nori `SegmentedControl`;
  LIGHTSYNC effect rate/brightness and Macro Wheel size use Nori `Slider`; LIGHTSYNC colour uses Nori
  `ColorPicker`; search fields use Nori `Input`; modifier chips and DPI levels use Nori `Chip`; action
  buttons and icon buttons across Assignments, Profiles, Scripts, Macro editor, Macro Wheel, DPI and
  device settings use Nori `Button` / `IconButton`; the macro discard prompt is a Nori `ConfirmDialog`.
  Remaining custom widgets are list rows, the non-linear DPI stage track (Nori has no non-linear
  slider; its thumbs are restyled to Nori's squircle thumb) and the circular add-step button.
- **No-picture fallback:** button cards appear **only on the Assignments page**. For any detected
  mouse without a registered product picture, the interactive Assignments stage shows Nori
  `ButtonMapGrid` cards (`LMB / Primary Click`, `RMB / Secondary Click`, `MMB / Middle Click`,
  `B4 / Back`, `B5 / Forward`, `SL / Scroll Left`, `SR / Scroll Right`, `SNP / DPI Shift`, `DPI+`,
  `DPI−`, `PRF / Onboard Profile Cycle`, grouped as Primary, Side, Wheel, DPI & Shift, Custom).
  Cards are clickable (select/assign), accept command drops, and follow the active profile's layer;
  unassigned native controls show their physical button name. The Home lobby card, LIGHTSYNC stage
  and Device Settings hero keep the original vector `MouseLayoutArt` illustration — no button cards
  there. No fake mouse silhouette on Assignments and no drag-to-move pieces.
- Settings modal: Nori `Modal` with `SettingsRow` sections — Appearance (Interface skin segmented
  control), Startup & Behaviour, Hardware (StatusDot + Badge + Reconnect), Input Safety (Nori `Alert`s),
  Local Data (Reset). All other dialogs (ConfirmDialog, Onboard memory, Input Lab, Python packages) are
  Nori `Modal`s too.
- Profiles, Scripts, Macro editor, Macro Wheel editor: identical layout to UniHub, now themed by the
  active skin and using Nori buttons, inputs, tabs, sliders and chips.

## Visual verification

Headless Chrome screenshots at 1440×900 of the dev build and a live WebView2 capture of the
installed Tauri window connected to the resident driver (G502 HERO, 11 detected buttons, VIEW 1 with
8 callouts and VIEW 2 with 3 callouts, no overlapping labels; clicking a callout opens the button
inspector) confirmed the layout. The Assignments-only card fallback was checked by forcing the
no-picture path (11 auto-detected cards, group headings, click-to-select) while the Home lobby kept
its vector mouse illustration.

## Explicitly not restored

- Mouse appearance modal, finish picker, selectable illustration variants and drag-to-move pieces
  (`application/x-unihub-piece`)
- Resident WebView2 in the driver, bundled Python runtime, PostHog telemetry
- `tools/check-legacy.mjs` enforces the removed-scope markers on every run
