# HY 4.1 Flash - Release Notes (4.1.0)

Generated: 2026-12-30T15:50:46.120Z
Branch: `HY-4.1-Flash` on `Astra123489/openmouse` (fork of `OpenMouse-Project/openmouse`)
**Merge policy: NO MERGE TO `main` until user sign-off.**

## What changed

- Rebuilt from scratch as a **Rust native resident driver** plus an **on-demand Tauri 2 / React 19 /
  Nori UI v0.4.0 config window** with strict destroy-on-close (WebView2 is destroyed when the window
  closes, never hidden).
- Adopted OpenMouse multi-brand HID filters: **58 vendors / 810 valid filters**
  with automatic detection and `WM_DEVICECHANGE` hotplug.
- Removed drag-and-drop button customization, mouse illustrations, bundled Python runtime,
  resident WebView2 and PostHog telemetry.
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
| `HY4Flash_4.1.0_x64-setup.exe` | Windows NSIS installer (driver + config window) | 2513.8 KB | `2a32bdc691d6cf02440fef6e494cc6aff14e1f1c5bd5c7795923c2c8dd5c22e7` |
| `driver/target/release/hy4flash-driver.exe` | Resident native driver (release) | 2133.0 KB | `c1256dac3bdd021fe340528b4b5fda5432469a33b31be94e022736d38c76f1d8` |
| `ui/src-tauri/target/release/hy4flash-ui.exe` | On-demand config window shell (release) | 8707.0 KB | `ddfe20f584c04f3879f4daf4c64fecde0f39decb4fc31f570bb966784d707fe1` |
| `driver/registry/devices.toml` | Auto-detection HID registry | 48.3 KB | `3a70c837f5e6fa9e87f45bf6cd14abc9eb5c584ed64a6253f3fb0b7ac437ad8e` |
| `dist/assets/index-OCR0PTUc.js` | Config UI JS bundle | 344.6 KB | `96a5aeede509b03d79f61277596663961f52cc139a83924f162733c7460af08e` |
| `dist/assets/index-BrKpoKMb.css` | Config UI CSS bundle (nori-ui) | 145.4 KB | `1954cdb955d36820aee9d8e5aa29a7e352a8058c5f478155942c40d264a0c3a6` |
