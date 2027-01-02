# HY 4.1 Flash - Release Notes (4.1.0)

Generated: 2027-01-02T10:06:56.341Z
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
| `HY4Flash_4.1.0_x64-setup.exe` | Windows NSIS installer (driver + config window) | 3008.8 KB | `776e5131caf2b71747296a56595feb23f87c11b431741d8e6bf21f9a342fb006` |
| `driver/target/release/hy4flash-driver.exe` | Resident native driver (release) | 2213.5 KB | `6d8f1bc00d582d90d2cd748a48059de635a7d196afa41e8fa0938c8246db2459` |
| `ui/src-tauri/target/release/hy4flash-ui.exe` | On-demand config window shell (release) | 9554.0 KB | `c837a54a46123277501bc6814ebe85482ab7dcc0aa321e4b81fab014eadf3835` |
| `driver/registry/devices.toml` | Auto-detection HID registry | 49.8 KB | `fb7aeab601eb7e3ce3898c113aa6752b2d41b72b54be6e6a309b322ac2e68539` |
| `dist/assets/index-CxaB3bCx.js` | Config UI JS bundle (UniHub base + driver bridge + mouse pictures) | 490.4 KB | `f221bcc2cb94416d4c8bd339c38d935b9b7de98089d750d7c8e2497dcd5248ef` |
| `dist/assets/index-fCoY56b9.css` | Config UI CSS bundle (UniHub styles + mouse art) | 265.4 KB | `bc7b5a887dc85c4495c56376508c8755b7f6fe6595e06a4ff0b29a98c5961af0` |
