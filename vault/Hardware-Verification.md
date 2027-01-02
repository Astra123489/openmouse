# HY 4.1 Flash - Hardware Verification Matrix

Generated: 2027-01-02T13:39:51.922Z
Source: `@openmouse/protocol@0.95.0` SUPPORTED_HID_FILTERS via `driver/registry/devices.toml`
Coverage: **65 vendor IDs / 836 valid HID filters** (0 invalid upstream entries skipped; filters without a `pid` are vendor-wide wildcards, e.g. Logitech HID++)

> [!warning] Scope of automated verification
> Auto-detection (HID enumeration + VID/PID/usage-page/usage matching + hotplug) is implemented and
> unit-tested. Physical write commands are verified for Logitech HID++ only. All other vendors are
> **detection-ready** with a safe `codec_pending` response — the driver never sends speculative
> vendor writes to hardware it has not verified. Physical per-model sign-off requires the user's mice.
>
> **Live check (this machine):** Logitech G502 HERO (`046d:c08b`, USB, HID++ short/long collections)
> was auto-detected as `G502 HERO Gaming Mouse` with 11 buttons (G HUB's set: Primary Click,
> Secondary Click, Middle Click, Back, Forward, DPI Shift, DPI Down, DPI Up, Onboard Profile Cycle,
> Scroll Left, Scroll Right); `read_dpi` returned
> `{dpi: 1200, min: 100, max: 25600, step: 50, default: 1000}` and `read_report_rate` returned
> `{hz: 1000, supported_hz: [1000, 500, 250, 125]}` through the named-pipe IPC. The installed
> build shows the G HUB G502 HERO product renders on the Devices card and, on Assignments, the same
> picture with G HUB's callout layout (top view: Primary Click, DPI Up, Scroll Left, Scroll Right,
> DPI Down on the left; Secondary Click and Onboard Profile Cycle on the right; Middle Click centered
> above the wheel with a vertical leader; VIEW 2 side view: DPI Shift, Forward, Back). The HID++
> button spy is armed by the driver (`spy: armed buttons=11 mode=0`) so the firmware-only buttons
> reach the engine.

## Vendor matrix

| VID | Protocol vendor label(s) | Filters | Hardware write status |
| --- | --- | ---: | --- |
| `0x0000` | unmapped VID | 1 | Detection ready; write codec pending |
| `0x03f0` | hyperxHp | 7 | Detection ready; write codec pending |
| `0x045e` | microsoft | 2 | Detection ready; write codec pending |
| `0x046d` | logitech | 3 | HID++ verified (DPI, report rate, lighting read) |
| `0x0483` | zaunkoenig | 2 | Detection ready; write codec pending |
| `0x04d9` | redragon, utechsmart, fater | 7 | Detection ready; write codec pending |
| `0x04f3` | ryunix, amkette | 5 | Detection ready; write codec pending |
| `0x088d` | lingbao | 2 | Detection ready; write codec pending |
| `0x093a` | ninjutso, glorious, incott | 8 | Detection ready; write codec pending |
| `0x0951` | hyperxKingston | 1 | Detection ready; write codec pending |
| `0x09da` | bloody, a4tech | 4 | Detection ready; write codec pending |
| `0x0b05` | asus | 12 | Detection ready; write codec pending |
| `0x0bda` | motospeed | 2 | Detection ready; write codec pending |
| `0x0e8d` | angryMiaoMediatek | 4 | Detection ready; write codec pending |
| `0x1038` | steelseries | 70 | Detection ready; write codec pending |
| `0x12d1` | huawei | 3 | Detection ready; write codec pending |
| `0x1532` | razer | 149 | Detection ready; write codec pending |
| `0x1915` | orbital, darmoshark, rawm (+1) | 45 | Detection ready; write codec pending |
| `0x1a2c` | ajazz | 2 | Detection ready; write codec pending |
| `0x1b1c` | corsair | 8 | Detection ready; write codec pending |
| `0x1b80` | redgear | 1 | Detection ready; write codec pending |
| `0x1caa` | wallhackKeyboardAlt | 1 | Detection ready; write codec pending |
| `0x1d57` | attackSharkX | 1 | Detection ready; write codec pending |
| `0x1e7d` | roccat | 3 | Detection ready; write codec pending |
| `0x2023` | mchoseA5Gen1 | 3 | Detection ready; write codec pending |
| `0x22d4` | gloriousClassicI | 1 | Detection ready; write codec pending |
| `0x248a` | kmart | 3 | Detection ready; write codec pending |
| `0x24ae` | rapoo | 9 | Detection ready; write codec pending |
| `0x2516` | coolermaster | 3 | Detection ready; write codec pending |
| `0x258a` | leobog, gloriousClassic, redragonM690Pro | 34 | Detection ready; write codec pending |
| `0x25a7` | attackShark, redragonM719Pro | 19 | Detection ready; write codec pending |
| `0x260d` | dareu | 4 | Detection ready; write codec pending |
| `0x264a` | thermaltake | 2 | Detection ready; write codec pending |
| `0x2717` | xiaomi | 3 | Detection ready; write codec pending |
| `0x2dc8` | eightBitDo | 1 | Detection ready; write codec pending |
| `0x2fe3` | moddo | 2 | Detection ready; write codec pending |
| `0x3057` | vaxee | 18 | Detection ready; write codec pending |
| `0x30fa` | sades | 3 | Detection ready; write codec pending |
| `0x3151` | fantech | 11 | Detection ready; write codec pending |
| `0x31e3` | wooting | 1 | Detection ready; write codec pending |
| `0x320f` | gloriousClassicIWired, hecate | 26 | Detection ready; write codec pending |
| `0x32c2` | amketteXsFlow, aoc | 4 | Detection ready; write codec pending |
| `0x3367` | endgameGear | 5 | Detection ready; write codec pending |
| `0x33e4` | gwolves | 63 | Detection ready; write codec pending |
| `0x3434` | keychron | 6 | Detection ready; write codec pending |
| `0x3554` | teevolution, vgn | 17 | Detection ready; write codec pending |
| `0x35a1` | angryMiaoAlt | 1 | Detection ready; write codec pending |
| `0x361d` | finalmouse | 6 | Detection ready; write codec pending |
| `0x363c` | ajazzAj200p | 22 | Detection ready; write codec pending |
| `0x3662` | pwnage | 6 | Detection ready; write codec pending |
| `0x36a7` | wlmouse | 1 | Detection ready; write codec pending |
| `0x3710` | pulsar | 7 | Detection ready; write codec pending |
| `0x372e` | bytech | 1 | Detection ready; write codec pending |
| `0x373b` | atk | 105 | Detection ready; write codec pending |
| `0x373e` | lamzu, lunafury, vancer (+2) | 1 | Detection ready; write codec pending |
| `0x3770` | hitscan | 5 | Detection ready; write codec pending |
| `0x3794` | gloriousO3 | 25 | Detection ready; write codec pending |
| `0x379a` | hator | 1 | Detection ready; write codec pending |
| `0x37b0` | lamzuInca | 50 | Detection ready; write codec pending |
| `0x3837` | mchose | 2 | Detection ready; write codec pending |
| `0x3879` | wallhack | 2 | Detection ready; write codec pending |
| `0x5253` | mchoseRealtek | 4 | Detection ready; write codec pending |
| `0xa8a4` | ksnakeUsb | 7 | Detection ready; write codec pending |
| `0xa8a5` | ksnakeDongle | 7 | Detection ready; write codec pending |
| `0xb6a4` | aulaSc590 | 2 | Detection ready; write codec pending |

## Verification procedure per mouse

1. Plug in the mouse (USB, 2.4 G receiver, or Bluetooth) and open the config window.
2. Confirm the device appears automatically on the Devices page with the correct VID/PID,
   connection type and support level. No manual picker is involved; the card shows the device
   picture when one is registered in `src/lib/deviceArt.ts`, otherwise the vector illustration.
3. Unplug and replug to confirm `WM_DEVICECHANGE` hotplug updates the list without restarting
   the driver.
4. Check the Diagnostics page: `hook_installed = true`, `hook_thread_alive = true`,
   `callback_p99_us <= 1000`, `watchdog_restarts = 0`, `dropped_events = 0`.
5. For Logitech HID++ models, verify DPI read/write, report-rate read/write and lighting read.
6. For all other models, record the exact VID/PID and HID report descriptor so the vendor write
   codec can be ported from `@openmouse/protocol` and verified before enabling writes.

## Automated evidence

| Check | Command | Result |
| --- | --- | --- |
| Idle RAM | `node tools/bench-driver.mjs` | PASS (< 10 MB working set; see `vault/benchmarks.md`) |
| Focus / IPC stress | `node tools/focus-stress.mjs` | PASS (200 IPC requests, 0 watchdog restarts, no window) |
| Hook timeout & watchdog recovery | `node tools/watchdog-test.mjs` | PASS (reinstall <= 50 ms, p99 <= 1000 us) |
| Legacy removal guard | `node tools/check-legacy.mjs` | PASS |
| Full build & test suite | `npm run check` | PASS |
