import type {
  Action,
  Config,
  DpiCommand,
  Key,
  Macro,
  MediaCommand,
  Modifier,
  SystemCommand,
} from "./types";

const modifierLabel: Record<Modifier, string> = {
  control: "Ctrl",
  shift: "Shift",
  alt: "Alt",
  meta: "Win",
};

const systemLabels: Record<SystemCommand, string> = {
  copy: "Copy",
  cut: "Cut",
  paste: "Paste",
  undo: "Undo",
  redo: "Redo",
  select_all: "Select All",
  save: "Save",
  print: "Print",
  browser_back: "Back",
  browser_forward: "Forward",
  browser_refresh: "Refresh",
  browser_home: "Home",
  search: "Search",
  show_desktop: "Show Desktop",
  task_view: "Task View",
  lock: "Lock PC",
  sleep: "Sleep",
  file_explorer: "File Explorer",
};

const mediaLabels: Record<MediaCommand, string> = {
  play_pause: "Play / Pause",
  next_track: "Next Track",
  previous_track: "Previous Track",
  stop: "Stop",
  mute: "Mute",
  volume_up: "Volume Up",
  volume_down: "Volume Down",
};

const dpiLabels: Record<string, string> = {
  next_level: "Next DPI Level",
  previous_level: "Previous DPI Level",
};

export function keyLabel(key: Key): string {
  return key.label ?? `VK ${key.vk}`;
}

export function chordLabel(key: Key, modifiers: Modifier[]): string {
  return [...modifiers.map((modifier) => modifierLabel[modifier]), keyLabel(key)].join(" + ");
}

export function dpiCommandLabel(command: DpiCommand): string {
  if (typeof command === "string") return dpiLabels[command] ?? command;
  if ("set_level" in command) return `Set DPI Level ${command.set_level.index + 1}`;
  if ("shift" in command) return "DPI Shift";
  return "DPI Action";
}

export function actionLabel(action: Action, config: Config): string {
  switch (action.type) {
    case "none":
      return "Disabled";
    case "key":
      return chordLabel(action.key, action.modifiers);
    case "mouse": {
      const labels = {
        left: "Left Click",
        right: "Right Click",
        middle: "Middle Click",
        back: "Back",
        forward: "Forward",
      };
      return labels[action.button];
    }
    case "macro":
      return config.macros.find((macro) => macro.id === action.macro_id)?.name ?? "Missing macro";
    case "media":
      return mediaLabels[action.command];
    case "system":
      return systemLabels[action.command];
    case "profile": {
      const target = action.target;
      if (target === "next") return "Next Profile";
      if (target === "previous") return "Previous Profile";
      return config.profiles.find((profile) => profile.id === target.activate.profile_id)?.name ?? "Profile";
    }
    case "dpi":
      return dpiCommandLabel(action.command);
    case "scroll":
      if (action.dy < 0) return "Scroll Up";
      if (action.dy > 0) return "Scroll Down";
      if (action.dx < 0) return "Scroll Left";
      return "Scroll Right";
    case "launch":
      return action.path.split(/[\\/]/).pop() ?? action.path;
    case "text":
      return `Type "${action.text.slice(0, 22)}${action.text.length > 22 ? "…" : ""}"`;
    case "run_script": {
      const name =
        config.scripts.find((script) => script.id === action.script_id)?.name ??
        "Missing script";
      return name.length > 34 ? `${name.slice(0, 34)}…` : name;
    }
    case "shift_layer":
      return "G-Shift";
    case "wheel":
      return "Macro Wheel";
  }
}

export function actionsEqual(a: Action | undefined, b: Action | undefined): boolean {
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function macroMatches(action: Action | undefined, macro: Macro): boolean {
  return action?.type === "macro" && action.macro_id === macro.id;
}

export function rgbToHex(color: [number, number, number]): string {
  return `#${color.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!match) return [0, 184, 252];
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
}

export function effectLabel(effect: "off" | "fixed" | "breathing" | "color_cycle"): string {
  return {
    off: "Off",
    fixed: "Fixed",
    breathing: "Breathing",
    color_cycle: "Color Cycle",
  }[effect];
}

export function playbackLabel(playback: Macro["playback"]): string {
  if (playback === "once") return "Play once";
  if (playback === "loop") return "Repeat continuously";
  if (playback === "while_held") return "Repeat while held";
  if (playback === "toggle") return "Toggle on/off";
  if (playback === "sequence") return "Sequence";
  return `Repeat ${playback.repeat_count.count}×`;
}
