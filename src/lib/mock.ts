import type {
  Config,
  ControlDescriptor,
  DeviceDescriptor,
  RuntimeSnapshot,
} from "./types";
import { defaultProfile, defaultSettings, DESKTOP_APPLICATION_ID } from "./defaults";

const controls: ControlDescriptor[] = [
  { id: "mouse.left", label: "Primary Click", group: "primary" },
  { id: "mouse.right", label: "Secondary Click", group: "primary" },
  { id: "mouse.middle", label: "Middle Click", group: "primary" },
  { id: "mouse.back", label: "Back", group: "side" },
  { id: "mouse.forward", label: "Forward", group: "side" },
  { id: "wheel.left", label: "Scroll Left", group: "wheel" },
  { id: "wheel.right", label: "Scroll Right", group: "wheel" },
  { id: "mouse.sniper", label: "Sniper / DPI Shift", group: "dpi" },
  { id: "mouse.dpi_up", label: "DPI Up", group: "dpi" },
  { id: "mouse.dpi_down", label: "DPI Down", group: "dpi" },
  { id: "mouse.profile", label: "Onboard Profile Cycle", group: "custom" },
];

export const device: DeviceDescriptor = {
  id: "logitech-g502-hero",
  name: "G502 HERO",
  vendor: "Logitech",
  vendor_id: 0x046d,
  product_id: 0xc08b,
  transport: "USB",
  capabilities: {
    dpi: true,
    lighting: true,
    report_rate: true,
    battery: false,
    hidpp: true,
    dpi_range: { min: 100, max: 25600, step: 50 },
    report_rates_hz: [1000, 500, 250, 125],
  },
  controls,
  lighting_zones: [
    { id: "primary", label: "Primary" },
    { id: "logo", label: "Logo" },
  ],
  battery: { wired: true, charging: false },
  firmware: "127.3.10",
};

export const desktopProfile = () => defaultProfile();

export const defaultConfig = (): Config => {
  const profile = desktopProfile();
  return {
    schema_version: 2,
    applications: [
      {
        id: DESKTOP_APPLICATION_ID,
        name: "Desktop",
        process: "",
        active_profile_id: profile.id,
        default_profile_id: profile.id,
      },
    ],
    profiles: [profile],
    macros: [],
    scripts: [],
    settings: defaultSettings(),
  };
};

export const mockSnapshot = (): RuntimeSnapshot => ({
  agent_version: "0.4.5-preview",
  devices: [device],
  active_device_id: device.id,
  active_profile_id: "desktop",
  profile_locked: false,
  suspended: false,
  agent_elevated: false,
  ghub_running: false,
});
