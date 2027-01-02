export type Modifier = "control" | "shift" | "alt" | "meta";

export interface Key {
  vk: number;
  label?: string;
}

export type PressMode = "hold" | "tap";
export type MouseButton = "left" | "right" | "middle" | "back" | "forward";
export type MediaCommand =
  | "play_pause"
  | "next_track"
  | "previous_track"
  | "stop"
  | "mute"
  | "volume_up"
  | "volume_down";
export type SystemCommand =
  | "copy"
  | "cut"
  | "paste"
  | "undo"
  | "redo"
  | "select_all"
  | "save"
  | "print"
  | "browser_back"
  | "browser_forward"
  | "browser_refresh"
  | "browser_home"
  | "search"
  | "show_desktop"
  | "task_view"
  | "lock"
  | "sleep"
  | "file_explorer";
export type ProfileTarget =
  | "next"
  | "previous"
  | { activate: { profile_id: string } };
export type DpiCommand =
  | "next_level"
  | "previous_level"
  | { set_level: { index: number } }
  | { shift: { index: number } };

export type Action =
  | { type: "none" }
  | { type: "key"; key: Key; modifiers: Modifier[]; mode: PressMode }
  | { type: "mouse"; button: MouseButton; mode: PressMode }
  | { type: "macro"; macro_id: string }
  | { type: "media"; command: MediaCommand }
  | { type: "system"; command: SystemCommand }
  | { type: "profile"; target: ProfileTarget }
  | { type: "dpi"; command: DpiCommand }
  | { type: "scroll"; dx: number; dy: number }
  | { type: "launch"; path: string; args: string[] }
  | { type: "text"; text: string }
  | { type: "run_script"; script_id: string }
  | { type: "shift_layer" }
  | { type: "wheel" };

export type MacroPlayback =
  | "once"
  | { repeat_count: { count: number } }
  | "loop"
  | "while_held"
  | "toggle"
  | "sequence";

export type MacroEvent =
  | { type: "key"; vk: number; down: boolean; label?: string }
  | { type: "mouse_button"; button: MouseButton; down: boolean }
  | { type: "mouse_move"; dx: number; dy: number }
  | { type: "wheel"; dx: number; dy: number }
  | { type: "delay" }
  | { type: "text"; text: string }
  | { type: "launch"; path: string; args: string[] }
  | { type: "system"; command: SystemCommand }
  | { type: "media"; command: MediaCommand }
  | { type: "mouse_click"; button: MouseButton }
  | { type: "profile"; target: "next" | "previous" }
  | { type: "dpi"; command: "next_level" | "previous_level" };

export interface MacroStep {
  delay_ms: number;
  event: MacroEvent;
}

export interface MacroSequences {
  simple: MacroStep[];
  held: MacroStep[];
  toggle: MacroStep[];
  press: MacroStep[];
  release: MacroStep[];
}

export interface Macro {
  id: string;
  name: string;
  playback: MacroPlayback;
  sequences: MacroSequences;
  /** Flat steps from pre-0.3 configs; migrated on load. */
  steps: MacroStep[];
  default_delay_ms: number;
  use_standard_delay: boolean;
  show_key_events: boolean;
  color?: string;
  onboardable: boolean;
}

export interface Script {
  id: string;
  name: string;
  code: string;
}

export interface AppLink {
  process: string;
  title_contains?: string;
}

export interface Application {
  id: string;
  name: string;
  process: string;
  title_contains?: string;
  active_profile_id: string;
  default_profile_id: string;
  /** Physical buttons left native while this app is focused (per-button passthrough). */
  native_controls?: string[];
  /** Legacy all-or-nothing flag from the first game-mode build; normalized to native_controls. */
  raw_mouse_buttons?: boolean;
}

export interface Assignments {
  default_layer: Record<string, Action>;
  shift_layer: Record<string, Action>;
}

export interface DpiSettings {
  levels: number[];
  active: number;
  shift: number;
}

export type LightingEffect = "off" | "fixed" | "breathing" | "color_cycle";

export interface LightingZone {
  effect: LightingEffect;
  color: [number, number, number];
  brightness: number;
  rate_ms: number;
}

export interface LightingSettings {
  zones: Record<string, LightingZone>;
}

export interface WheelWing {
  id: string;
  label: string;
  action: Action;
}

export type WheelSliceKind =
  | { type: "empty" }
  | { type: "command"; action: Action }
  | { type: "category"; commands: WheelWing[] };

export interface WheelSlice {
  id: string;
  label: string;
  kind: WheelSliceKind;
}

export interface WheelSettings {
  placement: "pointer" | "center";
  scale: number;
  slices: WheelSlice[];
}

export interface WheelOverlaySlice {
  index: number;
  label: string;
  kind: "empty" | "command" | "category";
  startDeg: number;
  endDeg: number;
  centerDeg: number;
}

export interface WheelOverlayWing {
  index: number;
  label: string;
  startDeg: number;
  endDeg: number;
  centerDeg: number;
}

export interface WheelOverlayView {
  monitor: { x: number; y: number; width: number; height: number };
  center: { x: number; y: number };
  scale: number;
  coreRadius: number;
  innerRadius: number;
  fanInnerRadius: number;
  fanOuterRadius: number;
  slices: WheelOverlaySlice[];
  fan: WheelOverlayWing[];
  selectedSlice: number | null;
  selectedWing: number | null;
}

export interface Profile {
  id: string;
  name: string;
  application_id: string;
  assignments: Assignments;
  dpi: DpiSettings;
  lighting: LightingSettings;
  wheel: WheelSettings;
  report_rate: number | null;
}

export type UiSkin = "unihub" | "nori";

export interface AppSettings {
  start_with_windows: boolean;
  start_minimized: boolean;
  close_to_tray: boolean;
  show_notifications: boolean;
  script_python_path: string | null;
  /** Config window visual skin: classic UniHub dark/cyan or Nori native matte dark/leaf green. */
  ui_skin: UiSkin;
}

export interface Config {
  schema_version: number;
  applications: Application[];
  profiles: Profile[];
  macros: Macro[];
  scripts: Script[];
  settings: AppSettings;
}

export type ControlGroup = "primary" | "side" | "wheel" | "dpi" | "custom";

export interface ControlDescriptor {
  id: string;
  label: string;
  group: ControlGroup;
}

export interface LightingZoneDescriptor {
  id: string;
  label: string;
}

/* Mouse illustration types. The illustration is derived from the detected
 * controls at runtime; nothing here is persisted in the config. */
export type MouseFinish = "graphite" | "white" | "slate";

export type MousePieceKind =
  | "primary"
  | "secondary"
  | "wheel"
  | "back"
  | "forward"
  | "side"
  | "sniper"
  | "dpi_up"
  | "dpi_down"
  | "profile"
  | "tilt_left"
  | "tilt_right"
  | "wheel_up"
  | "wheel_down"
  | "extra";

export interface MousePiece {
  id: string;
  kind: MousePieceKind;
  x: number;
  y: number;
  rotation: number;
  control_id: string | null;
  z: number;
}

export interface MouseLayout {
  version: 2;
  pieces: MousePiece[];
}

export interface DpiRange {
  min: number;
  max: number;
  step: number;
}

export interface DeviceCapabilities {
  dpi: boolean;
  lighting: boolean;
  report_rate: boolean;
  battery: boolean;
  hidpp: boolean;
  dpi_range?: DpiRange;
  report_rates_hz: number[];
}

export interface BatteryState {
  percent?: number;
  charging: boolean;
  wired: boolean;
  voltage_mv?: number;
}

export interface DeviceDescriptor {
  id: string;
  name: string;
  vendor: string;
  vendor_id: number;
  product_id: number;
  serial?: string;
  transport: string;
  capabilities: DeviceCapabilities;
  controls: ControlDescriptor[];
  lighting_zones: LightingZoneDescriptor[];
  battery?: BatteryState;
  firmware?: string;
}

export interface RuntimeSnapshot {
  agent_version: string;
  devices: DeviceDescriptor[];
  active_device_id?: string;
  active_profile_id: string;
  profile_locked: boolean;
  suspended: boolean;
  agent_elevated: boolean;
  ghub_running: boolean;
}

export type DeviceTab = "assignments" | "dpi" | "lightsync" | "wheel" | "settings";

export type Route =
  | { name: "home" }
  | { name: "profiles" }
  | { name: "device"; tab: DeviceTab }
  | { name: "macro"; macroId: string | null }
  | { name: "scripts"; scriptId: string | null };

export interface DeviceState {
  config: Config;
  snapshot: RuntimeSnapshot;
  activeProfileId: string;
  profileLocked: boolean;
}
