# Nori UI

A matte, dark, squircle React component library and design system — extracted from Macro Wheel's **Duolingo dark** skin (Freebuff-inspired neutral dark ramp, leaf green `#6da34d`, Nunito 500–700, ring + ledge controls) and generalised so any project can use it.

- **Framework:** React 18 / 19 + TypeScript
- **Styling:** Plain CSS custom properties (`--nori-*`) and `.nori-*` classes — **no Tailwind required**, works in Vite, Tauri, Next.js or plain HTML.
- **Font:** Nunito is embedded inside the built CSS (SIL Open Font License) — zero font setup.
- **Scope:** Dark matte theme out of the box. Re-theme by overriding `--nori-*` variables.
- **Version:** 0.4.0 — 80 components (55 core + 25 device-configuration components from the HY 4.1 Flash gap analysis).

## Install in another project

Because this repository is private and not published to npm, install it directly from GitHub or link it locally:

```bash
# Option A — from GitHub (the `prepare` script builds dist/ automatically on install)
npm install github:Astra123489/nori-ui

# Option B — local folder alongside your project (e.g. both live under G:/)
npm install file:../nori-ui
```

> After changing `nori-ui` locally and installing via `file:../nori-ui`, run `npm run build` inside `nori-ui` and restart your bundler (or use a symlink via `npm link`). For GitHub installs, push a commit and run `npm install github:Astra123489/nori-ui#<commit>`.

## Usage

Import the stylesheet **once** at your app's entry point (or use the prebuilt bundle CSS):

```tsx
// src/main.tsx (development / monorepo source import)
import 'nori-ui/styles.css';
import { Button, Input, Switch, SegmentedControl } from 'nori-ui';

export function App() {
  return (
    <div className="nori-root" style={{ minHeight: '100vh', padding: 24 }}>
      <Input label="Profile name" placeholder="e.g. Studio Wheel" />
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <Button variant="primary">Publish</Button>
        <Button>Cancel</Button>
      </div>
    </div>
  );
}
```

Wrap a container in `nori-root` (or put it on `<html>` / `<body>`) to get Nunito, matte surface background, squircle corners and the default dark text/selection colours.

### Pure CSS (no React)

You can use the theme without React components:

```css
@import 'nori-ui/tokens.css'; /* or './node_modules/nori-ui/dist/tokens.css' */
/* Tokens use `url()` font paths only in the source; built dist/nori-ui.css embeds the font. */
```

Or use `.nori-button`, `.nori-input`, etc. from `nori-ui/styles.css` directly on HTML elements.

## Components included (80)

Nori UI exports **80 React components** (plus the `useToast` hook and TypeScript prop types). Dark matte theme out of the box, no Tailwind dependency.

| Category | Components |
| --- | --- |
| Actions | `Button` (`primary` / `secondary` / `danger` / `ghost`, `loading`), `IconButton` |
| Selection | `SegmentedControl` (sliding green pill + arrow keys), `Chip`, `Tabs` |
| Core forms | `Input` (with `clearable`), `Textarea`, `Select` (custom raised-trigger dropdown, portaled listbox, green-tint selected row — never opens the OS popup, works inside Modals), `Field`, `Checkbox`, `Switch` (label/hint row), `Slider` (squarish knob) |
| Rich & desktop inputs | `SelectMenu` (portaled rich dropdown with meta, badges, green-tint selected row, checkmarks & optional search), `Combobox` (free text + suggestions), `NumberInput` (steppers + clamping), `ShortcutRecorder` (captures `Ctrl+Shift+K`, Esc cancels, Backspace clears), `ColorPicker` (swatches + hex + native picker) |
| Badges, tags & identity | `Badge`, `Keycap`, `KeyCombo`, `Tag` (removable label pill), `Avatar` (initials/image + status dot), `StatusDot` |
| Cards & panels | `Card`, `Panel`, `Accordion` (single or multi open), `Stat` |
| Feedback & loading | `Alert`, `ProgressBar` (determinate + indeterminate), `Spinner`, `Skeleton`, `EmptyState` |
| Overlays & menus | `DropdownMenu`, `ContextMenu` (viewport-clamped right-click menu), `SelectMenu`, `Popover`, `Modal` (24px squircle dialog, Escape + focus trap), `ConfirmDialog`, `Drawer` (slide-over panel), `Tooltip` |
| Toasts & commands | `Toast` + `ToastProvider` (+ `useToast`, pause-on-hover, auto-dismiss), `CommandPalette` (grouped Ctrl+K launcher with token filtering) |
| Data & consoles | `Table` (typed columns, row selection, empty state), `LogConsole` (level colours, stick-to-bottom, copy/clear) |
| Navigation & flow | `Breadcrumb`, `Pagination` (ellipsis window), `Stepper` |
| Desktop app chrome & layout | `TitleBar` (`data-tauri-drag-region` + min/max/close controls), `Toolbar`, `StatusBar`, `Sidebar`, `SplitPane` (drag + keyboard resize, recessed-groove handle that appears only on hover/focus/drag), `Separator` |
| Scrolling & files | `ScrollArea` (hover/scroll-only overlay scrollbar, no layout gutter), `FileDropzone` (drag-and-drop + click browse + extension filter) |

### Device configuration kit — HY 4.1 Flash (25 components, added in v0.4.0)

Built from the HY 4.1 Flash gap analysis. **No drag-and-drop and no mouse artwork anywhere** — reordering is button/keyboard only and devices are represented by text, Keycaps and badges.

| Priority | Components |
| --- | --- |
| P0 — blocking | `DeviceTile` (auto-detected device card, monospace VID/PID, support notice → diagnostics), `DetectorStatus` (live hotplug strip, never steals focus), `ButtonMapGrid` (read-only physical button map, click-to-edit Popover, arrow-key grid navigation), `ActionPicker` (searchable categorised selector with key/chord capture and disabled-with-reason categories), `DpiStageEditor` (1–5 stages, active stage, per-stage colour, duplicate-proof DPI snapping), `MacroStepList` (record / play / edit / reorder / delete timeline with active-step highlight), `HookHealthIndicator` (hook state, p99 µs, dropped events, watchdog restarts, uptime, driver RAM; `–` when unreported), `OverlaySurface` (focusless always-on-top overlay primitive for the radial wheel), `ErrorBoundary` (crash containment with Retry + `onError` hook for LogConsole) |
| P1 — feature parity | `WheelMenuEditor` (radial preview + reorderable segments + embedded ActionPicker), `LightingEffectEditor` (effect / colour / brightness / speed / direction / per-zone), `ProfileSwitcher` (active profile, lock, bound apps, actions menu), `AppProfileBinding` (searchable app → profile table), `BatteryGauge` (level, charging, estimate, history sparkline), `CapabilityBadge` (verified / experimental / read-only / unsupported with reason + source tooltip), `ReorderableList` (accessible up/down + Alt+Arrow reorder), `MouseButtonRecorder` (physical buttons, wheel, chords), `SettingsRow` (title + description + control), `CodeEditor` (Python/JS highlight, line numbers, Run/Stop, pairs with `LogConsole`), `PollingRateSelector` (125–8000 Hz gated by device capability) |
| P2 — robustness & scale | `VirtualTable` (windowed table for 400+ row registries), `KeyValueGrid` (HID reports / descriptors, monospace + copy), `MomentaryToggle` (G-Shift hold / toggle), `LiveMeter` (threshold-coloured live metric + sparkline), `TrayMenuDescriptor` (+ `buildTrayMenuDescriptor`, `trayMenuToWin32` for the native Win32 tray contract) |

Shared action vocabulary exported alongside them: `Action`, `ActionSummary`, `ActionCategory`, `ActionPickerOptions`, `ACTION_CATEGORIES`, `ACTION_CATEGORY_LABELS`, `ACTION_PRESETS`, `describeAction`, `summarizeAction`.

Nori UI is **dark-only by design** (matching Macro Wheel Studio's Duolingo dark skin). To re-theme, override the `--nori-*` custom properties on `:root`.

## OpenUI review — what was borrowed

Before building the gap-list components, the [OpenUI](https://github.com/thesysdev/openui) React UI library (`@openuidev/react-ui`, ~65 components: Accordion, Card, Table, EditableTable, CodeBlock, FormControl, MetricIndicator, OptionCards, EntityList, Charts, Callout, Steps, ToggleGroup, …) was reviewed as a reference. Most of the HY 4.1 Flash kit is desktop/device-specific and has no OpenUI counterpart, so those pieces were composed from Nori primitives. Where OpenUI did have a useful pattern, it shaped the API:

| OpenUI pattern | Where it landed in Nori UI |
| --- | --- |
| `MetricIndicator` — single headline value, optional previous value / trend / subtext, tabular numerals, explicit empty state | `LiveMeter`, `BatteryGauge`, `HookHealthIndicator` (one value per tile, unit suffix, `–` when telemetry is missing, tone driven by thresholds) |
| `FormControl` — label + control + hint/error context wrapper | `SettingsRow` (title + description + capability badge on the left, control on the right) |
| `CodeBlock` — header copy/action button over a highlighted block | `CodeEditor` (header with language badge + Run/Stop; token-coloured `<pre>` layer under a transparent textarea, no syntax-highlighter dependency) |
| `EditableTable` — inline cell editing inside a data table | `AppProfileBinding` (per-row Combobox bound to the app, exact-name binding, clear to unbind), `KeyValueGrid` |
| `OptionCards` / `RadioGroup` — choosing one option from a set of cards | `ActionPicker` search results + category SelectMenu, `PollingRateSelector` (unsupported rates stay visible but disabled) |
| `Callout` — inline state explanation with an action | `HookHealthIndicator` alerts, `DeviceTile` unsupported notice with a Diagnostics link, `CapabilityBadge` reason tooltip |

Deliberately **not** borrowed: OpenUI's generative-UI language/prompt layer and its chat-centric blocks — Nori stays a plain React component library with zero runtime dependencies.

## OpenUI review notes for future batches

- OpenUI's component APIs favour a single `variant` string and forwardRef everywhere; Nori keeps its existing `tone`/`variant` conventions instead of copying names.
- OpenUI relies on Tailwind/SCSS + `clsx`; Nori's plain `.nori-*` CSS and `--nori-*` tokens were kept so the bundle stays dependency-free.

## Design tokens

All tokens live in [`src/styles/tokens.css`](src/styles/tokens.css) and are prefixed with `--nori-`:

- **Surfaces:** `--nori-bg` (`#080908`), `--nori-surface`, `--nori-panel`, `--nori-card`, `--nori-popover`, `--nori-raised`, `--nori-track`
- **Accent:** `--nori-accent` (`#6da34d`), `--nori-accent-hover` (`#578c32`), `--nori-accent-deep` (`#3f6c11`), `--nori-accent-soft` (`#99bf82`)
- **Danger:** `--nori-danger` (`#c93b44`), `--nori-danger-dark` (`#9a2b32`)
- **Elevation:** `--nori-elev-raise` (1.5px outer ring + 3px drop), `--nori-elev-accent` (3px accent ledge), plus `-sm` and `-press` states
- **Radii:** 4 / 6 / 10 / 12 / 14 / 16 / 20 / 24px, rendered as squircles via `corner-shape: squircle` (Chromium 139+; graceful fallback to normal radius elsewhere)

## Develop this library

```bash
npm install
npm run dev        # interactive showcase gallery at http://localhost:5173
npm run typecheck
npm test           # 7 suites, 123 tests (incl. batch3.test.tsx / batch4.test.tsx for the device kit)
npm run build      # outputs dist/nori-ui.js, dist/nori-ui.css, dist/tokens.css, dist/*.d.ts
```

## Later: using Nori UI inside Macro Wheel

Macro Wheel is intentionally **not** coupled to this repo yet. When you are ready to migrate Macro Wheel's Studio components onto Nori UI, install `nori-ui` in `G:/macrowheel` and swap `mw-button` / `mw-input` / `mw-switch` usage over component by component.

## License

MIT for the code. Nunito is licensed under the SIL Open Font License 1.1 (see `src/styles/fonts/Nunito-OFL.txt`).
