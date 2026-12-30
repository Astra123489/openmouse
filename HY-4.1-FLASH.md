# HY 4.1 Flash (isolated branch)

> **Do not merge into `main` until Phase 6 sign-off.** Progress is tracked in `vault/progress.md`.

This branch is the from-scratch rebuild of the macro unit on top of the OpenMouse multi-brand protocol fork (`Astra123489/openmouse`, forked from `OpenMouse-Project/openmouse`).

## Decisions

- **Architecture:** Rust native resident driver + on-demand Tauri 2 / React config window whose UI is the copied UniHub UI. See `vault/Architecture-Decision.md`.
- **Stability:** sub-1 ms hook callback, watchdog, zero focus theft, < 10 MB idle driver RAM. See `vault/Stability-Contract.md`.
- **Auto-detection:** 836 valid HID filters / 65 vendors generated from `@openmouse/protocol@0.95.0` into `driver/registry/devices.toml` (filters without a `pid` are vendor-wide wildcards, e.g. Logitech HID++), embedded into the driver at compile time. No manual device picker and no button-layout customizer.
- **UI:** the complete previous UniHub UI (`src/`) copied as the base, then upgraded: `lib/backend.ts`, `lib/hardware.ts`, `lib/hid.ts` and `lib/driver.ts` speak the driver's named-pipe IPC. The connected mouse is shown with its real product pictures (`components/DeviceMouseArt.tsx` + `lib/deviceArt.ts`: the G HUB G502 HERO front and side renders for `046d-c08b`, with button markers from G HUB metadata; Assignments uses G HUB's callout layout — labels beside each button, Middle Click centered above the wheel with a vertical leader, and a `VIEW 1 / VIEW 2` switch between the top and side pictures), falling back to the vector `MouseLayoutArt` illustration for devices without a registered picture. Detection reports the G502 HERO's real 11 buttons, and `driver/src/spy.rs` arms the HID++ MouseButtonSpy so the firmware-only buttons (DPI Shift, DPI Up, DPI Down, Onboard Profile Cycle, Scroll Left/Right) reach the engine. The appearance modal, finish picker and drag-to-move pieces stay removed. Nori UI stays vendored in `vendor/nori-ui` (80 components). Config window is **destroyed on close** — WebView2 is never resident during gameplay.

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
