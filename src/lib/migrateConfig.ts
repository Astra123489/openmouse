import type {
  AppLink,
  AppSettings,
  Application,
  Config,
  Macro,
  MacroPlayback,
  MacroSequences,
  MacroStep,
  Profile,
  Script,
  WheelSettings,
  WheelSlice,
  WheelWing,
} from "./types";
import {
  defaultProfile,
  defaultSettings,
  defaultWheel,
  emptyWheelSlice,
  newWheelId,
  MAX_WHEEL_SLICES,
  MIN_WHEEL_SLICES,
  DESKTOP_APPLICATION_ID,
  NATIVE_BUTTON_CONTROLS,
  normalizeSkin,
} from "./defaults";
import { applicationNameFromProcess, normalizeTitleFilter } from "./profiles";

export interface LegacyConfig {
  schema_version: 1;
  default_profile_id: string;
  profiles: LegacyProfile[];
  macros?: Macro[];
  settings?: Partial<AppSettings>;
}

export type LegacyProfile = Omit<Profile, "application_id"> & { apps?: AppLink[] };

type LegacyMacro = Partial<Macro> & {
  id: string;
  name: string;
  playback?: MacroPlayback;
  steps?: MacroStep[];
};

function slotForPlayback(playback: MacroPlayback): keyof MacroSequences {
  if (playback === "toggle" || playback === "loop") return "toggle";
  if (playback === "while_held") return "held";
  if (playback === "sequence") return "press";
  return "simple";
}

export function normalizeMacro(raw: LegacyMacro): Macro {
  const playback: MacroPlayback = raw.playback === "loop" ? "toggle" : (raw.playback ?? "once");
  const sequences: MacroSequences = {
    simple: raw.sequences?.simple ?? [],
    held: raw.sequences?.held ?? [],
    toggle: raw.sequences?.toggle ?? [],
    press: raw.sequences?.press ?? [],
    release: raw.sequences?.release ?? [],
  };
  const legacySteps = Array.isArray(raw.steps) ? raw.steps : [];
  if (
    legacySteps.length > 0 &&
    Object.values(sequences).every((steps) => !Array.isArray(steps) || steps.length === 0)
  ) {
    sequences[slotForPlayback(playback)] = legacySteps;
  }
  return {
    id: raw.id,
    name: raw.name,
    playback,
    sequences,
    steps: [],
    default_delay_ms: raw.default_delay_ms ?? 50,
    use_standard_delay: raw.use_standard_delay ?? true,
    show_key_events: raw.show_key_events ?? true,
    color: raw.color,
    onboardable: raw.onboardable ?? true,
  };
}

function normalizeWing(raw: unknown): WheelWing | null {
  if (!raw || typeof raw !== "object") return null;
  const wing = raw as Partial<WheelWing>;
  if (!wing.action || typeof wing.action !== "object") return null;
  return {
    id: typeof wing.id === "string" && wing.id ? wing.id : newWheelId(),
    label: typeof wing.label === "string" ? wing.label : "",
    action: wing.action,
  };
}

function normalizeWheelSlice(raw: unknown): WheelSlice {
  if (!raw || typeof raw !== "object") return emptyWheelSlice();
  const source = raw as Partial<WheelSlice>;
  const kind = source.kind;
  const id = typeof source.id === "string" && source.id ? source.id : newWheelId();
  const label = typeof source.label === "string" ? source.label : "";
  if (kind?.type === "command" && kind.action) {
    return { id, label, kind: { type: "command", action: kind.action } };
  }
  if (kind?.type === "category") {
    const commands = (Array.isArray(kind.commands) ? kind.commands : [])
      .map(normalizeWing)
      .filter((wing): wing is WheelWing => wing !== null)
      .slice(0, 16);
    if (commands.length >= 2) {
      return { id, label, kind: { type: "category", commands } };
    }
  }
  return { id, label, kind: { type: "empty" } };
}

function normalizeWheel(raw: unknown): WheelSettings {
  const base = defaultWheel();
  if (!raw || typeof raw !== "object") return base;
  const source = raw as Partial<WheelSettings>;
  const slices = (Array.isArray(source.slices) ? source.slices : [])
    .map(normalizeWheelSlice)
    .slice(0, MAX_WHEEL_SLICES);
  while (slices.length < MIN_WHEEL_SLICES) slices.push(emptyWheelSlice());
  const scale = typeof source.scale === "number" && Number.isFinite(source.scale)
    ? Math.min(2, Math.max(0.8, source.scale))
    : 1;
  return {
    placement: source.placement === "center" ? "center" : "pointer",
    scale,
    slices,
  };
}

/** Fills in fields added after a config was saved by an older build. */
export function normalizeConfig(config: Config): Config {
  const scripts: Script[] = Array.isArray(config.scripts)
    ? config.scripts
        .filter(
          (script) =>
            script && typeof script.id === "string" && typeof script.name === "string",
        )
        .map((script) => ({
          id: script.id,
          name: script.name,
          code: typeof script.code === "string" ? script.code : "",
        }))
    : [];
  const savedSettings: Partial<AppSettings> = { ...(config.settings ?? {}) };
  delete (savedSettings as Partial<AppSettings> & { mouse_preset?: string }).mouse_preset;
  // Mouse illustrations and their custom piece layout were removed in HY 4.1 Flash.
  delete (savedSettings as Record<string, unknown>).mouse_layout;
  delete (savedSettings as Record<string, unknown>).mouse_finish;
  return {
    ...config,
    applications: (config.applications ?? []).map((app) => {
      const { raw_mouse_buttons: _legacy, ...rest } = app;
      const native = Array.isArray(app.native_controls)
        ? app.native_controls.filter((id) =>
            NATIVE_BUTTON_CONTROLS.includes(id as (typeof NATIVE_BUTTON_CONTROLS)[number]),
          )
        : app.raw_mouse_buttons
          ? [...NATIVE_BUTTON_CONTROLS]
          : [];
      return { ...rest, native_controls: native };
    }),
    macros: (config.macros ?? []).map((macro) => normalizeMacro(macro as LegacyMacro)),
    scripts,
    settings: {
      ...defaultSettings(),
      ...savedSettings,
      ui_skin: normalizeSkin(savedSettings.ui_skin),
      script_python_path: savedSettings.script_python_path ?? null,
    },
    profiles: config.profiles.map((profile) => ({
      ...profile,
      wheel: normalizeWheel(profile.wheel),
    })),
  };
}

export function isConfigV2(value: unknown): value is Config {
  if (!value || typeof value !== "object") return false;
  const config = value as Partial<Config>;
  return (
    config.schema_version === 2 &&
    Array.isArray(config.applications) &&
    config.applications.length > 0 &&
    config.applications.every(
      (app) =>
        typeof app?.id === "string" &&
        typeof app?.name === "string" &&
        typeof app?.active_profile_id === "string" &&
        typeof app?.default_profile_id === "string",
    ) &&
    Array.isArray(config.profiles) &&
    config.profiles.length > 0 &&
    config.profiles.every(
      (profile) =>
        typeof profile?.id === "string" && typeof profile?.application_id === "string",
    )
  );
}

export function isConfigV1(value: unknown): value is LegacyConfig {
  if (!value || typeof value !== "object") return false;
  const config = value as Partial<LegacyConfig>;
  return (
    config.schema_version === 1 &&
    typeof config.default_profile_id === "string" &&
    Array.isArray(config.profiles)
  );
}

function uniqueProfileId(used: Set<string>, preferred: string | undefined): string {
  const trimmed = preferred?.trim();
  if (trimmed && !used.has(trimmed)) {
    used.add(trimmed);
    return trimmed;
  }
  const id = crypto.randomUUID();
  used.add(id);
  return id;
}

function toProfile(source: LegacyProfile, id: string, applicationId: string): Profile {
  const base = defaultProfile(applicationId, "Profile", id);
  const { apps: _apps, ...rest } = structuredClone(source);
  return {
    ...base,
    ...rest,
    id,
    name: rest.name?.trim() || "Profile",
    application_id: applicationId,
    assignments: rest.assignments ?? base.assignments,
    dpi: rest.dpi ?? base.dpi,
    lighting: rest.lighting ?? base.lighting,
    report_rate: rest.report_rate === undefined ? base.report_rate : rest.report_rate,
  };
}

/**
 * Schema v1 linked one profile to many apps. Schema v2 makes apps own profiles,
 * so every app link becomes an app with copies of the profiles that pointed at it.
 */
export function migrateConfigV1(legacy: LegacyConfig): Config {
  const legacyProfiles = Array.isArray(legacy.profiles) ? legacy.profiles : [];
  const defaultId = legacy.default_profile_id ?? "";
  const applications: Application[] = [];
  const appProfileIds: string[][] = [];
  const appPreferred: Array<string | undefined> = [];
  const appKeys = new Map<string, number>();
  const profiles: Profile[] = [];
  const used = new Set<string>();
  const desktopCandidates: LegacyProfile[] = [];

  for (const source of legacyProfiles) {
    const links = Array.isArray(source.apps) ? source.apps : [];
    if (links.length === 0) {
      desktopCandidates.push(source);
      continue;
    }
    for (const link of links) {
      const process = link.process?.trim();
      if (!process) continue;
      const title = normalizeTitleFilter(link.title_contains);
      const key = `${process.toLowerCase()}\u0000${title?.toLowerCase() ?? ""}`;
      let index = appKeys.get(key);
      if (index === undefined) {
        index = applications.length;
        appKeys.set(key, index);
        applications.push({
          id: crypto.randomUUID(),
          name: applicationNameFromProcess(process),
          process,
          title_contains: title,
          active_profile_id: "",
          default_profile_id: "",
        });
        appProfileIds.push([]);
        appPreferred.push(undefined);
      }
      const profileId = uniqueProfileId(used, source.id);
      profiles.push(toProfile(source, profileId, applications[index].id));
      appProfileIds[index].push(profileId);
      if (source.id === defaultId && !appPreferred[index]) {
        appPreferred[index] = profileId;
      }
    }
  }

  const desktopHasDefault = desktopCandidates.some((profile) => profile.id === defaultId);
  const desktopProfiles: Profile[] = [];
  for (const source of desktopCandidates) {
    desktopProfiles.push(
      toProfile(source, uniqueProfileId(used, source.id), DESKTOP_APPLICATION_ID),
    );
  }
  if (!desktopHasDefault) {
    const source = legacyProfiles.find((profile) => profile.id === defaultId) ?? legacyProfiles[0];
    if (source) {
      desktopProfiles.push(
        toProfile(source, uniqueProfileId(used, DESKTOP_APPLICATION_ID), DESKTOP_APPLICATION_ID),
      );
    }
  }
  if (desktopProfiles.length === 0) {
    const seed = defaultProfile();
    seed.id = uniqueProfileId(used, DESKTOP_APPLICATION_ID);
    desktopProfiles.push(seed);
  }
  const desktopActive =
    (desktopHasDefault
      ? desktopProfiles.find((profile) => profile.id === defaultId)?.id
      : undefined) ?? desktopProfiles[0].id;
  profiles.push(...desktopProfiles);

  applications.forEach((app, index) => {
    const active = appPreferred[index] ?? appProfileIds[index][0];
    app.active_profile_id = active;
    app.default_profile_id = active;
  });
  applications.push({
    id: DESKTOP_APPLICATION_ID,
    name: "Desktop",
    process: "",
    active_profile_id: desktopActive,
    default_profile_id: desktopActive,
  });

  return normalizeConfig({
    schema_version: 2,
    applications,
    profiles,
    macros: (legacy.macros ?? []).map((macro) => normalizeMacro(macro as LegacyMacro)),
    scripts: [],
    settings: { ...defaultSettings(), ...legacy.settings, ui_skin: normalizeSkin(legacy.settings?.ui_skin) },
  });
}
