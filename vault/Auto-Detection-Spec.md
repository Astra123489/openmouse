---
title: Auto-Detection Specification
tags: [auto-detection, hid, openmouse]
---

# Mouse auto-detection specification

Goal: the app knows which mouse is connected, configures itself automatically, and never asks the user to pick a mouse picture or drag buttons onto a layout.

## Detection pipeline

1. **Enumerate** HID devices via Win32 `HidD_GetAttributes` + `HidD_GetHidGuid` / `SetupDiGetClassDevs`, plus `hidapi` for feature reports. Capture VID, PID, usage page, usage, collection, serial, and friendly product string.
2. **Identify** by `(vid, pid, usage_page, usage)` against the OpenMouse `@openmouse/protocol` device registry (ported to Rust `driver/registry/devices.toml`). Disambiguate shared wireless receivers (e.g. Logitech Lightspeed, Razer HyperPolling, VXE/Aula 8K dongles) using receiver interface and sibling mouse matching.
3. **Classify** support level: `verified` (tested on hardware), `experimental` (codec implemented, untested), `read-only` (identification + basic info only), `unsupported` (unknown VID/PID, generic HID passthrough still works).
4. **Bind** the detected device to its stored profile (by stable device key: VID/PID + serial or receiver slot), load its button count and capability flags, and activate the matching protocol backend.
5. **Hotplug** via `WM_DEVICECHANGE` (`DBT_DEVICEARRIVAL` / `DBT_DEVICEREMOVECOMPLETE`) with a debounce window of 150 ms; re-enumerate on change, release held keys on removal, re-bind profile on arrival.
6. **Publish** the detected-device snapshot over named pipe `\\.\pipe\hy4flash` so any open UI renders the live state. The UI never performs detection itself.

## Data model

```rust
struct DetectedDevice {
    id: String,                  // stable key: vid:pid:serial or vid:pid:receiver-slot
    name: String,                // resolved from registry or HID product string
    vendor: String,
    vid: u16,
    pid: u16,
    usage_page: u16,
    connection: Connection,      // Usb | Receiver2_4G | Bluetooth
    support: SupportLevel,       // Verified | Experimental | ReadOnly | Unsupported
    capabilities: Capabilities,  // dpi, polling, lighting, buttons, macros, onboard, battery
    buttons: Vec<ButtonInfo>,    // physical button ids + labels from registry
    battery: Option<BatteryInfo>,
}
```

## Registry sync

`tools/sync-registry.mjs` extracts the device table from `@openmouse/protocol` (installed from upstream) and writes `driver/registry/devices.toml`, with a checksum and upstream commit hash recorded in `vault/registry-sync.md`. This keeps the Rust driver aligned with upstream brand additions without reimplementing the web UI.

## Fallback for unknown mice

If a mouse is not in the registry, the driver still:
- applies global button remaps, macros, profiles and the radial wheel via `WH_MOUSE_LL`,
- reports `unsupported` for device-specific settings (DPI, RGB, onboard memory) with a clear reason,
- records an anonymized VID/PID locally so the user can submit a support request.
