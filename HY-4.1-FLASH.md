# Kestrel (HY 4.1 Flash isolated branch)

> **Do not merge into `main` until Phase 6 sign-off.** Progress is tracked in `vault/progress.md`.

This branch is the from-scratch rebuild of the macro unit on top of the OpenMouse multi-brand protocol fork (`Astra123489/openmouse`, forked from `OpenMouse-Project/openmouse`). The product is branded **Kestrel** with a pixel-art mouse logo (`public/kestrel-logo.png`, packed into `ui/src-tauri/icons/icon.ico`); internal executable, IPC pipe and Tauri identifier names remain `hy4flash-*` for compatibility.

## Decisions

- **Architecture:** Rust native resident driver + on-demand Tauri 2 / React config window whose UI is the copied UniHub UI. See `vault/Architecture-Decision.md`.
- **Stability:** sub-1 ms hook callback, watchdog, zero focus theft, < 10 MB idle driver RAM. See `vault/Stability-Contract.md`.
- **Auto-detection:** 836 valid HID filters / 65 vendors generated from `@openmouse/protocol@0.95.0` into `driver/registry/devices.toml` (filters without a `pid` are vendor-wide wildcards, e.g. Logitech HID++), embedded into the driver at compile time. No manual device picker and no button-layout customizer.
- **UI:** the complete previous UniHub UI (`src/`) copied as the base, then upgraded: `lib/backend.ts`, `lib/hardware.ts`, `lib/hid.ts` and `lib/driver.ts` speak the driver's named-pipe IPC. **Nori UI is implemented:** `nori-ui/styles.css` is loaded and Nori components back the window primitives — `Toggle` → `Switch`, `Select` → portaled `Select`, toasts → `ToastProvider`/`useToast`, confirmations → `ConfirmDialog`, the settings / onboard / input-lab / packages dialogs → `Modal`, device info → `KeyValueGrid`, settings lists → `SettingsRow`, report rate → `PollingRateSelector`, plus `Alert`, `Button`, `IconButton`, `Tabs`, `SegmentedControl`, `Slider`, `ColorPicker`, `Input`, `Chip`, `Checkbox`, `Spinner`, `EmptyState` and `ErrorBoundary` — the remaining custom buttons, tabs, sliders, chips and search fields across Assignments, Profiles, Scripts, Macro editor, Macro Wheel, LIGHTSYNC, DPI and the top nav were converted to these components. `Settings → Appearance → Interface skin` switches between **UniHub classic** (dark/cyan/Inter, Nori tokens mapped onto the UniHub palette) and **Nori native** (matte dark, leaf green `#6da34d`, Nunito, squircle corners); the choice persists as `settings.ui_skin` in the driver config. The connected mouse is shown with its real product pictures (`components/DeviceMouseArt.tsx` + `lib/deviceArt.ts`: the G HUB G502 HERO front and side renders for `046d-c08b`, with button markers from G HUB metadata; Assignments copies G HUB's own callout screen 1:1 — a 1000×700 stage with the picture at G HUB's box (274.7×448.5 at x 355.6, y 215.9), label columns ending at x 77 / 917.8, rules with outer ticks at G HUB's measured rows bending into diagonal leaders to 14.4 px dots, Middle Click centred above the wheel with a vertical leader, and a `VIEW 1 / VIEW 2` switch between the top and side pictures), on the interactive Assignments page, mice without a registered picture use Nori's card-style button map (`ButtonMapGrid` / `Keycap` cards built from the auto-detected controls); the Home lobby and other preview stages keep the vector `MouseLayoutArt` illustration. Detection reports the G502 HERO's real 11 buttons, and `driver/src/spy.rs` arms the HID++ MouseButtonSpy so the firmware-only buttons (DPI Shift, DPI Up, DPI Down, Onboard Profile Cycle, Scroll Left/Right) reach the engine. The custom title bar (minimize, maximize/restore, close, drag) is enabled by explicit `core:window:allow-*` permissions in `ui/src-tauri/capabilities/default.json`. **Per-button raw input / game mode:** `Profiles → Application settings → Buttons left native for this app` lets you pick individual physical buttons (`LMB`, `RMB`, `MMB`, `B4`, `B5`) to pass straight through while that app is focused, so games like Valorant bind Middle Mouse itself while your other buttons keep injecting UniHub assignments; `Ctrl+Alt+Shift+R` (or `Settings → Input safety → Rebind mode`) still suspends all remapping for 30 s for apps you haven't configured (with a `RAW INPUT` badge in the top bar). The appearance modal, finish picker and drag-to-move pieces stay removed. Config window is **destroyed on close** — WebView2 is never resident during gameplay.

## Current foundation

- `driver/` — Rust core crate: shared device model, registry loader, JSON-lines IPC protocol, hook health types (`cargo test --manifest-path driver/Cargo.toml`, 4 tests passing).
- `driver/registry/devices.toml` — generated auto-detection table (`npm run sync:registry`).
- `tools/refresh-progress.mjs` + `tools/watch-progress.mjs` — Obsidian `vault/progress.md` auto-refresher.
- `vault/` — Obsidian vault with progress, architecture, stability contract, feature inventory, gaps and specs.

## Commands

```bash
npm ci
npm run sync:registry          # refresh HID detection table from @openmouse/protocol
npm run driver:test            # Rust workspace tests
npm run installer:build        # build HY4Flash_4.1.0_x64-setup.exe (NSIS)
npm run release:verify         # regenerate hardware matrix + release notes/checksums
npm run progress:refresh       # regenerate vault/progress.md once
npm run progress:watch         # auto-refresh after every edit
```
