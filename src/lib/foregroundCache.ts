import type { ForegroundProfile } from "./hardware";

let lastExternal: ForegroundProfile | null = null;

export function rememberExternalForeground(app: ForegroundProfile) {
  lastExternal = app;
}

export function getLastExternalForeground(): ForegroundProfile | null {
  return lastExternal;
}
