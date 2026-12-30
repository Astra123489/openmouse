---
title: Nori UI - Missing Components for HY 4.1 Flash
tags: [nori-ui, component-gaps, spec]
---

# Nori UI gap analysis

> [!success] Resolved 2026-12-30
> All 25 components below were implemented in local `G:/nori-ui` v0.4.0 (80 components total, `npm run typecheck` clean, 123/123 tests pass, `npm run build` OK). GitHub `Astra123489/nori-ui` main is still at v0.3.0 / 55 components until those changes are committed and pushed. This file is retained as the component contract and design rationale.

**Library audited:** `Astra123489/nori-ui` v0.3.0 (55 React components, CSS custom properties, Nunito, dark matte squircle, MIT).
**Consumer:** HY 4.1 Flash config UI (Tauri 2 + React 19).
**Design constraint:** no drag-and-drop button customization, no selectable mouse illustrations. All reordering must be button/keyboard based; device representation is text/badge driven from auto-detection.

## Summary

| Priority | Count | Meaning |
| --- | ---: | --- |
| P0 | 9 | Required for core HY 4.1 Flash screens; cannot ship UI without them |
| P1 | 11 | Needed for full feature parity with current UniHub / OpenMouse |
| P2 | 5 | Quality-of-life / robustness |

Nori UI already covers: `Button`, `IconButton`, `SegmentedControl`, `Input`, `Field`, `Textarea`, `Select`, `Checkbox`, `Switch`, `Slider`, `SelectMenu`, `Combobox`, `NumberInput`, `ShortcutRecorder`, `ColorPicker`, `Badge`, `Keycap`, `KeyCombo`, `Tag`, `Avatar`, `StatusDot`, `Card`, `Panel`, `Accordion`, `Stat`, `Alert`, `ProgressBar`, `Spinner`, `Skeleton`, `EmptyState`, `DropdownMenu`, `ContextMenu`, `Popover`, `Modal`, `ConfirmDialog`, `Drawer`, `Tooltip`, `Toast`/`ToastProvider`/`useToast`, `CommandPalette`, `Table`, `LogConsole`, `Breadcrumb`, `Pagination`, `Stepper`, `SplitPane`, `Toolbar`, `StatusBar`, `TitleBar`, `Sidebar`, `Separator`, `ScrollArea`, `FileDropzone`.

---

## P0 - Blocking gaps

### 1. `DeviceTile` (auto-detected device card)
- **Why:** Replaces the old "choose a mouse illustration" home screen. Shows the physically detected mouse, not a user-picked picture.
- **Props:** `device: { id, name, vendor, vid, pid, connection: 'usb'|'2.4g'|'bt', battery?: number, charging?: boolean, activeProfile?: string, dpi?: number, pollingHz?: number, support: 'verified'|'experimental'|'read-only'|'unsupported' }`, `selected?: boolean`, `onSelect`, `onOpen`, `onForget`, `onReconnect`.
- **Composition:** `Card`, `Badge`, `StatusDot`, `Stat`, `DropdownMenu`.
- **Behaviour:** No artwork, no drag handle; VID/PID shown in monospace meta line; unsupported state explains why and links to diagnostics.

### 2. `DetectorStatus` (hotplug / scan status strip)
- **Why:** Auto-detection is the core UX change; user needs to see live scan, plug/unplug and match results.
- **Props:** `state: 'scanning'|'connected'|'no-device'|'unsupported'|'error'`, `message`, `deviceCount`, `lastScanAt`, `onRetry`, `onEnableAccess`.
- **Composition:** `StatusBar`, `StatusDot`, `Spinner`, `Button`.
- **Behaviour:** Does not steal focus; no modal on device unplug.

### 3. `ButtonMapGrid` (read-only physical button map + click-to-edit)
- **Why:** Replaces drag-and-drop button customization. Buttons are populated from auto-detected device capability (left/right/middle/back/forward/DPI/wheel/side buttons), each cell opens `ActionPicker` in a `Popover`.
- **Props:** `buttons: Array<{ id, label, group, assigned: ActionSummary, supported: boolean, locked?: boolean }>`, `shiftLayer?: boolean`, `onSelectButton`, `onReset`, `onChangeLayer`.
- **Composition:** `Panel`, `Badge`, `Keycap`, `Popover`, `Tooltip`.
- **Behaviour:** Strictly no drag-and-drop, no SVG mouse silhouette; accessible grid with keyboard navigation.

### 4. `ActionPicker` (categorized action selector)
- **Why:** Every mapped button, macro trigger, wheel segment and profile action needs one consistent picker.
- **Props:** `value?: Action`, `categories: Array<'key'|'combo'|'mouse'|'media'|'system'|'macro'|'script'|'profile'|'scroll'|'text'|'launch'|'wheel'|'disable'>`, `macros`, `scripts`, `profiles`, `onChange`, `disabled`.
- **Composition:** `SelectMenu`, `ShortcutRecorder`, `Input`, `KeyCombo`.
- **Behaviour:** Searchable, supports key/chord capture, shows unsupported categories as disabled with reason tooltip.

### 5. `DpiStageEditor` (multi-stage DPI list)
- **Why:** Present in both UniHub and OpenMouse; no Nori component handles 1–5 stages with active-stage selection and per-stage colour.
- **Props:** `stages: Array<{ index, dpi, color?, enabled }>`, `activeIndex`, `min`, `max`, `step`, `capabilities`, `onChange`, `onActivate`.
- **Composition:** `SegmentedControl`, `NumberInput`, `ColorPicker`, `Switch`, `IconButton`, `ReorderableList` (P1).
- **Behaviour:** Button-based reorder (up/down), no drag-and-drop; prevents duplicate/overlapping DPI values.

### 6. `MacroStepList` (macro timeline / sequence editor)
- **Why:** Core UniHub feature (record, insert, delete, delay, repeat, cancel-on-release).
- **Props:** `steps: Array<{ id, kind: 'key-down'|'key-up'|'mouse-down'|'mouse-up'|'wheel'|'delay'|'wait'|'text', payload, delayMs }>`, `selectedId`, `onChange`, `onReorder`, `onRecord`, `onPlay`.
- **Composition:** `ScrollArea`, `Input`, `NumberInput`, `KeyCombo`, `IconButton`, `ReorderableList`.
- **Behaviour:** Keyboard accessible reorder; no drag-and-drop; highlights active step during playback.

### 7. `HookHealthIndicator` (driver stability monitor)
- **Why:** The user's top priority is never losing focus/input. Health must be visible: hook installed, callback p99 µs, dropped events, watchdog restarts, uptime, driver RAM.
- **Props:** `health: { hookInstalled, watchdogRestarts, callbackP99Us, droppedEvents, uptimeSec, driverRssKb, lastHookLostAt? }`, `onDiagnose`.
- **Composition:** `StatusDot`, `Stat`, `Tooltip`, `Alert`.
- **Behaviour:** Never shows fake numbers; uses `–` when telemetry is unavailable (matches OpenMouse "real data only" rule).

### 8. `OverlaySurface` (focusless always-on-top overlay primitive)
- **Why:** Radial wheel menu must render above a fullscreen game without ever taking focus (`WS_EX_NOACTIVATE | WS_EX_TOPMOST | WS_EX_LAYERED`, `SW_SHOWNOACTIVATE`). Nori has `Modal`/`Drawer` but both are focus-trapping, which is unsafe in games.
- **Props:** `open`, `monitor`, `focusable?: false`, `clickThrough?: boolean`, `transparent?: true`, `onDismiss`, `children`.
- **Behaviour:** No focus trap, no `set_focus`, no ESC stealing foreground; used for the radial wheel overlay.

### 9. `ErrorBoundary` (React failure containment)
- **Why:** A UI crash must never take down the resident driver. Driver is a separate process, but the config window needs graceful recovery.
- **Props:** `fallback?: (error, reset) => ReactNode`, `onError`, `children`.
- **Behaviour:** Logs to `LogConsole`, offers Retry without restarting the driver.

---

## P1 - Full feature parity

| # | Component | Why needed | Key props / composition |
| --- | --- | --- | --- |
| 10 | `WheelMenuEditor` | Radial wheel segment editing without drag-and-drop | `segments: Array<{ id, label, action, color }>`, `preview`, `onChange`; `ReorderableList` + `ActionPicker` + `ColorPicker` |
| 11 | `LightingEffectEditor` | RGB effect, colour, brightness, speed, direction, per-zone | `effect`, `zones`, `capabilities`, `onChange`; `SegmentedControl` + `ColorPicker` + `Slider` |
| 12 | `ProfileSwitcher` | Profile list + active state + per-app bindings + lock | `profiles`, `activeId`, `locked`, `bindings`, `onSelect`, `onLock`; `SelectMenu` + `Badge` + `DropdownMenu` |
| 13 | `AppProfileBinding` | Foreground app/game → profile row with process icon and search | `apps`, `profiles`, `onBind`; `Table`, `Combobox`, `Avatar` |
| 14 | `BatteryGauge` | Battery level, charging, history sparkline | `level`, `charging`, `samples`, `estimateMinutes`; `Stat` + inline SVG sparkline |
| 15 | `CapabilityBadge` | OpenMouse support state per feature (verified / experimental / read-only / unsupported) | `state`, `reason`, `source`; `Badge` + `Tooltip` |
| 16 | `ReorderableList` | Accessible up/down + keyboard reorder, **no drag-and-drop** | `items`, `onReorder`, `renderItem`, `disabled` |
| 17 | `MouseButtonRecorder` | Capture physical mouse button / wheel / chord for `ShortcutRecorder` gap | `value`, `onCapture`, `cancelKey`, `maxButtons`; `Keycap` + `Badge` |
| 18 | `SettingsRow` | Title + description left, control right (OpenMouse settings layout) | `title`, `description`, `control`, `disabled`, `capability` |
| 19 | `CodeEditor` | Optional Python script editor with syntax highlight, line numbers, run/stop | `value`, `language`, `onChange`, `onRun`, `onStop`, `readOnly`; pairs with existing `LogConsole` |
| 20 | `PollingRateSelector` | 125–8000 Hz selector gated by device capability | `supportedHz`, `value`, `onChange`; `SegmentedControl` + `CapabilityBadge` |

---

## P2 - Robustness & scale

| # | Component | Why needed | Key props / composition |
| --- | --- | --- | --- |
| 21 | `VirtualTable` | OpenMouse registry has 400+ devices; Nori `Table` is not virtualized | `rows`, `rowHeight`, `height`, `columns`, `onRowClick` |
| 22 | `KeyValueGrid` | Raw HID reports / diagnostics / device descriptors | `entries`, `copyable`, `monospace` |
| 23 | `MomentaryToggle` | G-Shift / shift-layer hold indicator and toggle | `active`, `mode: 'hold'|'toggle'`, `onChange`; `Button` + `StatusDot` |
| 24 | `LiveMeter` | Compact live metric (polling Hz, latency µs, RAM MB) with threshold colour | `value`, `unit`, `min`, `max`, `thresholds`, `history` |
| 25 | `TrayMenuDescriptor` | Windows tray menu contract (open settings, pause hook, profiles, exit) | `items`, `onSelect`; native Win32 menu implementation + Nori type contract |

---

## Notes for updating Nori UI itself

1. All new components must follow existing Nori tokens (`--nori-*`) and squircle radii; no Tailwind, no hardcoded hex.
2. Keep `nori-ui` dark-only and React 18/19 compatible; add each component to `src/index.ts` with prop types exported.
3. Add Vitest + Testing Library tests alongside each component (the library already has `batch1.test.tsx`, `batch2.test.tsx`, `components.test.tsx`, `picks.test.tsx`, `rework.test.tsx`).
4. **Do not add drag-and-drop or mouse-illustration components** for this project; HY 4.1 Flash explicitly removes them.
5. Once implemented, bump `nori-ui` version and install into the `HY-4.1-Flash` branch via `npm install github:Astra123489/nori-ui#<commit>` or `file:../nori-ui`.
