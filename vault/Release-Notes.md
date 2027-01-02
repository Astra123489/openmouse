# HY 4.1 Flash - Release Notes (4.1.0)

Generated: 2027-01-02T10:53:14.532Z
Branch: `HY-4.1-Flash` on `Astra123489/openmouse` (fork of `OpenMouse-Project/openmouse`)
**Merge policy: NO MERGE TO `main` until user sign-off.**

## What changed

- Rebuilt as a **Rust native resident driver** plus an **on-demand Tauri 2 / React 19 config window**
  with strict destroy-on-close (WebView2 is destroyed when the window closes, never hidden).
- **UI base is the complete previous UniHub UI** (App, components, pages, store, lib, styles) copied
  into the branch, then upgraded: `lib/backend.ts`, `lib/hardware.ts` and `lib/hid.ts` speak the
  driver named-pipe IPC. Nori UI stays vendored in `vendor/nori-ui` for component reuse.
- **Detected mouse picture**: the Devices card, Assignments, LIGHTSYNC and Device Settings show the
  connected mouse with its real product renders (`DeviceMouseArt` + `lib/deviceArt.ts`: the G HUB
  G502 HERO front and side renders for `046d-c08b`, with button markers taken from G HUB metadata).
  Assignments uses G HUB's callout layout — labels beside each button, Middle Click centered above
  the wheel with a vertical leader, and a `VIEW 1 / VIEW 2` switch between the top and side
  pictures (side view: DPI Shift, Forward, Back) — and accepts click/drop assignment on the picture;
  devices without a registered picture fall back to the vector `MouseLayoutArt` illustration.
- **G502 HERO button set and HID++ button spy**: detection reports the mouse's real 11 buttons
  (including DPI Shift and Onboard Profile Cycle). `driver/src/spy.rs` claims host mode, arms
  MouseButtonSpy (0x8110) and injects the firmware-only buttons (DPI Shift, DPI Down, DPI Up,
  Onboard Profile Cycle, Scroll Left/Right) into the engine, sharing one HID++ handle with device
  commands.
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
- Driver idle working set: **8.86 MB** peak / **2.83 MB** private bytes / 8 threads (target < 10 MB),
  including the HID++ button-spy thread.
- Hook callback latency: p99 **~430 us**, max **~700 us** under synthetic input (budget 1000 us).
- Watchdog recovery after real hook-thread teardown: **0 ms** reinstall, **1** restart,
  **0** dropped events.
- Focus/IPC stress: **200/200** requests, **0** watchdog restarts, **0** window handles.
- Rust workspace tests: **91 passed**, 3 ignored (interactive/global-hook tests).
- Node checks: **5/5 passed**. Legacy guard: **PASS**.

## Known limitations

- Physical hardware verification requires the user's mice; `vault/Hardware-Verification.md` lists
  the per-VID matrix and manual procedure.
- Only Logitech HID++ has verified hardware write codecs; other vendors currently return
  `codec_pending` for write commands until their report descriptors are verified.

## Artefact checksums (SHA-256)

| File | Description | Size | SHA-256 |
| --- | --- | ---: | --- |
| `HY4Flash_4.1.0_x64-setup.exe` | Windows NSIS installer (driver + config window) | 3016.8 KB | `d44ebdd06a98846855f6235b08dbe77774f2335ae976fd5d05c1062c09b7672e` |
| `driver/target/release/hy4flash-driver.exe` | Resident native driver (release) | 2227.0 KB | `afe59bebc0c959a6b42a79d29f86ecbeee82d718459c27c520bf547f12412368` |
| `ui/src-tauri/target/release/hy4flash-ui.exe` | On-demand config window shell (release) | 9555.0 KB | `9339374fbe791a02e5cea4cefe549690c0c75ba9c9c609413bd4593af14f7666` |
| `driver/registry/devices.toml` | Auto-detection HID registry | 49.8 KB | `fb7aeab601eb7e3ce3898c113aa6752b2d41b72b54be6e6a309b322ac2e68539` |
| `dist/assets/index-CxFaFzJ1.js` | Config UI JS bundle (UniHub base + driver bridge + mouse pictures) | 493.7 KB | `f9b65d12e0c94a6cf1f925efd389c7afb6b010978c7ed0cb731a9b7b129aa9e0` |
| `dist/assets/index-S_GvNv68.css` | Config UI CSS bundle (UniHub styles + mouse art) | 265.8 KB | `4c5251b1de2b3017ff286c0ee7524fe8f21408d2c9040d8a0e7f5b5af8c6048d` |
