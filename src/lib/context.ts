import { createContext, useContext } from "react";
import type { DriverState } from "./driver";

export interface AppModel {
  state: DriverState;
  config: Record<string, unknown> | null;
  selectedDeviceId: string | null;
  setSelectedDeviceId: (id: string | null) => void;
  profileLocked: boolean;
  refresh: () => Promise<void>;
  updateConfig: (next: unknown) => Promise<void>;
  setActiveProfile: (deviceId: string, profileId: string) => Promise<void>;
  setLocked: (locked: boolean) => Promise<void>;
  deviceCommand: (
    deviceId: string,
    command: string,
    value?: unknown,
  ) => Promise<Record<string, unknown>>;
  notify: (message: string, tone?: "accent" | "info" | "warning" | "danger") => void;
}

export const AppContext = createContext<AppModel | null>(null);

export function useApp(): AppModel {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("AppContext missing");
  return ctx;
}
