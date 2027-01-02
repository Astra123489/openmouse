import { defaultConfig, mockSnapshot } from "./mock";
import {
  isConfigV1,
  isConfigV2,
  migrateConfigV1,
  normalizeConfig,
} from "./migrateConfig";
import { desktopProfile } from "./profiles";
import {
  driverRequest,
  ensureDriver,
  fetchConfig,
  fetchState,
  isTauri,
  saveConfig as driverSaveConfig,
} from "./driver";
import { snapshotFromState } from "./hardware";
import type { Config, RuntimeSnapshot } from "./types";

const CONFIG_KEY = "unihub.config";
const LEGACY_CONFIG_KEY = "unihub.config.v1";
const RUNTIME_KEY = "unihub.runtime.v1";

export interface RuntimeState {
  activeProfileId: string;
  profileLocked: boolean;
}

export interface LoadedState {
  config: Config;
  snapshot: RuntimeSnapshot;
  runtime: RuntimeState;
}

/** Ask the resident driver to pass raw physical mouse buttons through for 30 s
 * so a game's rebinder sees the mouse button instead of an injected key combo. */
export async function startRebindMode(): Promise<void> {
  await ensureDriver();
  await driverRequest({ type: "start_rebind_mode" });
}

let driverOnline = false;
let currentDeviceId = "";
let lastActiveProfile: string | null = null;
let lastLocked: boolean | null = null;

function readLocalRuntime(config: Config): RuntimeState {
  const runtime: RuntimeState = {
    activeProfileId: desktopProfile(config)?.id ?? config.profiles[0].id,
    profileLocked: false,
  };
  try {
    const rawRuntime = localStorage.getItem(RUNTIME_KEY);
    if (rawRuntime) {
      const parsed = JSON.parse(rawRuntime) as Partial<RuntimeState>;
      if (
        typeof parsed.activeProfileId === "string" &&
        config.profiles.some((profile) => profile.id === parsed.activeProfileId)
      ) {
        runtime.activeProfileId = parsed.activeProfileId;
      }
      if (typeof parsed.profileLocked === "boolean") {
        runtime.profileLocked = parsed.profileLocked;
      }
    }
  } catch {
    // Ignore corrupt local runtime cache.
  }
  return runtime;
}

function readLocalConfig(): Config {
  let config = defaultConfig();
  try {
    const rawConfig = localStorage.getItem(CONFIG_KEY) ?? localStorage.getItem(LEGACY_CONFIG_KEY);
    if (rawConfig) {
      const parsed: unknown = JSON.parse(rawConfig);
      if (isConfigV2(parsed)) {
        config = normalizeConfig(parsed);
        if (JSON.stringify(config) !== JSON.stringify(parsed)) {
          localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
        }
      } else if (isConfigV1(parsed)) {
        config = migrateConfigV1(parsed);
        localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
        localStorage.removeItem(LEGACY_CONFIG_KEY);
      }
    }
  } catch {
    config = defaultConfig();
  }
  return config;
}

export async function loadState(): Promise<LoadedState> {
  let config = defaultConfig();
  let runtime: RuntimeState = {
    activeProfileId: desktopProfile(config)?.id ?? config.profiles[0].id,
    profileLocked: false,
  };
  let snapshot = mockSnapshot();
  driverOnline = false;

  if (isTauri) {
    try {
      const state = await fetchState();
      const rawConfig = await fetchConfig();
      if (rawConfig) {
        const parsed: unknown = rawConfig;
        if (isConfigV2(parsed)) config = normalizeConfig(parsed);
        else if (isConfigV1(parsed)) config = migrateConfigV1(parsed);
      }
      const local = readLocalRuntime(config);
      const activeFromDriver =
        state.active_profile_id && config.profiles.some((profile) => profile.id === state.active_profile_id)
          ? state.active_profile_id
          : null;
      runtime = {
        activeProfileId: activeFromDriver ?? local.activeProfileId,
        profileLocked: local.profileLocked,
      };
      snapshot = snapshotFromState(state, snapshot);
      snapshot.active_profile_id = runtime.activeProfileId;
      snapshot.profile_locked = runtime.profileLocked;
      driverOnline = true;
      currentDeviceId = state.devices[0]?.id ?? "";
      lastActiveProfile = state.active_profile_id ?? runtime.activeProfileId;
      lastLocked = runtime.profileLocked;
      // Mirror the driver's authoritative config so browser previews keep working.
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
      return { config, snapshot, runtime };
    } catch {
      driverOnline = false;
    }
  }

  config = readLocalConfig();
  runtime = readLocalRuntime(config);
  snapshot.active_profile_id = runtime.activeProfileId;
  snapshot.profile_locked = runtime.profileLocked;
  return { config, snapshot, runtime };
}

export async function saveConfig(config: Config): Promise<void> {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  if (!isTauri || !driverOnline) return;
  await ensureDriver();
  const state = await driverSaveConfig(config);
  if (state) {
    currentDeviceId = state.devices[0]?.id ?? currentDeviceId;
    lastActiveProfile = state.active_profile_id ?? lastActiveProfile;
  }
}

export async function saveRuntime(runtime: RuntimeState): Promise<void> {
  localStorage.setItem(RUNTIME_KEY, JSON.stringify(runtime));
  if (!isTauri || !driverOnline) return;
  if (lastLocked !== runtime.profileLocked) {
    lastLocked = runtime.profileLocked;
    await driverRequest({ type: "set_profile_locked", locked: runtime.profileLocked });
  }
  if (lastActiveProfile !== runtime.activeProfileId) {
    lastActiveProfile = runtime.activeProfileId;
    await driverRequest({
      type: "select_profile",
      device_id: currentDeviceId,
      profile_id: runtime.activeProfileId,
    });
  }
}

export async function clearLocalState(): Promise<void> {
  localStorage.removeItem(CONFIG_KEY);
  localStorage.removeItem(LEGACY_CONFIG_KEY);
  localStorage.removeItem(RUNTIME_KEY);
  if (!isTauri || !driverOnline) return;
  await ensureDriver();
  await driverSaveConfig(defaultConfig());
  lastActiveProfile = null;
}
