import { create } from "zustand";
import type { CommandTab } from "../lib/commands";
import { actionLabel } from "../lib/actions";
import { clearLocalState, loadState, saveConfig, saveRuntime } from "../lib/backend";
import {
  applyDpi,
  applyLighting,
  applyProfile,
  applyReportRate,
  deletePythonScript,
  isTauri,
  probeHardware,
  setAutostart,
  syncEngine,
} from "../lib/hardware";
import { defaultConfig, mockSnapshot } from "../lib/mock";
import { SCRIPT_TEMPLATE } from "../lib/pythonScripts";
import type {
  Action,
  AppSettings,
  Application,
  Config,
  DeviceTab,
  LightingEffect,
  LightingZone,
  Macro,
  Profile,
  Route,
  Script,
  WheelSettings,
} from "../lib/types";
import { DESKTOP_APPLICATION_ID, NATIVE_BUTTON_CONTROLS } from "../lib/defaults";
import {
  applicationNameFromProcess,
  desktopProfile as activeDesktopProfile,
  normalizeTitleFilter,
  profilesForApplication,
} from "../lib/profiles";

export type Layer = "default" | "shift";

export interface Toast {
  id: number;
  message: string;
  tone: "default" | "error";
}

interface AppStore {
  ready: boolean;
  config: Config;
  snapshot: ReturnType<typeof mockSnapshot>;
  activeProfileId: string;
  profileLocked: boolean;
  route: Route;
  assignmentTab: CommandTab;
  layer: Layer;
  selectedControl: string | null;
  pendingAction: Action | null;
  pendingLabel: string | null;
  selectedZone: string;
  appSettingsOpen: boolean;
  hardwareConnected: boolean;
  hardwareError: string | null;
  toast: Toast | null;

  init: () => Promise<void>;
  reconnectHardware: () => Promise<void>;
  navigate: (route: Route) => void;
  openDevice: (tab?: DeviceTab) => void;
  setDeviceTab: (tab: DeviceTab) => void;
  setAssignmentTab: (tab: CommandTab) => void;
  setLayer: (layer: Layer) => void;
  selectControl: (controlId: string | null) => void;
  queueAction: (action: Action, label: string) => void;
  queueActionOnDevice: (action: Action, label: string, tab?: CommandTab) => void;
  cancelPending: () => void;
  assignToControl: (controlId: string, action?: Action) => void;
  resetControl: (controlId: string) => void;

  setDpiActive: (index: number) => void;
  setShiftLevel: (index: number) => void;
  setDpiValue: (index: number, value: number) => void;
  addDpiLevel: (value: number) => void;
  removeDpiLevel: (index: number) => void;
  setReportRate: (rate: number) => void;
  restoreDeviceDefaults: () => void;

  selectZone: (zoneId: string) => void;
  updateZone: (zoneId: string, patch: Partial<LightingZone>) => void;
  syncLightingZones: () => void;

  updateWheel: (update: (wheel: WheelSettings) => void) => void;

  setActiveProfile: (profileId: string) => void;
  applyActiveHardware: () => void;
  toggleProfileLock: () => void;
  createApplication: (input: {
    name?: string;
    process: string;
    title_contains?: string;
  }) => string | null;
  updateApplication: (
    applicationId: string,
    patch: {
      name?: string;
      process?: string;
      title_contains?: string;
      native_controls?: string[];
    },
  ) => void;
  deleteApplication: (applicationId: string) => void;
  createProfile: (applicationId: string, name?: string) => void;
  duplicateProfile: (profileId: string) => void;
  renameProfile: (profileId: string, name: string) => void;
  deleteProfile: (profileId: string) => void;
  makeDefaultProfile: (profileId: string) => void;

  createMacro: (name: string) => string;
  updateMacro: (macro: Macro) => void;
  deleteMacro: (macroId: string) => void;

  createScript: (name?: string) => string;
  updateScript: (script: Script) => void;
  deleteScript: (scriptId: string) => void;

  updateSettings: (patch: Partial<AppSettings>) => void;
  setAppSettingsOpen: (open: boolean) => void;
  notify: (message: string, tone?: "default" | "error") => void;
  clearToast: (id: number) => void;
  resetLocalData: () => Promise<void>;
}

let toastId = 0;
let lightingWriteTimer: number | undefined;
let engineSyncTimer: number | undefined;

function clone<T>(value: T): T {
  return structuredClone(value);
}

function findProfileIndex(config: Config, profileId: string): number {
  const index = config.profiles.findIndex((profile) => profile.id === profileId);
  return index >= 0 ? index : 0;
}

function withProfile(
  state: Pick<AppStore, "config" | "activeProfileId">,
  update: (profile: Profile) => void,
): Config {
  const config = clone(state.config);
  const index = findProfileIndex(config, state.activeProfileId);
  update(config.profiles[index]);
  return config;
}

function normalizeDpi(value: number, step = 50): number {
  return Math.min(25600, Math.max(100, Math.round(value / step) * step));
}

function sameApplicationMatcher(
  app: Application,
  process: string,
  title: string | undefined,
  excludeId?: string,
): boolean {
  if (app.id === DESKTOP_APPLICATION_ID || app.id === excludeId) return false;
  return (
    app.process.trim().toLowerCase() === process.trim().toLowerCase() &&
    normalizeTitleFilter(app.title_contains)?.toLowerCase() === title?.toLowerCase()
  );
}

function remapLevelIndex(levels: number[], value: number, fallback: number): number {
  const found = levels.indexOf(value);
  return found >= 0 ? found : Math.min(fallback, levels.length - 1);
}

const initialConfig = defaultConfig();

export const useAppStore = create<AppStore>((set, get) => {
  const persistConfig = (config: Config) => {
    void saveConfig(config).catch(() => get().notify("Could not save local profile data", "error"));
  };

  const commitConfig = (config: Config) => {
    set({ config });
    persistConfig(config);
    pushEngineConfig();
  };

  const persistRuntime = (activeProfileId: string, profileLocked: boolean) => {
    void saveRuntime({ activeProfileId, profileLocked });
  };

  const activeProfile = (): Profile => {
    const { config, activeProfileId } = get();
    return config.profiles.find((profile) => profile.id === activeProfileId) ?? config.profiles[0];
  };

  const applyProfileHardware = async (profile: Profile) => {
    const dpi = profile.dpi.levels[profile.dpi.active];
    if (typeof dpi === "number") await applyDpi(dpi);
    if (profile.report_rate) await applyReportRate(profile.report_rate);
  };

  const hardwareCall = (operation: Promise<unknown> | null) => {
    if (!operation) return;
    void operation.catch((error) => {
      get().notify(`Hardware: ${String(error)}`, "error");
    });
  };

  const zoneIds = () =>
    get().snapshot.devices.flatMap((device) => device.lighting_zones.map((zone) => zone.id));

  const writeLighting = (zoneId: string) => {
    if (!get().hardwareConnected) return;
    window.clearTimeout(lightingWriteTimer);
    lightingWriteTimer = window.setTimeout(() => {
      const zone = activeProfile().lighting.zones[zoneId];
      if (zone && get().hardwareConnected) {
        hardwareCall(applyLighting(zoneId, zone));
      }
    }, 160);
  };

  const pushEngineConfig = (delay = 80) => {
    if (!isTauri) return;
    window.clearTimeout(engineSyncTimer);
    engineSyncTimer = window.setTimeout(() => {
      void syncEngine(get().config, get().activeProfileId).catch((error) => {
        get().notify(`Input engine: ${String(error)}`, "error");
      });
    }, delay);
  };

  return {
    ready: false,
    config: initialConfig,
    snapshot: mockSnapshot(),
    activeProfileId: initialConfig.profiles[0].id,
    profileLocked: false,
    route: { name: "home" },
    assignmentTab: "commands",
    layer: "default",
    selectedControl: null,
    pendingAction: null,
    pendingLabel: null,
    selectedZone: "primary",
    appSettingsOpen: false,
    hardwareConnected: false,
    hardwareError: null,
    toast: null,

    init: async () => {
      const loaded = await loadState();
      set({
        ready: true,
        config: loaded.config,
        snapshot: {
          ...loaded.snapshot,
          active_profile_id: loaded.runtime.activeProfileId,
          profile_locked: loaded.runtime.profileLocked,
        },
        activeProfileId: loaded.runtime.activeProfileId,
        profileLocked: loaded.runtime.profileLocked,
      });
      pushEngineConfig(0);
      if (!isTauri) return;
      try {
        const hardware = await probeHardware();
        set((state) => ({
          hardwareConnected: true,
          hardwareError: null,
          snapshot: {
            ...state.snapshot,
            devices: [hardware.device],
            active_device_id: hardware.device.id,
          },
        }));
        const active =
          loaded.config.profiles.find(
            (profile) => profile.id === loaded.runtime.activeProfileId,
          ) ?? loaded.config.profiles[0];
        if (active) {
          try {
            await applyProfileHardware(active);
          } catch (error) {
            get().notify(`Hardware: ${String(error)}`, "error");
          }
        }
      } catch (error) {
        set({ hardwareConnected: false, hardwareError: String(error) });
      }
    },

    reconnectHardware: async () => {
      if (!isTauri) {
        get().notify("Hardware bridge is only available in the desktop app", "error");
        return;
      }
      try {
        const hardware = await probeHardware();
        set((state) => ({
          hardwareConnected: true,
          hardwareError: null,
          snapshot: {
            ...state.snapshot,
            devices: [hardware.device],
            active_device_id: hardware.device.id,
          },
        }));
        const active =
          get().config.profiles.find((profile) => profile.id === get().activeProfileId) ??
          get().config.profiles[0];
        if (active) {
          try {
            await applyProfileHardware(active);
          } catch (error) {
            get().notify(`Hardware: ${String(error)}`, "error");
          }
        }
        get().notify(`${hardware.device.name} connected`);
      } catch (error) {
        set({ hardwareConnected: false, hardwareError: String(error) });
        get().notify("Could not connect to the mouse", "error");
      }
    },

    navigate: (route) => {
      set({ route, pendingAction: null, pendingLabel: null, selectedControl: null });
    },

    openDevice: (tab = "assignments") => {
      set({
        route: { name: "device", tab },
        pendingAction: null,
        pendingLabel: null,
        selectedControl: null,
      });
    },

    setDeviceTab: (tab) => {
      set({ route: { name: "device", tab }, pendingAction: null, pendingLabel: null });
    },

    setAssignmentTab: (assignmentTab) => set({ assignmentTab }),
    setLayer: (layer) => set({ layer, selectedControl: null }),
    selectControl: (selectedControl) => set({ selectedControl }),

    queueAction: (pendingAction, pendingLabel) => {
      set({ pendingAction, pendingLabel, selectedControl: null });
    },

    queueActionOnDevice: (pendingAction, pendingLabel, tab = "scripts") => {
      set({
        route: { name: "device", tab: "assignments" },
        assignmentTab: tab,
        layer: "default",
        pendingAction,
        pendingLabel,
        selectedControl: null,
      });
    },

    cancelPending: () => set({ pendingAction: null, pendingLabel: null }),

    assignToControl: (controlId, action) => {
      const state = get();
      const targetAction = action ?? state.pendingAction;
      if (!targetAction) {
        set({ selectedControl: controlId });
        return;
      }
      if (
        targetAction.type === "wheel" &&
        (controlId === "wheel.left" || controlId === "wheel.right")
      ) {
        get().notify("Macro Wheel needs a button that can be held", "error");
        return;
      }
      const next = withProfile(state, (profile) => {
        const layerMap =
          state.layer === "shift"
            ? profile.assignments.shift_layer
            : profile.assignments.default_layer;
        layerMap[controlId] = targetAction;
      });
      const control = state.snapshot.devices
        .flatMap((device) => device.controls)
        .find((entry) => entry.id === controlId);
      commitConfig(next);
      set({ pendingAction: null, pendingLabel: null, selectedControl: controlId });
      get().notify(
        `${actionLabel(targetAction, next)} assigned to ${control?.label ?? "button"}`,
      );
    },

    resetControl: (controlId) => {
      const state = get();
      const next = withProfile(state, (profile) => {
        const layerMap =
          state.layer === "shift"
            ? profile.assignments.shift_layer
            : profile.assignments.default_layer;
        delete layerMap[controlId];
      });
      commitConfig(next);
      get().notify("Button restored to default");
    },

    setDpiActive: (index) => {
      const next = withProfile(get(), (profile) => {
        if (index >= 0 && index < profile.dpi.levels.length) profile.dpi.active = index;
      });
      commitConfig(next);
      const updated = activeProfile();
      const dpi = updated.dpi.levels[updated.dpi.active];
      if (get().hardwareConnected && typeof dpi === "number") hardwareCall(applyDpi(dpi));
    },

    setShiftLevel: (index) => {
      const next = withProfile(get(), (profile) => {
        if (index >= 0 && index < profile.dpi.levels.length) profile.dpi.shift = index;
      });
      commitConfig(next);
    },

    updateWheel: (update) => {
      const next = withProfile(get(), (profile) => {
        update(profile.wheel);
      });
      commitConfig(next);
    },

    setDpiValue: (index, value) => {
      const state = get();
      const profile = activeProfile();
      if (index < 0 || index >= profile.dpi.levels.length) return;
      const nextValue = normalizeDpi(value);
      if (profile.dpi.levels.some((level, levelIndex) => level === nextValue && levelIndex !== index)) {
        get().notify("That DPI speed already exists", "error");
        return;
      }
      const previousShift = profile.dpi.levels[profile.dpi.shift];
      const next = withProfile(state, (draft) => {
        draft.dpi.levels[index] = nextValue;
        draft.dpi.levels.sort((a, b) => a - b);
        draft.dpi.active = draft.dpi.levels.indexOf(nextValue);
        draft.dpi.shift = remapLevelIndex(
          draft.dpi.levels,
          previousShift,
          draft.dpi.shift,
        );
      });
      commitConfig(next);
      if (get().hardwareConnected) hardwareCall(applyDpi(nextValue));
    },

    addDpiLevel: (value) => {
      const state = get();
      const profile = activeProfile();
      if (profile.dpi.levels.length >= 5) {
        get().notify("A profile can have at most 5 DPI levels", "error");
        return;
      }
      const nextValue = normalizeDpi(value);
      if (profile.dpi.levels.includes(nextValue)) {
        get().notify("That DPI speed already exists", "error");
        return;
      }
      const previousShift = profile.dpi.levels[profile.dpi.shift];
      const next = withProfile(state, (draft) => {
        draft.dpi.levels.push(nextValue);
        draft.dpi.levels.sort((a, b) => a - b);
        draft.dpi.active = draft.dpi.levels.indexOf(nextValue);
        draft.dpi.shift = remapLevelIndex(
          draft.dpi.levels,
          previousShift,
          draft.dpi.shift,
        );
      });
      commitConfig(next);
      if (get().hardwareConnected) hardwareCall(applyDpi(nextValue));
      get().notify(`Added ${nextValue} DPI`);
    },

    removeDpiLevel: (index) => {
      const state = get();
      const profile = activeProfile();
      if (profile.dpi.levels.length <= 1) {
        get().notify("Keep at least one DPI level", "error");
        return;
      }
      if (index < 0 || index >= profile.dpi.levels.length) return;
      const previousActive = profile.dpi.levels[profile.dpi.active];
      const previousShift = profile.dpi.levels[profile.dpi.shift];
      const removed = profile.dpi.levels[index];
      const next = withProfile(state, (draft) => {
        draft.dpi.levels.splice(index, 1);
        const activeValue =
          removed === previousActive ? draft.dpi.levels[Math.min(index, draft.dpi.levels.length - 1)] : previousActive;
        draft.dpi.active = remapLevelIndex(draft.dpi.levels, activeValue, index);
        draft.dpi.shift = remapLevelIndex(draft.dpi.levels, previousShift, 0);
      });
      commitConfig(next);
      const updated = activeProfile();
      const dpi = updated.dpi.levels[updated.dpi.active];
      if (get().hardwareConnected && typeof dpi === "number") hardwareCall(applyDpi(dpi));
    },

    setReportRate: (rate) => {
      const next = withProfile(get(), (profile) => {
        profile.report_rate = rate;
      });
      commitConfig(next);
      if (get().hardwareConnected) hardwareCall(applyReportRate(rate));
    },

    restoreDeviceDefaults: () => {
      const state = get();
      const next = withProfile(state, (profile) => {
        profile.dpi = { levels: [400, 600, 800, 1200], active: 3, shift: 0 };
        profile.report_rate = 1000;
      });
      commitConfig(next);
      if (get().hardwareConnected) {
        const updated = activeProfile();
        const dpi = updated.dpi.levels[updated.dpi.active];
        if (typeof dpi === "number") hardwareCall(applyDpi(dpi));
        hardwareCall(applyReportRate(1000));
      }
      get().notify("DPI and report rate restored to defaults");
    },

    selectZone: (selectedZone) => set({ selectedZone }),

    updateZone: (zoneId, patch) => {
      const next = withProfile(get(), (profile) => {
        const current = profile.lighting.zones[zoneId] ?? {
          effect: "fixed" as LightingEffect,
          color: [0, 184, 252] as [number, number, number],
          brightness: 100,
          rate_ms: 8000,
        };
        profile.lighting.zones[zoneId] = { ...current, ...patch };
      });
      commitConfig(next);
      writeLighting(zoneId);
    },

    syncLightingZones: () => {
      const state = get();
      const source = activeProfile().lighting.zones[state.selectedZone];
      if (!source) return;
      const next = withProfile(state, (profile) => {
        for (const zoneId of Object.keys(profile.lighting.zones)) {
          profile.lighting.zones[zoneId] = clone(source);
        }
        for (const zone of state.snapshot.devices.flatMap((device) => device.lighting_zones)) {
          profile.lighting.zones[zone.id] = clone(source);
        }
      });
      commitConfig(next);
      if (get().hardwareConnected) {
        const updated = activeProfile();
        for (const id of zoneIds()) {
          const zone = updated.lighting.zones[id];
          if (zone) hardwareCall(applyLighting(id, zone));
        }
      }
      get().notify("Lighting zones synced");
    },

    setActiveProfile: (profileId) => {
      const state = get();
      const nextProfile = state.config.profiles.find((profile) => profile.id === profileId);
      if (!nextProfile) return;
      const next = clone(state.config);
      const app = next.applications.find((entry) => entry.id === nextProfile.application_id);
      if (app) app.active_profile_id = profileId;
      set({
        config: next,
        activeProfileId: profileId,
        snapshot: { ...state.snapshot, active_profile_id: profileId },
        selectedControl: null,
        pendingAction: null,
        pendingLabel: null,
      });
      persistConfig(next);
      persistRuntime(profileId, state.profileLocked);
      pushEngineConfig(30);
      if (state.hardwareConnected) {
        hardwareCall(applyProfile(nextProfile, zoneIds()));
      }
    },

    applyActiveHardware: () => {
      const profile = activeProfile();
      void applyProfileHardware(profile).catch((error) => {
        get().notify(`Hardware: ${String(error)}`, "error");
      });
    },

    toggleProfileLock: () => {
      const state = get();
      const profileLocked = !state.profileLocked;
      set({
        profileLocked,
        snapshot: { ...state.snapshot, profile_locked: profileLocked },
      });
      persistRuntime(state.activeProfileId, profileLocked);
      get().notify(profileLocked ? "Profile locked" : "Profile unlocked");
    },

    createApplication: (input) => {
      const state = get();
      const process = input.process.trim();
      if (!process) {
        get().notify("Enter an executable name or path", "error");
        return null;
      }
      const title = normalizeTitleFilter(input.title_contains);
      if (
        state.config.applications.some((app) => sameApplicationMatcher(app, process, title))
      ) {
        get().notify("An application with that rule already exists", "error");
        return null;
      }
      const next = clone(state.config);
      const source = activeDesktopProfile(next) ?? next.profiles[0];
      const applicationId = crypto.randomUUID();
      const profile = clone(source);
      profile.id = applicationId;
      profile.name = "Default";
      profile.application_id = applicationId;
      const app: Application = {
        id: applicationId,
        name: input.name?.trim() || applicationNameFromProcess(process),
        process,
        title_contains: title,
        active_profile_id: profile.id,
        default_profile_id: profile.id,
      };
      next.applications.push(app);
      next.profiles.push(profile);
      commitConfig(next);
      get().notify(`Added ${app.name}`);
      return applicationId;
    },

    updateApplication: (applicationId, patch) => {
      const state = get();
      const next = clone(state.config);
      const app = next.applications.find((entry) => entry.id === applicationId);
      if (!app) return;
      if (patch.name !== undefined) {
        const name = patch.name.trim();
        if (!name) {
          get().notify("Application name cannot be empty", "error");
          return;
        }
        app.name = name;
      }
      if (app.id !== DESKTOP_APPLICATION_ID) {
        if (patch.process !== undefined) {
          const process = patch.process.trim();
          if (!process) {
            get().notify("Enter an executable name or path", "error");
            return;
          }
          const title =
            "title_contains" in patch
              ? normalizeTitleFilter(patch.title_contains)
              : normalizeTitleFilter(app.title_contains);
          if (
            next.applications.some((entry) =>
              sameApplicationMatcher(entry, process, title, app.id),
            )
          ) {
            get().notify("An application with that rule already exists", "error");
            return;
          }
          app.process = process;
          if ("title_contains" in patch) app.title_contains = title;
        } else if ("title_contains" in patch) {
          app.title_contains = normalizeTitleFilter(patch.title_contains);
        }
      }
      if (patch.native_controls !== undefined) {
        app.native_controls = patch.native_controls.filter((id) =>
          NATIVE_BUTTON_CONTROLS.includes(id as (typeof NATIVE_BUTTON_CONTROLS)[number]),
        );
      }
      commitConfig(next);
      get().notify("Application updated");
    },

    deleteApplication: (applicationId) => {
      const state = get();
      if (applicationId === DESKTOP_APPLICATION_ID) {
        get().notify("The desktop fallback cannot be deleted", "error");
        return;
      }
      const app = state.config.applications.find((entry) => entry.id === applicationId);
      if (!app) return;
      const removedProfileIds = new Set(
        state.config.profiles
          .filter((profile) => profile.application_id === applicationId)
          .map((profile) => profile.id),
      );
      const next = clone(state.config);
      next.applications = next.applications.filter((entry) => entry.id !== applicationId);
      next.profiles = next.profiles.filter(
        (profile) => profile.application_id !== applicationId,
      );
      let activeProfileId = state.activeProfileId;
      if (removedProfileIds.has(activeProfileId)) {
        activeProfileId = activeDesktopProfile(next)?.id ?? next.profiles[0].id;
      }
      set({
        config: next,
        activeProfileId,
        snapshot: { ...state.snapshot, active_profile_id: activeProfileId },
      });
      persistConfig(next);
      persistRuntime(activeProfileId, state.profileLocked);
      pushEngineConfig(30);
      if (state.hardwareConnected && activeProfileId !== state.activeProfileId) {
        const profile = next.profiles.find((entry) => entry.id === activeProfileId);
        if (profile) hardwareCall(applyProfile(profile, zoneIds()));
      }
      get().notify(`${app.name} deleted`);
    },

    createProfile: (applicationId, name) => {
      const state = get();
      const app = state.config.applications.find((entry) => entry.id === applicationId);
      if (!app) return;
      const trimmed = name?.trim() || "New Profile";
      const siblings = profilesForApplication(state.config, applicationId);
      if (siblings.some((profile) => profile.name.toLowerCase() === trimmed.toLowerCase())) {
        get().notify("That application already has a profile with that name", "error");
        return;
      }
      const source =
        siblings.find((profile) => profile.id === app.default_profile_id) ??
        siblings.find((profile) => profile.id === app.active_profile_id) ??
        siblings[0];
      if (!source) return;
      const next = clone(state.config);
      const profile = clone(source);
      profile.id = crypto.randomUUID();
      profile.name = trimmed;
      profile.application_id = applicationId;
      next.profiles.push(profile);
      commitConfig(next);
      get().notify(`Created "${trimmed}" for ${app.name}`);
    },

    duplicateProfile: (profileId) => {
      const state = get();
      const source = state.config.profiles.find((profile) => profile.id === profileId);
      if (!source) return;
      const app = state.config.applications.find((entry) => entry.id === source.application_id);
      if (!app) return;
      const next = clone(state.config);
      const siblings = profilesForApplication(next, source.application_id);
      let name = `${source.name} copy`;
      let suffix = 2;
      while (siblings.some((profile) => profile.name.toLowerCase() === name.toLowerCase())) {
        name = `${source.name} copy ${suffix}`;
        suffix += 1;
      }
      const profile = clone(source);
      profile.id = crypto.randomUUID();
      profile.name = name;
      next.profiles.push(profile);
      commitConfig(next);
      get().notify(`Duplicated "${source.name}"`);
    },

    renameProfile: (profileId, name) => {
      const trimmed = name.trim();
      if (!trimmed) {
        get().notify("Profile name cannot be empty", "error");
        return;
      }
      const next = clone(get().config);
      const profile = next.profiles.find((entry) => entry.id === profileId);
      if (!profile) return;
      const duplicate = next.profiles.some(
        (entry) =>
          entry.id !== profileId &&
          entry.application_id === profile.application_id &&
          entry.name.toLowerCase() === trimmed.toLowerCase(),
      );
      if (duplicate) {
        get().notify("That application already has a profile with that name", "error");
        return;
      }
      profile.name = trimmed;
      set({ config: next });
      persistConfig(next);
    },

    deleteProfile: (profileId) => {
      const state = get();
      const profile = state.config.profiles.find((entry) => entry.id === profileId);
      if (!profile) return;
      const app = state.config.applications.find(
        (entry) => entry.id === profile.application_id,
      );
      if (!app) return;
      const siblings = profilesForApplication(state.config, app.id);
      if (siblings.length <= 1) {
        get().notify("An application needs at least one profile", "error");
        return;
      }
      if (app.default_profile_id === profileId) {
        get().notify("Make another profile the default first", "error");
        return;
      }
      const next = clone(state.config);
      next.profiles = next.profiles.filter((entry) => entry.id !== profileId);
      const nextApp = next.applications.find((entry) => entry.id === app.id);
      if (!nextApp) return;
      if (nextApp.active_profile_id === profileId) {
        nextApp.active_profile_id = nextApp.default_profile_id;
      }
      let activeProfileId = state.activeProfileId;
      if (activeProfileId === profileId) activeProfileId = nextApp.default_profile_id;
      set({
        config: next,
        activeProfileId,
        snapshot: { ...state.snapshot, active_profile_id: activeProfileId },
      });
      persistConfig(next);
      persistRuntime(activeProfileId, state.profileLocked);
      pushEngineConfig(30);
      if (state.hardwareConnected && activeProfileId !== state.activeProfileId) {
        const fallback = next.profiles.find((entry) => entry.id === activeProfileId);
        if (fallback) hardwareCall(applyProfile(fallback, zoneIds()));
      }
      get().notify("Profile deleted");
    },

    makeDefaultProfile: (profileId) => {
      const state = get();
      const profile = state.config.profiles.find((entry) => entry.id === profileId);
      if (!profile) return;
      const app = state.config.applications.find(
        (entry) => entry.id === profile.application_id,
      );
      if (!app) return;
      const next = clone(state.config);
      const nextApp = next.applications.find((entry) => entry.id === app.id);
      if (!nextApp) return;
      nextApp.default_profile_id = profileId;
      commitConfig(next);
      get().notify(`${profile.name} is now the default for ${app.name}`);
    },

    createMacro: (name) => {
      const macro: Macro = {
        id: crypto.randomUUID(),
        name: name.trim() || "New Macro",
        playback: "once",
        sequences: { simple: [], held: [], toggle: [], press: [], release: [] },
        steps: [],
        default_delay_ms: 50,
        use_standard_delay: true,
        show_key_events: true,
        onboardable: true,
      };
      const next = clone(get().config);
      next.macros.push(macro);
      commitConfig(next);
      return macro.id;
    },

    updateMacro: (macro) => {
      const next = clone(get().config);
      const index = next.macros.findIndex((entry) => entry.id === macro.id);
      if (index >= 0) next.macros[index] = macro;
      else next.macros.push(macro);
      commitConfig(next);
      get().notify("Macro saved");
    },

    deleteMacro: (macroId) => {
      const next = clone(get().config);
      next.macros = next.macros.filter((macro) => macro.id !== macroId);
      for (const profile of next.profiles) {
        for (const map of [profile.assignments.default_layer, profile.assignments.shift_layer]) {
          for (const [controlId, action] of Object.entries(map)) {
            if (action.type === "macro" && action.macro_id === macroId) {
              delete map[controlId];
            }
          }
        }
      }
      commitConfig(next);
      get().notify("Macro deleted");
    },

    createScript: (name = "New Script") => {
      const script: Script = {
        id: crypto.randomUUID(),
        name: name.trim() || "New Script",
        code: SCRIPT_TEMPLATE,
      };
      const next = clone(get().config);
      next.scripts.push(script);
      commitConfig(next);
      return script.id;
    },

    updateScript: (script) => {
      const trimmed = script.name.trim();
      if (!trimmed) {
        get().notify("Script name cannot be empty", "error");
        return;
      }
      const next = clone(get().config);
      const index = next.scripts.findIndex((entry) => entry.id === script.id);
      const saved = { ...script, name: trimmed };
      if (index >= 0) next.scripts[index] = saved;
      else next.scripts.push(saved);
      commitConfig(next);
    },

    deleteScript: (scriptId) => {
      void deletePythonScript(scriptId);
      const next = clone(get().config);
      next.scripts = next.scripts.filter((script) => script.id !== scriptId);
      for (const profile of next.profiles) {
        for (const map of [profile.assignments.default_layer, profile.assignments.shift_layer]) {
          for (const [controlId, action] of Object.entries(map)) {
            if (action.type === "run_script" && action.script_id === scriptId) {
              delete map[controlId];
            }
          }
        }
      }
      commitConfig(next);
      get().notify("Script deleted");
    },

    updateSettings: (patch) => {
      const next = clone(get().config);
      next.settings = { ...next.settings, ...patch };
      set({ config: next });
      persistConfig(next);
      if (
        "start_with_windows" in patch ||
        "start_minimized" in patch
      ) {
        void setAutostart(next.settings.start_with_windows, next.settings.start_minimized).catch(
          (error) => get().notify(`Autostart: ${String(error)}`, "error"),
        );
      }
    },

    setAppSettingsOpen: (appSettingsOpen) => set({ appSettingsOpen }),

    notify: (message, tone = "default") => {
      const id = ++toastId;
      set({ toast: { id, message, tone } });
      window.setTimeout(() => {
        if (get().toast?.id === id) set({ toast: null });
      }, 2600);
    },

    clearToast: (id) => {
      if (get().toast?.id === id) set({ toast: null });
    },

    resetLocalData: async () => {
      await clearLocalState();
      const config = defaultConfig();
      set({
        config,
        snapshot: mockSnapshot(),
        activeProfileId: config.profiles[0].id,
        profileLocked: false,
        route: { name: "home" },
        selectedControl: null,
        pendingAction: null,
        pendingLabel: null,
        appSettingsOpen: false,
      });
      pushEngineConfig(30);
      get().notify("Local data reset");
    },
  };
});
