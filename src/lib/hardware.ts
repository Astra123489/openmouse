import {
  deviceCommand,
  driverRequest,
  ensureDriver,
  fetchState,
  isTauri,
  type DetectedDevice,
  type DriverState,
} from "./driver";
import type {
  Assignments,
  Config,
  ControlDescriptor,
  ControlGroup,
  DeviceDescriptor,
  LightingEffect,
  LightingZone,
  Profile,
  RuntimeSnapshot,
} from "./types";

export { isTauri };

export interface HardwareLightingZone {
  id: string;
  label: string;
  effects: string[];
}

export interface HardwareSnapshot {
  device: DeviceDescriptor;
  dpi: number;
  dpi_default: number;
  dpi_min: number;
  dpi_max: number;
  dpi_step: number;
  report_rate_hz: number;
  supported_rates_hz: number[];
  lighting_zones: HardwareLightingZone[];
}

export interface ForegroundProfile {
  profile_id: string | null;
  process_id: number;
  process_path: string;
  process_name: string;
  window_title: string;
  ignored: boolean;
}

export interface RunningApp {
  process_id: number;
  process_path: string;
  process_name: string;
  window_title: string;
}

export interface OnboardSlot {
  slot: number;
  sector: number;
  enabled: boolean;
  name: string;
  report_rate_ms: number;
  dpi_levels: number[];
  crc_valid: boolean;
}

export interface OnboardWriteOutcome {
  slot: number;
  sector: number;
  profile_name: string;
  backup_path: string;
  verified: boolean;
  skipped_controls: string[];
}

export interface ScriptRuntimeInfo {
  ready: boolean;
  custom: boolean;
  python_path: string;
  scripts_dir: string;
  logs_dir: string;
  version: string | null;
}

export interface ScriptRunStatus {
  id: string;
  name: string;
  running: boolean;
  exit_code: number | null;
  output: string;
  script_path: string;
  log_path: string;
  started_at: number;
}

export interface PythonPackage {
  name: string;
  version: string;
}

export interface PythonPackageList {
  interpreter: string;
  version: string | null;
  custom: boolean;
  packages: PythonPackage[];
}

export interface EngineStatus {
  active_profile: string;
  default_bindings: number;
  shift_bindings: number;
  macros: number;
  scripts: number;
  gshift: boolean;
  suspended: boolean;
  rebind_active?: boolean;
  game_mode_active?: boolean;
}

const CONTROL_GROUPS: ControlGroup[] = ["primary", "side", "wheel", "dpi", "custom"];

function controlGroup(value: string): ControlGroup {
  return (CONTROL_GROUPS as string[]).includes(value) ? (value as ControlGroup) : "custom";
}

function transportLabel(connection: DetectedDevice["connection"]): string {
  if (connection === "receiver_2_4g") return "LIGHTSPEED Receiver";
  if (connection === "bluetooth") return "Bluetooth";
  return "USB";
}

/**
 * Auto-detection produces the device identity; nothing here comes from a
 * hardcoded model list or a user-edited illustration.
 */
export function deviceDescriptorFromDetected(detected: DetectedDevice): DeviceDescriptor {
  const controls: ControlDescriptor[] = detected.buttons.map((button) => ({
    id: button.id,
    label: button.label,
    group: controlGroup(button.group),
  }));
  return {
    id: detected.id,
    name: detected.name,
    vendor: detected.vendor,
    vendor_id: detected.vid,
    product_id: detected.pid,
    transport: transportLabel(detected.connection),
    capabilities: {
      dpi: detected.capabilities.dpi,
      lighting: detected.capabilities.lighting,
      report_rate: detected.capabilities.polling_rate,
      battery: detected.capabilities.battery,
      hidpp: detected.support === "verified" || detected.support === "experimental",
      dpi_range: detected.capabilities.dpi ? { min: 100, max: 25600, step: 50 } : undefined,
      report_rates_hz: detected.capabilities.polling_rate ? [1000, 500, 250, 125] : [],
    },
    controls,
    lighting_zones: detected.capabilities.lighting
      ? [
          { id: "primary", label: "Primary" },
          { id: "logo", label: "Logo" },
        ]
      : [],
    battery:
      detected.battery != null
        ? { percent: detected.battery, charging: false, wired: detected.connection === "usb" }
        : undefined,
  };
}

export function snapshotFromState(state: DriverState, base: RuntimeSnapshot): RuntimeSnapshot {
  const devices = state.devices.map(deviceDescriptorFromDetected);
  return {
    ...base,
    devices,
    active_device_id: devices[0]?.id,
    active_profile_id: state.active_profile_id ?? base.active_profile_id,
  };
}

function snapshotFor(device: DeviceDescriptor): HardwareSnapshot {
  return {
    device,
    dpi: 800,
    dpi_default: 800,
    dpi_min: 100,
    dpi_max: 25600,
    dpi_step: 50,
    report_rate_hz: 1000,
    supported_rates_hz: device.capabilities.report_rates_hz.length
      ? device.capabilities.report_rates_hz
      : [1000, 500, 250, 125],
    lighting_zones: device.lighting_zones.map((zone) => ({
      id: zone.id,
      label: zone.label,
      effects: ["off", "fixed", "breathing", "color_cycle"],
    })),
  };
}

async function activeDevice(): Promise<DetectedDevice | null> {
  const state = await fetchState();
  return state.devices[0] ?? null;
}

function driverError(data: Record<string, unknown>, fallback: string): never {
  throw new Error(String(data.error ?? fallback));
}

export async function probeHardware(): Promise<HardwareSnapshot> {
  if (!isTauri) throw new Error("Hardware bridge is only available in the desktop app");
  const state = await fetchState();
  const detected = state.devices[0];
  if (!detected) throw new Error("No supported mouse detected");
  return snapshotFor(deviceDescriptorFromDetected(detected));
}

export async function applicationIcon(_process: string): Promise<string | null> {
  return null;
}

export async function applyDpi(dpi: number): Promise<number> {
  if (!isTauri) return dpi;
  const device = await activeDevice();
  if (!device) return dpi;
  const data = await deviceCommand(device.id, "set_dpi", { dpi });
  if (data.error) driverError(data, "set_dpi failed");
  return typeof data.dpi === "number" ? data.dpi : dpi;
}

export async function applyReportRate(hz: number): Promise<number> {
  if (!isTauri) return hz;
  const device = await activeDevice();
  if (!device) return hz;
  const data = await deviceCommand(device.id, "set_report_rate", { hz });
  if (data.error) driverError(data, "set_report_rate failed");
  return typeof data.hz === "number" ? data.hz : hz;
}

export async function applyLighting(zone: string, settings: LightingZone): Promise<void> {
  if (!isTauri) return;
  // Lighting write codecs are not ported and hardware-verified yet. The driver
  // rejects unknown commands, so lighting stays a profile-side setting for now.
  void zone;
  void settings;
}

export async function applyProfile(profile: Profile, zoneIds: string[]): Promise<void> {
  if (!isTauri) return;
  const activeDpi = profile.dpi.levels[profile.dpi.active];
  if (typeof activeDpi === "number") await applyDpi(activeDpi);
  if (profile.report_rate) await applyReportRate(profile.report_rate);
  for (const zoneId of zoneIds) {
    const zone = profile.lighting.zones[zoneId];
    if (zone) await applyLighting(zoneId, zone);
  }
}

export async function syncEngine(config: Config, activeProfileId: string): Promise<void> {
  if (!isTauri) return;
  await ensureDriver();
  const updated = await driverRequest({ type: "update_config", config });
  if (updated.type === "error") {
    throw new Error(String(updated.message ?? updated.code ?? "invalid_config"));
  }
  const device = await activeDevice();
  const selected = await driverRequest({
    type: "select_profile",
    device_id: device?.id ?? "",
    profile_id: activeProfileId,
  });
  if (selected.type === "error") {
    throw new Error(String(selected.message ?? selected.code ?? "select_profile failed"));
  }
}

let lastReportedProfile: string | null = null;

/**
 * The driver's foreground thread performs the actual profile auto-switching.
 * Polling here only mirrors that decision back into the open config window.
 */
export async function foregroundProfile(): Promise<ForegroundProfile | null> {
  if (!isTauri) return null;
  const state = await fetchState();
  const active = state.active_profile_id;
  if (!active) return null;
  if (lastReportedProfile === null) {
    lastReportedProfile = active;
    return null;
  }
  if (lastReportedProfile === active) return null;
  lastReportedProfile = active;
  return {
    profile_id: active,
    process_id: 0,
    process_path: active,
    process_name: "",
    window_title: "",
    ignored: false,
  };
}

export async function runningApps(): Promise<RunningApp[]> {
  return [];
}

export async function onboardSlots(): Promise<OnboardSlot[]> {
  return [];
}

export async function writeOnboardSlot(
  _slot: number,
  _profileName: string,
  _assignments: Assignments,
): Promise<OnboardWriteOutcome> {
  throw new Error("Onboard profile writing is not available in this driver build");
}

export async function setAutostart(_enabled: boolean, _minimized: boolean): Promise<void> {
  return;
}

export async function scriptRuntimeInfo(): Promise<ScriptRuntimeInfo | null> {
  return null;
}

export async function setScriptPython(_path: string | null): Promise<ScriptRuntimeInfo> {
  throw new Error("Python scripting is not bundled in HY 4.1 Flash");
}

export async function scriptPackages(): Promise<PythonPackageList> {
  throw new Error("Python scripting is not bundled in HY 4.1 Flash");
}

export async function engineStatus(): Promise<EngineStatus | null> {
  if (!isTauri) return null;
  try {
    const state = await fetchState();
    return {
      active_profile: state.active_profile_id ?? "desktop",
      default_bindings: 0,
      shift_bindings: 0,
      macros: 0,
      scripts: 0,
      gshift: false,
      suspended: false,
      rebind_active: state.health.rebind_active ?? false,
      game_mode_active: state.health.game_mode_active ?? false,
    };
  } catch {
    return null;
  }
}

export async function runPythonScript(
  _scriptId: string,
  _name: string,
  _code: string,
): Promise<string> {
  throw new Error("Python scripting is not bundled in HY 4.1 Flash");
}

export async function scriptRunStatus(_runId: string): Promise<ScriptRunStatus | null> {
  return null;
}

export async function stopPythonScript(_runId: string): Promise<boolean> {
  return false;
}

export async function deletePythonScript(_scriptId: string): Promise<void> {
  return;
}

export async function openScriptsFolder(): Promise<void> {
  return;
}

export function lightingEffectFromString(value: string): LightingEffect {
  if (value === "off" || value === "fixed" || value === "breathing" || value === "color_cycle") {
    return value;
  }
  return "fixed";
}
