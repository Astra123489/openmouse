# HY 4.1 Flash - Release Notes (4.1.0)

Generated: 2026-12-30T22:39:50.000Z
Branch: `HY-4.1-Flash` on `Astra123489/openmouse` (fork of `OpenMouse-Project/openmouse`)
**Merge policy: NO MERGE TO `main` until user sign-off.**

## What changed

- Rebuilt as a **Rust native resident driver** plus an **on-demand Tauri 2 / React 19 config window**
  with strict destroy-on-close (WebView2 is destroyed when the window closes, never hidden).
- **UI base is now the complete previous UniHub UI** (App, components, pages, store, lib, styles)
  copied into the branch, then upgraded: the data layer (`lib/backend.ts`, `lib/hardware.ts`,
  `lib/hid.ts`) speaks the driver named-pipe IPC; mouse appearance/illustration UI was removed;
  `DeviceGlyph` and `DeviceControlMap` replace the artwork. Nori UI remains vendored in
  `vendor/nori-ui` for component reuse.
- Adopted OpenMouse multi-brand HID filters: **58 vendors / 810 valid filters**
  with automatic detection and `WM_DEVICECHANGE` hotplug.
- Removed the mouse appearance modal, mouse illustrations, draggable button-piece customization,
  bundled Python runtime, resident WebView2 and PostHog telemetry.
- Stability contract: sub-1 ms hook callback budget, dedicated hook thread, lock-free telemetry,
  1 s watchdog with verified hook reinstall, zero focus theft, panic hotkey
  `Ctrl+Alt+Shift+Q`.

## Verified measurements

- Driver idle working set: **8.54 MB** peak / **2.64 MB** private bytes / 7 threads (target < 10 MB).
- Hook callback latency: p99 **~430 us**, max **~700 us** under synthetic input (budget 1000 us).
- Watchdog recovery after real hook-thread teardown: **0 ms** reinstall, **1** restart,
  **0** dropped events.
- Focus/IPC stress: **200/200** requests, **0** watchdog restarts, **0** window handles.
- Rust workspace tests: **86 passed**, 3 ignored (interactive/global-hook tests).
- Node checks: **5/5 passed**. Legacy guard: **PASS**.

## Known limitations

- Physical hardware verification requires the user's mice; `vault/Hardware-Verification.md` lists
  the per-VID matrix and manual procedure.
- Only Logitech HID++ has verified hardware write codecs; other vendors currently return
  `codec_pending` for write commands until their report descriptors are verified.

## Artefact checksums (SHA-256)

| File | Description | Size | SHA-256 |
| --- | --- | ---: | --- |
| `HY4Flash_4.1.0_x64-setup.exe` | Windows NSIS installer (driver + config window) | 2807.0 KB | `17c6c5605fed4d6b9c985ef7d5b01a7e6f7eaf50d3a2d2378a55e865c2f516d4` |
| `driver/target/release/hy4flash-driver.exe` | Resident native driver (release) | 2133.0 KB | `c1256dac3bdd021fe340528b4b5fda5432469a33b31be94e022736d38c76f1d8` |
| `ui/src-tauri/target/release/hy4flash-ui.exe` | On-demand config window shell (release) | 9346.5 KB | `58028de4e4ca7231c91addf62921c8239bb6468ab32cedff92174d95feed1a20` |
| `driver/registry/devices.toml` | Auto-detection HID registry | 48.3 KB | `3a70c837f5e6fa9e87f45bf6cd14abc9eb5c584ed64a6253f3fb0b7ac437ad8e` |
| `dist/assets/index-ChfJRp7I.js` | Config UI JS bundle (UniHub base + driver bridge) | 436.3 KB | `a492e1f2d850c64be1042a74a8bcb969b2dc2ec3512e0429caa5718a43f7b3f8` |
| `dist/assets/index-Cp5kBI9E.css` | Config UI CSS bundle (UniHub styles + autodetect) | 107.3 KB | `7e967a02d02bf0c83c16713e43261a7209ea4ea6c926f1bef93bc4a7c47f4ed0` |
