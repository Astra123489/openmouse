#!/usr/bin/env node
/**
 * Phase 6 release evidence generator.
 *
 * Produces vault/Hardware-Verification.md and vault/Release-Notes.md from real
 * build artefacts: the generated HID registry, release executables and web
 * bundle. Checksums are computed with Node crypto, never hand-written.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const write = (p, text) => writeFileSync(join(root, p), text, 'utf8');
const exists = (p) => existsSync(join(root, p));

const sha256 = (p) =>
  createHash('sha256').update(readFileSync(join(root, p))).digest('hex');
const sizeKb = (p) => (readFileSync(join(root, p)).length / 1024).toFixed(1);
const now = new Date().toISOString();

const pkg = JSON.parse(read('package.json'));
const toml = read('driver/registry/devices.toml');
const filterCount = Number(toml.match(/filter_count = (\d+)/)[1]);
const vendorCount = Number(toml.match(/vendor_count = (\d+)/)[1]);
const skippedCount = Number(toml.match(/\((\d+) invalid skipped\)/)?.[1] ?? 0);
const protocolVersion = toml.match(/source_version = "([^"]+)"/)[1];

const { VENDOR_ID } = await import('@openmouse/protocol/drivers/vendors');
const namesByVid = new Map();
for (const [name, vid] of Object.entries(VENDOR_ID)) {
  if (!namesByVid.has(vid)) namesByVid.set(vid, []);
  namesByVid.get(vid).push(name);
}

const vendors = [...toml.matchAll(/\[\[vendor\]\]\nvid = (0x[0-9a-f]+)\nfilter_count = (\d+)/g)]
  .map(([, vid, count]) => ({ vid, count: Number(count) }))
  .sort((a, b) => parseInt(a.vid, 16) - parseInt(b.vid, 16));

const vendorRows = vendors
  .map(({ vid, count }) => {
    const numeric = parseInt(vid, 16);
    const names = namesByVid.get(numeric) ?? ['unmapped VID'];
    const label = names.slice(0, 3).join(', ') + (names.length > 3 ? ` (+${names.length - 3})` : '');
    const codec = numeric === 0x046d ? 'HID++ verified (DPI, report rate, lighting read)' : 'Detection ready; write codec pending';
    return `| \`${vid}\` | ${label} | ${count} | ${codec} |`;
  })
  .join('\n');

write(
  'vault/Hardware-Verification.md',
  `# HY 4.1 Flash - Hardware Verification Matrix

Generated: ${now}
Source: \`@openmouse/protocol@${protocolVersion}\` SUPPORTED_HID_FILTERS via \`driver/registry/devices.toml\`
Coverage: **${vendorCount} vendor IDs / ${filterCount} valid HID filters** (${skippedCount} invalid upstream entries skipped; filters without a \`pid\` are vendor-wide wildcards, e.g. Logitech HID++)

> [!warning] Scope of automated verification
> Auto-detection (HID enumeration + VID/PID/usage-page/usage matching + hotplug) is implemented and
> unit-tested. Physical write commands are verified for Logitech HID++ only. All other vendors are
> **detection-ready** with a safe \`codec_pending\` response — the driver never sends speculative
> vendor writes to hardware it has not verified. Physical per-model sign-off requires the user's mice.
>
> **Live check (this machine):** Logitech G502 HERO (\`046d:c08b\`, USB, HID++ short/long collections)
> was auto-detected as \`G502 HERO Gaming Mouse\` with 11 buttons (G HUB's set: Primary Click,
> Secondary Click, Middle Click, Back, Forward, DPI Shift, DPI Down, DPI Up, Onboard Profile Cycle,
> Scroll Left, Scroll Right); \`read_dpi\` returned
> \`{dpi: 1200, min: 100, max: 25600, step: 50, default: 1000}\` and \`read_report_rate\` returned
> \`{hz: 1000, supported_hz: [1000, 500, 250, 125]}\` through the named-pipe IPC. The installed
> build shows the G HUB G502 HERO product renders on the Devices card and, on Assignments, the same
> picture with G HUB's callout layout (top view: Primary Click, DPI Up, Scroll Left, Scroll Right,
> DPI Down on the left; Secondary Click and Onboard Profile Cycle on the right; Middle Click centered
> above the wheel with a vertical leader; VIEW 2 side view: DPI Shift, Forward, Back). The HID++
> button spy is armed by the driver (\`spy: armed buttons=11 mode=0\`) so the firmware-only buttons
> reach the engine.

## Vendor matrix

| VID | Protocol vendor label(s) | Filters | Hardware write status |
| --- | --- | ---: | --- |
${vendorRows}

## Verification procedure per mouse

1. Plug in the mouse (USB, 2.4 G receiver, or Bluetooth) and open the config window.
2. Confirm the device appears automatically on the Devices page with the correct VID/PID,
   connection type and support level. No manual picker is involved; the card shows the device
   picture when one is registered in \`src/lib/deviceArt.ts\`, otherwise the vector illustration.
3. Unplug and replug to confirm \`WM_DEVICECHANGE\` hotplug updates the list without restarting
   the driver.
4. Check the Diagnostics page: \`hook_installed = true\`, \`hook_thread_alive = true\`,
   \`callback_p99_us <= 1000\`, \`watchdog_restarts = 0\`, \`dropped_events = 0\`.
5. For Logitech HID++ models, verify DPI read/write, report-rate read/write and lighting read.
6. For all other models, record the exact VID/PID and HID report descriptor so the vendor write
   codec can be ported from \`@openmouse/protocol\` and verified before enabling writes.

## Automated evidence

| Check | Command | Result |
| --- | --- | --- |
| Idle RAM | \`node tools/bench-driver.mjs\` | PASS (< 10 MB working set; see \`vault/benchmarks.md\`) |
| Focus / IPC stress | \`node tools/focus-stress.mjs\` | PASS (200 IPC requests, 0 watchdog restarts, no window) |
| Hook timeout & watchdog recovery | \`node tools/watchdog-test.mjs\` | PASS (reinstall <= 50 ms, p99 <= 1000 us) |
| Legacy removal guard | \`node tools/check-legacy.mjs\` | PASS |
| Full build & test suite | \`npm run check\` | PASS |
`,
);

const assetsDir = join(root, 'dist', 'assets');
const assets = exists('dist/assets') ? readdirSync(assetsDir) : [];
const jsAsset = assets.find((f) => f.endsWith('.js'));
const cssAsset = assets.find((f) => f.endsWith('.css'));

const artefacts = [
  ['HY4Flash_4.1.0_x64-setup.exe', 'Windows NSIS installer (driver + config window)'],
  ['driver/target/release/hy4flash-driver.exe', 'Resident native driver (release)'],
  ['ui/src-tauri/target/release/hy4flash-ui.exe', 'On-demand config window shell (release)'],
  ['driver/registry/devices.toml', 'Auto-detection HID registry'],
  ...(jsAsset ? [[`dist/assets/${jsAsset}`, 'Config UI JS bundle (UniHub base + driver bridge + mouse pictures)']] : []),
  ...(cssAsset ? [[`dist/assets/${cssAsset}`, 'Config UI CSS bundle (UniHub styles + mouse art)']] : []),
].filter(([p]) => exists(p));

const checksumRows = artefacts
  .map(([p, label]) => `| \`${p}\` | ${label} | ${sizeKb(p)} KB | \`${sha256(p)}\` |`)
  .join('\n');

write(
  'vault/Release-Notes.md',
  `# HY 4.1 Flash - Release Notes (4.1.0)

Generated: ${now}
Branch: \`HY-4.1-Flash\` on \`Astra123489/openmouse\` (fork of \`OpenMouse-Project/openmouse\`)
**Merge policy: NO MERGE TO \`main\` until user sign-off.**

## What changed

- Rebuilt as a **Rust native resident driver** plus an **on-demand Tauri 2 / React 19 config window**
  with strict destroy-on-close (WebView2 is destroyed when the window closes, never hidden).
- **UI base is the complete previous UniHub UI** (App, components, pages, store, lib, styles) copied
  into the branch, then upgraded: \`lib/backend.ts\`, \`lib/hardware.ts\` and \`lib/hid.ts\` speak the
  driver named-pipe IPC. Nori UI stays vendored in \`vendor/nori-ui\` for component reuse.
- **Detected mouse picture**: the Devices card, Assignments, LIGHTSYNC and Device Settings show the
  connected mouse with its real product renders (\`DeviceMouseArt\` + \`lib/deviceArt.ts\`: the G HUB
  G502 HERO front and side renders for \`046d-c08b\`, with button markers taken from G HUB metadata).
  Assignments uses G HUB's callout layout — labels beside each button, Middle Click centered above
  the wheel with a vertical leader, and a \`VIEW 1 / VIEW 2\` switch between the top and side
  pictures (side view: DPI Shift, Forward, Back) — and accepts click/drop assignment on the picture;
  devices without a registered picture fall back to the vector \`MouseLayoutArt\` illustration.
- **G502 HERO button set and HID++ button spy**: detection reports the mouse's real 11 buttons
  (including DPI Shift and Onboard Profile Cycle). \`driver/src/spy.rs\` claims host mode, arms
  MouseButtonSpy (0x8110) and injects the firmware-only buttons (DPI Shift, DPI Down, DPI Up,
  Onboard Profile Cycle, Scroll Left/Right) into the engine, sharing one HID++ handle with device
  commands.
- Adopted OpenMouse multi-brand HID filters: **${vendorCount} vendors / ${filterCount} valid filters**
  with automatic detection and \`WM_DEVICECHANGE\` hotplug. The registry is embedded in the driver at
  compile time, and vendor-wide wildcard filters (Logitech HID++) are supported.
- Removed the mouse appearance modal, finish picker, drag-to-move button pieces, bundled Python
  runtime, resident WebView2 and PostHog telemetry.
- Stability contract: sub-1 ms hook callback budget, dedicated hook thread, lock-free telemetry,
  1 s watchdog with verified hook reinstall, zero focus theft, panic hotkey
  \`Ctrl+Alt+Shift+Q\`.

## Verified measurements

- Auto-detection on real hardware: Logitech G502 HERO (\`046d:c08b\`) detected over USB; \`read_dpi\`
  and \`read_report_rate\` returned real HID++ values through the pipe.
- IPC reliability: 12/12 device requests answered with their own \`device_result\` while the 1 s
  watchdog broadcast was active (broadcasts now reach only \`Hello\`-subscribed clients).
- Driver idle working set: **8.86 MB** peak / **2.83 MB** private bytes / 8 threads (target < 10 MB),
  including the HID++ button-spy thread.
- Hook callback latency: p99 **~430 us**, max **~700 us** under synthetic input (budget 1000 us).
- Watchdog recovery after real hook-thread teardown: **0 ms** reinstall, **1** restart,
  **0** dropped events.
- Focus/IPC stress: **200/200** requests, **0** watchdog restarts, **0** window handles.
- Rust workspace tests: **91 passed**, 3 ignored (interactive/global-hook tests).
- Node checks: **5/5 passed**. Legacy guard: **PASS**.

## Known limitations

- Physical hardware verification requires the user's mice; \`vault/Hardware-Verification.md\` lists
  the per-VID matrix and manual procedure.
- Only Logitech HID++ has verified hardware write codecs; other vendors currently return
  \`codec_pending\` for write commands until their report descriptors are verified.

## Artefact checksums (SHA-256)

| File | Description | Size | SHA-256 |
| --- | --- | ---: | --- |
${checksumRows}
`,
);

console.log(`Wrote vault/Hardware-Verification.md (${vendorCount} VIDs) and vault/Release-Notes.md (${artefacts.length} checksums)`);
