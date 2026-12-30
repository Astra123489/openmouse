import { mockSnapshot, defaultConfig } from "./mock";
import {
  isConfigV1,
  isConfigV2,
  migrateConfigV1,
  normalizeConfig,
} from "./migrateConfig";
import { desktopProfile } from "./profiles";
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

export async function loadState(): Promise<LoadedState> {
  let config = defaultConfig();
  let runtime: RuntimeState = {
    activeProfileId: desktopProfile(config)?.id ?? config.profiles[0].id,
    profileLocked: false,
  };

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
    runtime.activeProfileId = desktopProfile(config)?.id ?? config.profiles[0].id;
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
    config = defaultConfig();
    runtime.activeProfileId = desktopProfile(config)?.id ?? config.profiles[0].id;
  }

  const snapshot = mockSnapshot();
  snapshot.active_profile_id = runtime.activeProfileId;
  snapshot.profile_locked = runtime.profileLocked;
  return { config, snapshot, runtime };
}

export async function saveConfig(config: Config): Promise<void> {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export async function saveRuntime(runtime: RuntimeState): Promise<void> {
  localStorage.setItem(RUNTIME_KEY, JSON.stringify(runtime));
}

export async function clearLocalState(): Promise<void> {
  localStorage.removeItem(CONFIG_KEY);
  localStorage.removeItem(LEGACY_CONFIG_KEY);
  localStorage.removeItem(RUNTIME_KEY);
}
