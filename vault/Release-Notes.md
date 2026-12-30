# HY 4.1 Flash - Release Notes (4.1.0)

Generated: 2026-12-30T16:49:53.124Z
Branch: `HY-4.1-Flash` on `Astra123489/openmouse` (fork of `OpenMouse-Project/openmouse`)
**Merge policy: NO MERGE TO `main` until user sign-off.**

## What changed

- Rebuilt as a **Rust native resident driver** plus an **on-demand Tauri 2 / React 19 config window**
  with strict destroy-on-close (WebView2 is destroyed when the window closes, never hidden).
- **UI base is the complete previous UniHub UI** (App, components, pages, store, lib, styles) copied
  into the branch, then upgraded: `lib/backend.ts`, `lib/hardware.ts` and `lib/hid.ts` speak the
  driver named-pipe IPC; `DeviceGlyph` and `DeviceControlMap` replace the mouse artwork. Nori UI
  stays vendored in `vendor/nori-ui` for component reuse.
- Adopted OpenMouse multi-brand HID filters: **65 vendors / 836 valid filters**
  with automatic detection and `WM_DEVICECHANGE` hotplug. The registry is embedded in the driver at
  compile time, and vendor-wide wildcard filters (Logitech HID++) are supported.
- Removed the mouse appearance modal, mouse illustrations, draggable button-piece customization,
  bundled Python runtime, resident WebView2 and PostHog telemetry.
- Stability contract: sub-1 ms hook callback budget, dedicated hook thread, lock-free telemetry,
  1 s watchdog with verified hook reinstall, zero focus theft, panic hotkey
  `Ctrl+Alt+Shift+Q`.

## Verified measurements

- Auto-detection on real hardware: Logitech G502 HERO (`046d:c08b`) detected over USB; `read_dpi`
  and `read_report_rate` returned real HID++ values through the pipe.
- IPC reliability: 12/12 device requests answered with their own `device_result` while the 1 s
  watchdog broadcast was active (broadcasts now reach only `Hello`-subscribed clients).
- Driver idle working set: **8.54 MB** peak / **2.64 MB** private bytes / 7 threads (target < 10 MB).
- Hook callback latency: p99 **~430 us**, max **~700 us** under synthetic input (budget 1000 us).
- Watchdog recovery after real hook-thread teardown: **0 ms** reinstall, **1** restart,
  **0** dropped events.
- Focus/IPC stress: **200/200** requests, **0** watchdog restarts, **0** window handles.
- Rust workspace tests: **87 passed**, 3 ignored (interactive/global-hook tests).
- Node checks: **5/5 passed**. Legacy guard: **PASS**.

## Known limitations

- Physical hardware verification requires the user's mice; `vault/Hardware-Verification.md` lists
  the per-VID matrix and manual procedure.
- Only Logitech HID++ has verified hardware write codecs; other vendors currently return
  `codec_pending` for write commands until their report descriptors are verified.

## Artefact checksums (SHA-256)

| File | Description | Size | SHA-256 |
| --- | --- | ---: | --- |
| `HY4Flash_4.1.0_x64-setup.exe` | Windows NSIS installer (driver + config window) | 2812.2 KB | `01aecf06b816a9bccf80a9a7c863a8e030af32d8ed4004fd19ae64f9b443224a` |
| `driver/target/release/hy4flash-driver.exe` | Resident native driver (release) | 2184.5 KB | `62a4cd23ce62422e094ef9ed6108088ff4d6a56be989e2868c6b42a7ee7b43de` |
| `ui/src-tauri/target/release/hy4flash-ui.exe` | On-demand config window shell (release) | 9346.5 KB | `f8cc590bab7137033a3bc55b8de6753b7621e8896d73722ef0e439f85bee8dc2` |
| `driver/registry/devices.toml` | Auto-detection HID registry | 49.8 KB | `fb7aeab601eb7e3ce3898c113aa6752b2d41b72b54be6e6a309b322ac2e68539` |
| `dist/assets/index-ChfJRp7I.js` | Config UI JS bundle (UniHub base + driver bridge) | 436.3 KB | `a492e1f2d850c64be1042a74a8bcb969b2dc2ec3512e0429caa5718a43f7b3f8` |
| `dist/assets/index-Cp5kBI9E.css` | Config UI CSS bundle (UniHub styles + autodetect) | 107.3 KB | `7e967a02d02bf0c83c16713e43261a7209ea4ea6c926f1bef93bc4a7c47f4ed0` |
