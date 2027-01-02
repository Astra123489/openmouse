import type { AppSettings, LightingSettings, Profile, UiSkin, WheelSettings, WheelSlice } from "./types";

export const DESKTOP_APPLICATION_ID = "desktop";
/** Physical buttons Windows delivers as native mouse events (pass-through capable). */
export const NATIVE_BUTTON_CONTROLS = [
  "mouse.left",
  "mouse.right",
  "mouse.middle",
  "mouse.back",
  "mouse.forward",
] as const;
export const MIN_WHEEL_SLICES = 3;
export const MAX_WHEEL_SLICES = 8;

export function newWheelId(): string {
  return crypto.randomUUID();
}

export function emptyWheelSlice(): WheelSlice {
  return { id: newWheelId(), label: "", kind: { type: "empty" } };
}

export function defaultWheel(): WheelSettings {
  return {
    placement: "pointer",
    scale: 1,
    slices: Array.from({ length: MAX_WHEEL_SLICES }, emptyWheelSlice),
  };
}

export function defaultLighting(): LightingSettings {
  const zone = {
    effect: "color_cycle" as const,
    color: [0, 184, 252] as [number, number, number],
    brightness: 100,
    rate_ms: 8000,
  };
  return { zones: { primary: { ...zone }, logo: { ...zone } } };
}

export function defaultSettings(): AppSettings {
  return {
    start_with_windows: false,
    start_minimized: true,
    close_to_tray: true,
    show_notifications: true,
    script_python_path: null,
    ui_skin: "unihub",
  };
}

export function normalizeSkin(value: unknown): UiSkin {
  return value === "nori" ? "nori" : "unihub";
}

export function defaultProfile(
  applicationId = DESKTOP_APPLICATION_ID,
  name = "Default",
  id = applicationId,
): Profile {
  return {
    id,
    name,
    application_id: applicationId,
    assignments: {
      default_layer: {
        "mouse.sniper": { type: "dpi", command: { shift: { index: 0 } } },
        "mouse.dpi_up": { type: "dpi", command: "next_level" },
        "mouse.dpi_down": { type: "dpi", command: "previous_level" },
        "mouse.profile": { type: "profile", target: "next" },
      },
      shift_layer: {},
    },
    dpi: { levels: [400, 600, 800, 1200], active: 3, shift: 0 },
    lighting: defaultLighting(),
    wheel: defaultWheel(),
    report_rate: 1000,
  };
}
