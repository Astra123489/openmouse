# HY 4.1 Flash - Release Notes (4.1.0)

Generated: 2026-12-30T17:11:53.521Z
Branch: `HY-4.1-Flash` on `Astra123489/openmouse` (fork of `OpenMouse-Project/openmouse`)
**Merge policy: NO MERGE TO `main` until user sign-off.**

## What changed

- Rebuilt as a **Rust native resident driver** plus an **on-demand Tauri 2 / React 19 config window**
  with strict destroy-on-close (WebView2 is destroyed when the window closes, never hidden).
- **UI base is the complete previous UniHub UI** (App, components, pages, store, lib, styles) copied
  into the branch, then upgraded: `lib/backend.ts`, `lib/hardware.ts` and `lib/hid.ts` speak the
  driver named-pipe IPC. Nori UI stays vendored in `vendor/nori-ui` for component reuse.
- **Detected mouse picture**: the Devices card, Assignments, LIGHTSYNC and Device Settings show the
  connected mouse with its real product render (`DeviceMouseArt` + `lib/deviceArt.ts`, e.g. the
  G HUB G502 HERO front render for `046d-c08b`). Assignments draws callout lines from each detected
  button to its current action and accepts click/drop assignment on the picture; devices without a
  registered picture fall back to the vector `MouseLayoutArt` illustration.
- Adopted OpenMouse multi-brand HID filters: **65 vendors / 836 valid filters**
  with automatic detection and `WM_DEVICECHANGE` hotplug. The registry is embedded in the driver at
  compile time, and vendor-wide wildcard filters (Logitech HID++) are supported.
- Removed the mouse appearance modal, finish picker, drag-to-move button pieces, bundled Python
  runtime, resident WebView2 and PostHog telemetry.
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
| `HY4Flash_4.1.0_x64-setup.exe` | Windows NSIS installer (driver + config window) | 2883.4 KB | `e99246298fd27cc8b1ba7e6e03734666d93c7536a23de3d98a0ae31ffada4b7b` |
| `driver/target/release/hy4flash-driver.exe` | Resident native driver (release) | 2184.5 KB | `62a4cd23ce62422e094ef9ed6108088ff4d6a56be989e2868c6b42a7ee7b43de` |
| `ui/src-tauri/target/release/hy4flash-ui.exe` | On-demand config window shell (release) | 9415.0 KB | `da31f44fe4664eb1aa258af263adce206e50eaf67952463e3a0568382bf2c9e8` |
| `driver/registry/devices.toml` | Auto-detection HID registry | 49.8 KB | `fb7aeab601eb7e3ce3898c113aa6752b2d41b72b54be6e6a309b322ac2e68539` |
| `dist/assets/index-BKysaJRm.js` | Config UI JS bundle (UniHub base + driver bridge + mouse pictures) | 457.4 KB | `5cc14c29565b9587d3e24dca4e26dd7d45d55ffaad82e572117fe025f4a35c81` |
| `dist/assets/index-j7Jjeny2.css` | Config UI CSS bundle (UniHub styles + mouse art) | 106.9 KB | `878fbe7382dbc5dd7b9116cb234b0c5a25add5065c6fd002a100d16caa272e73` |
