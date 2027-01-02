import { invoke } from "@tauri-apps/api/core";

export interface DetectedDevice {
  id: string;
  name: string;
  vendor: string;
  vid: number;
  pid: number;
  usage_page: number;
  usage: number;
  connection: "usb" | "receiver_2_4g" | "bluetooth";
  support: "verified" | "experimental" | "read_only" | "unsupported";
  capabilities: {
    dpi: boolean;
    polling_rate: boolean;
    lighting: boolean;
    button_remap: boolean;
    macros: boolean;
    onboard_profiles: boolean;
    battery: boolean;
  };
  buttons: Array<{ id: string; label: string; group: string; supported: boolean }>;
  battery: number | null;
}

export interface HookHealth {
  hook_installed: boolean;
  hook_thread_alive: boolean;
  callback_p99_us: number | null;
  callback_max_us: number | null;
  dropped_events: number;
  watchdog_restarts: number;
  uptime_sec: number;
  driver_rss_kb: number | null;
  last_hook_lost_at: string | null;
  rebind_active?: boolean;
  game_mode_active?: boolean;
}

export type ClientMessage =
  | { type: "hello"; protocol_version: number }
  | { type: "get_state" }
  | { type: "get_config" }
  | { type: "select_profile"; device_id: string; profile_id: string }
  | { type: "set_suspended"; suspended: boolean }
  | { type: "start_rebind_mode" }
  | { type: "set_profile_locked"; locked: boolean }
  | { type: "update_config"; config: unknown }
  | { type: "device_command"; device_id: string; command: string; value: unknown }
  | { type: "ping" };

export interface DriverState {
  devices: DetectedDevice[];
  active_profile_id: string | null;
  health: HookHealth;
  config?: unknown;
}

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const mockState: DriverState = {
  devices: [],
  active_profile_id: "desktop",
  health: {
    hook_installed: false,
    hook_thread_alive: false,
    callback_p99_us: null,
    callback_max_us: null,
    dropped_events: 0,
    watchdog_restarts: 0,
    uptime_sec: 0,
    driver_rss_kb: null,
    last_hook_lost_at: null,
  },
};

let lastState: DriverState = mockState;
let driverLaunchAttempt: Promise<boolean> | null = null;

export async function driverRequest(message: ClientMessage): Promise<Record<string, unknown>> {
  if (!isTauri) {
    if (message.type === "get_state") return { type: "state", ...lastState };
    if (message.type === "ping") return { type: "pong" };
    return { type: "error", code: "no_driver", message: "Driver available only in Tauri desktop app" };
  }
  const raw = await invoke<string>("driver_request", { message: JSON.stringify(message) });
  return JSON.parse(raw) as Record<string, unknown>;
}

export async function driverRunning(): Promise<boolean> {
  if (!isTauri) return false;
  try {
    return await invoke<boolean>("driver_running");
  } catch {
    return false;
  }
}

export async function launchDriver(): Promise<string> {
  if (!isTauri) throw new Error("Driver can only be launched from the desktop app");
  return invoke<string>("launch_driver");
}

/**
 * The config window is on-demand: if the resident driver is not running yet
 * (for example on a fresh debug launch) start it and wait for the pipe.
 */
export async function ensureDriver(): Promise<boolean> {
  if (!isTauri) return false;
  if (await driverRunning()) return true;
  if (!driverLaunchAttempt) {
    driverLaunchAttempt = (async () => {
      try {
        await launchDriver();
      } catch {
        return false;
      }
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 120));
        if (await driverRunning()) return true;
      }
      return false;
    })().finally(() => {
      driverLaunchAttempt = null;
    });
  }
  return driverLaunchAttempt;
}

export async function fetchState(): Promise<DriverState> {
  await ensureDriver();
  const response = await driverRequest({ type: "get_state" });
  if (response.type === "state") {
    lastState = response as unknown as DriverState;
  }
  return lastState;
}

export async function fetchConfig(): Promise<Record<string, unknown> | null> {
  await ensureDriver();
  const response = await driverRequest({ type: "get_config" });
  if (response.type === "config") {
    return response.config as Record<string, unknown>;
  }
  return null;
}

export async function saveConfig(config: unknown): Promise<DriverState | null> {
  await ensureDriver();
  const response = await driverRequest({ type: "update_config", config });
  if (response.type === "state") {
    return response as unknown as DriverState;
  }
  if (response.type === "error") {
    throw new Error(String(response.message ?? response.code ?? "driver_error"));
  }
  return null;
}

export async function deviceCommand(
  deviceId: string,
  command: string,
  value: unknown = {},
): Promise<Record<string, unknown>> {
  await ensureDriver();
  const response = await driverRequest({
    type: "device_command",
    device_id: deviceId,
    command,
    value,
  });
  if (response.type === "device_result") {
    return (response.data ?? {}) as Record<string, unknown>;
  }
  if (response.type === "error") {
    throw new Error(String(response.message ?? response.code ?? "driver_error"));
  }
  return {};
}
