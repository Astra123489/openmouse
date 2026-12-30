import type { Application, Config, Profile } from "./types";
import { DESKTOP_APPLICATION_ID } from "./defaults";

export { DESKTOP_APPLICATION_ID };

export function desktopApplication(config: Config): Application | undefined {
  return config.applications.find((app) => app.id === DESKTOP_APPLICATION_ID);
}

export function desktopProfile(config: Config): Profile | undefined {
  const app = desktopApplication(config);
  return app ? config.profiles.find((profile) => profile.id === app.active_profile_id) : undefined;
}

export function profilesForApplication(config: Config, applicationId: string): Profile[] {
  return config.profiles.filter((profile) => profile.application_id === applicationId);
}

export function applicationForProfile(
  config: Config,
  profile: Profile,
): Application | undefined {
  return config.applications.find((app) => app.id === profile.application_id);
}

export function activeProfileForApplication(
  config: Config,
  applicationId: string,
): Profile | undefined {
  const app = config.applications.find((entry) => entry.id === applicationId);
  return app ? config.profiles.find((profile) => profile.id === app.active_profile_id) : undefined;
}

export function normalizeTitleFilter(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function applicationNameFromProcess(process: string): string {
  const file = process.split(/[\\/]/).pop()?.trim() || process.trim();
  const stem = file.replace(/\.exe$/i, "").trim();
  return stem || "Application";
}
