# HY 4.1 Flash (isolated branch)

> **Do not merge into `main` until Phase 6 sign-off.** Progress is tracked in `vault/progress.md`.

This branch is the from-scratch rebuild of the macro unit on top of the OpenMouse multi-brand protocol fork (`Astra123489/openmouse`, forked from `OpenMouse-Project/openmouse`).

## Decisions

- **Architecture:** Rust native resident driver + on-demand Tauri 2 / React / Nori UI config window. See `vault/Architecture-Decision.md`.
- **Stability:** sub-1 ms hook callback, watchdog, zero focus theft, < 10 MB idle driver RAM. See `vault/Stability-Contract.md`.
- **Auto-detection:** 810 valid HID filters / 58 vendors generated from `@openmouse/protocol@0.95.0` into `driver/registry/devices.toml` (26 invalid upstream `NaN` entries skipped). No manual device picker, no mouse illustrations, no drag-and-drop button layout.
- **UI:** `Astra123489/nori-ui` v0.4.0 (80 components; all 25 gaps resolved locally in `G:/nori-ui`, pending push to GitHub). Config window is **destroyed on close** — WebView2 is never resident during gameplay, giving ~3–8 MB closed-window RAM.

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
