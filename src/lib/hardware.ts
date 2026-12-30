import { invoke } from "@tauri-apps/api/core";
import type {
  Assignments,
  Config,
  DeviceDescriptor,
  LightingEffect,
  LightingZone,
  Profile,
} from "./types";

export const isTauri = "__TAURI_INTERNALS__" in window;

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

interface AppIconPayload {
  width: number;
  height: number;
  rgba: number[];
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
}

export async function probeHardware(): Promise<HardwareSnapshot> {
  if (!isTauri) throw new Error("Hardware bridge is only available in the desktop app");
  return invoke<HardwareSnapshot>("probe_hardware");
}

export async function applicationIcon(process: string): Promise<string | null> {
  if (!isTauri || !process.trim()) return null;
  try {
    const icon = await invoke<AppIconPayload | null>("application_icon", { process });
    if (!icon || icon.width <= 0 || icon.height <= 0 || icon.rgba.length === 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = icon.width;
    canvas.height = icon.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const image = context.createImageData(icon.width, icon.height);
    image.data.set(icon.rgba);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function applyDpi(dpi: number): Promise<number> {
  if (!isTauri) return dpi;
  return invoke<number>("set_dpi", { dpi });
}

export async function applyReportRate(hz: number): Promise<number> {
  if (!isTauri) return hz;
  return invoke<number>("set_report_rate", { hz });
}

export async function applyLighting(zone: string, settings: LightingZone): Promise<void> {
  if (!isTauri) return;
  await invoke("set_lighting", {
    request: {
      zone,
      effect: settings.effect,
      color: settings.color,
      brightness: settings.brightness,
      rate_ms: settings.rate_ms,
    },
  });
}

export async function applyProfile(
  profile: Profile,
  zoneIds: string[],
): Promise<void> {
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
  await invoke("sync_engine", {
    request: {
      config,
      active_profile_id: activeProfileId,
    },
  });
}

export async function foregroundProfile(): Promise<ForegroundProfile | null> {
  if (!isTauri) return null;
  return invoke<ForegroundProfile | null>("foreground_profile");
}

export async function runningApps(): Promise<RunningApp[]> {
  if (!isTauri) return [];
  return invoke<RunningApp[]>("running_apps");
}

export async function onboardSlots(): Promise<OnboardSlot[]> {
  if (!isTauri) return [];
  return invoke<OnboardSlot[]>("onboard_slots");
}

export async function writeOnboardSlot(
  slot: number,
  profileName: string,
  assignments: Assignments,
): Promise<OnboardWriteOutcome> {
  if (!isTauri) throw new Error("Onboard writing is only available in the desktop app");
  return invoke<OnboardWriteOutcome>("write_onboard_slot", {
    request: {
      slot,
      profile_name: profileName,
      assignments,
    },
  });
}

export async function setAutostart(enabled: boolean, minimized: boolean): Promise<void> {
  if (!isTauri) return;
  await invoke("set_autostart", { enabled, minimized });
}

export async function scriptRuntimeInfo(): Promise<ScriptRuntimeInfo | null> {
  if (!isTauri) return null;
  return invoke<ScriptRuntimeInfo>("script_runtime_info");
}

export async function setScriptPython(
  path: string | null,
): Promise<ScriptRuntimeInfo> {
  if (!isTauri) throw new Error("Python scripts require the desktop app");
  return invoke<ScriptRuntimeInfo>("set_script_python", { path });
}

export async function scriptPackages(): Promise<PythonPackageList> {
  if (!isTauri) throw new Error("Package inspection requires the desktop app");
  return invoke<PythonPackageList>("script_packages");
}

export async function engineStatus(): Promise<EngineStatus | null> {
  if (!isTauri) return null;
  return invoke<EngineStatus | null>("engine_status");
}

export async function runPythonScript(
  scriptId: string,
  name: string,
  code: string,
): Promise<string> {
  if (!isTauri) throw new Error("Python scripts require the desktop app");
  return invoke<string>("run_script", {
    request: { script_id: scriptId, name, code },
  });
}

export async function scriptRunStatus(runId: string): Promise<ScriptRunStatus | null> {
  if (!isTauri) return null;
  return invoke<ScriptRunStatus | null>("script_run_status", { runId });
}

export async function stopPythonScript(runId: string): Promise<boolean> {
  if (!isTauri) return false;
  return invoke<boolean>("stop_script", { runId });
}

export async function deletePythonScript(scriptId: string): Promise<void> {
  if (!isTauri) return;
  await invoke("delete_script", { scriptId });
}

export async function openScriptsFolder(): Promise<void> {
  if (!isTauri) return;
  await invoke("open_scripts_folder");
}

export function lightingEffectFromString(value: string): LightingEffect {
  if (value === "off" || value === "fixed" || value === "breathing" || value === "color_cycle") {
    return value;
  }
  return "fixed";
}
