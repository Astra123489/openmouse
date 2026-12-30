import type { Action, MacroEvent, MediaCommand, SystemCommand } from "./types";

export interface SystemCommandItem {
  id: string;
  label: string;
  shortcut?: string;
  event: MacroEvent;
}

export interface SystemCommandCategory {
  name: string;
  items: SystemCommandItem[];
}

export const systemCommandCategories: SystemCommandCategory[] = [
  {
    name: "Device",
    items: [
      { id: "mouse.primary", label: "Primary Click", event: { type: "mouse_click", button: "left" } },
      { id: "mouse.secondary", label: "Secondary Click", event: { type: "mouse_click", button: "right" } },
      { id: "mouse.middle", label: "Middle Click", event: { type: "mouse_click", button: "middle" } },
      { id: "mouse.back", label: "Back", event: { type: "mouse_click", button: "back" } },
      { id: "mouse.forward", label: "Forward", event: { type: "mouse_click", button: "forward" } },
    ],
  },
  {
    name: "Mouse",
    items: [
      { id: "wheel.up", label: "Scroll Up", event: { type: "wheel", dx: 0, dy: -1 } },
      { id: "wheel.down", label: "Scroll Down", event: { type: "wheel", dx: 0, dy: 1 } },
      { id: "wheel.left", label: "Scroll Left", event: { type: "wheel", dx: -1, dy: 0 } },
      { id: "wheel.right", label: "Scroll Right", event: { type: "wheel", dx: 1, dy: 0 } },
      { id: "dpi.next", label: "Next DPI Level", event: { type: "dpi", command: "next_level" } },
      { id: "dpi.previous", label: "Previous DPI Level", event: { type: "dpi", command: "previous_level" } },
    ],
  },
  {
    name: "G HUB",
    items: [
      { id: "profile.next", label: "Next Profile", event: { type: "profile", target: "next" } },
      { id: "profile.previous", label: "Previous Profile", event: { type: "profile", target: "previous" } },
    ],
  },
  {
    name: "Editing",
    items: [
      { id: "system.copy", label: "Copy", shortcut: "Ctrl + C", event: { type: "system", command: "copy" } },
      { id: "system.cut", label: "Cut", shortcut: "Ctrl + X", event: { type: "system", command: "cut" } },
      { id: "system.paste", label: "Paste", shortcut: "Ctrl + V", event: { type: "system", command: "paste" } },
      { id: "system.undo", label: "Undo", shortcut: "Ctrl + Z", event: { type: "system", command: "undo" } },
      { id: "system.redo", label: "Redo", shortcut: "Ctrl + Y", event: { type: "system", command: "redo" } },
      { id: "system.select_all", label: "Select All", shortcut: "Ctrl + A", event: { type: "system", command: "select_all" } },
      { id: "system.save", label: "Save", shortcut: "Ctrl + S", event: { type: "system", command: "save" } },
      { id: "system.print", label: "Print", shortcut: "Ctrl + P", event: { type: "system", command: "print" } },
    ],
  },
  {
    name: "Media",
    items: [
      { id: "media.play_pause", label: "Play / Pause", event: { type: "media", command: "play_pause" } },
      { id: "media.next", label: "Next Track", event: { type: "media", command: "next_track" } },
      { id: "media.previous", label: "Previous Track", event: { type: "media", command: "previous_track" } },
      { id: "media.stop", label: "Stop", event: { type: "media", command: "stop" } },
    ],
  },
  {
    name: "Audio",
    items: [
      { id: "audio.mute", label: "Mute", event: { type: "media", command: "mute" } },
      { id: "audio.volume_up", label: "Volume Up", event: { type: "media", command: "volume_up" } },
      { id: "audio.volume_down", label: "Volume Down", event: { type: "media", command: "volume_down" } },
    ],
  },
  {
    name: "OS",
    items: [
      { id: "os.lock", label: "Lock PC", shortcut: "Win + L", event: { type: "system", command: "lock" } },
      { id: "os.sleep", label: "Sleep", event: { type: "system", command: "sleep" } },
      { id: "os.desktop", label: "Show Desktop", shortcut: "Win + D", event: { type: "system", command: "show_desktop" } },
      { id: "os.task_view", label: "Task View", shortcut: "Win + Tab", event: { type: "system", command: "task_view" } },
      { id: "os.explorer", label: "File Explorer", shortcut: "Win + E", event: { type: "system", command: "file_explorer" } },
      { id: "os.search", label: "Windows Search", shortcut: "Win + S", event: { type: "system", command: "search" } },
      { id: "os.browser_back", label: "Browser Back", shortcut: "Alt + Left", event: { type: "system", command: "browser_back" } },
      { id: "os.browser_forward", label: "Browser Forward", shortcut: "Alt + Right", event: { type: "system", command: "browser_forward" } },
      { id: "os.browser_refresh", label: "Browser Refresh", shortcut: "F5", event: { type: "system", command: "browser_refresh" } },
      { id: "os.browser_home", label: "Browser Home", shortcut: "Alt + Home", event: { type: "system", command: "browser_home" } },
    ],
  },
];

export const commandItems = systemCommandCategories.flatMap((category) =>
  category.items.map((item) => ({ ...item, category: category.name })),
);

export const mediaLabels: Record<MediaCommand, string> = {
  play_pause: "Play / Pause",
  next_track: "Next Track",
  previous_track: "Previous Track",
  stop: "Stop",
  mute: "Mute",
  volume_up: "Volume Up",
  volume_down: "Volume Down",
};

export function commandKey(event: MacroEvent): string | null {
  switch (event.type) {
    case "system":
      return `system:${event.command}`;
    case "media":
      return `media:${event.command}`;
    case "mouse_click":
      return `mouse:${event.button}`;
    case "profile":
      return `profile:${event.target}`;
    case "dpi":
      return `dpi:${event.command}`;
    case "wheel":
      return `wheel:${event.dx}:${event.dy}`;
    default:
      return null;
  }
}

export function findCommand(event: MacroEvent) {
  const key = commandKey(event);
  return key ? commandItems.find((item) => commandKey(item.event) === key) : undefined;
}

export function systemLabel(command: SystemCommand): string {
  return (
    commandItems.find(
      (item) => item.event.type === "system" && item.event.command === command,
    )?.label ?? command
  );
}

export function actionForMacroEvent(event: MacroEvent): Action | null {
  switch (event.type) {
    case "system":
      return { type: "system", command: event.command };
    case "media":
      return { type: "media", command: event.command };
    case "mouse_click":
      return { type: "mouse", button: event.button, mode: "tap" };
    case "profile":
      return { type: "profile", target: event.target };
    case "dpi":
      return { type: "dpi", command: event.command };
    case "wheel":
      return { type: "scroll", dx: event.dx, dy: event.dy };
    default:
      return null;
  }
}
