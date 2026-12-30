import type { Action, Key, Modifier, MouseButton } from "./types";

export type CommandTab = "commands" | "keys" | "actions" | "macros" | "scripts" | "system";

export interface CommandDef {
  id: string;
  label: string;
  shortcut?: string;
  action: Action;
  section?: string;
}

export interface KeyChoice {
  label: string;
  key: Key;
}

const key = (label: string, vk: number): Key => ({ vk, label });

const chordAction = (
  label: string,
  vk: number,
  modifiers: Modifier[] = [],
  mode: "tap" | "hold" = "tap",
): Action => ({
  type: "key",
  key: key(label, vk),
  modifiers,
  mode,
});

const mouseAction = (button: MouseButton): Action => ({
  type: "mouse",
  button,
  mode: "tap",
});

export const commandSections: { title: string; commands: CommandDef[] }[] = [
  {
    title: "Editing",
    commands: [
      { id: "redo", label: "Redo", shortcut: "Ctrl + Y", action: { type: "system", command: "redo" } },
      { id: "copy", label: "Copy", shortcut: "Ctrl + C", action: { type: "system", command: "copy" } },
      { id: "paste", label: "Paste", shortcut: "Ctrl + V", action: { type: "system", command: "paste" } },
      { id: "undo", label: "Undo", shortcut: "Ctrl + Z", action: { type: "system", command: "undo" } },
      { id: "cut", label: "Cut", shortcut: "Ctrl + X", action: { type: "system", command: "cut" } },
      { id: "select-all", label: "Select All", shortcut: "Ctrl + A", action: { type: "system", command: "select_all" } },
      { id: "save", label: "Save", shortcut: "Ctrl + S", action: { type: "system", command: "save" } },
      { id: "new", label: "New", shortcut: "Ctrl + N", action: chordAction("N", 78, ["control"]) },
      { id: "find", label: "Find", shortcut: "Ctrl + F", action: chordAction("F", 70, ["control"]) },
      { id: "close-tab", label: "Close Tab", shortcut: "Ctrl + W", action: chordAction("W", 87, ["control"]) },
      { id: "new-tab", label: "New Tab", shortcut: "Ctrl + T", action: chordAction("T", 84, ["control"]) },
      { id: "next-tab", label: "Next Tab", shortcut: "Ctrl + Tab", action: chordAction("Tab", 9, ["control"]) },
      { id: "previous-tab", label: "Previous Tab", shortcut: "Ctrl + Shift + Tab", action: chordAction("Tab", 9, ["control", "shift"]) },
      { id: "zoom-in", label: "Zoom In", shortcut: "Ctrl + =", action: chordAction("=", 187, ["control"]) },
      { id: "zoom-out", label: "Zoom Out", shortcut: "Ctrl + -", action: chordAction("-", 189, ["control"]) },
      { id: "zoom-reset", label: "Zoom Reset", shortcut: "Ctrl + 0", action: chordAction("0", 48, ["control"]) },
    ],
  },
  {
    title: "Windows",
    commands: [
      { id: "file-explorer", label: "Open File Explorer", shortcut: "Win + E", action: { type: "system", command: "file_explorer" } },
      { id: "lock", label: "Lock PC", shortcut: "Win + L", action: { type: "system", command: "lock" } },
      { id: "task-view", label: "Open Task View", shortcut: "Win + Tab", action: { type: "system", command: "task_view" } },
      { id: "show-desktop", label: "Hide/Show Desktop", shortcut: "Win + D", action: { type: "system", command: "show_desktop" } },
      { id: "search-windows", label: "Open Search", shortcut: "Win + S", action: { type: "system", command: "search" } },
      { id: "run-dialog", label: "Run Dialog", shortcut: "Win + R", action: chordAction("R", 82, ["meta"]) },
      { id: "windows-settings", label: "Open Windows Settings", shortcut: "Win + I", action: chordAction("I", 73, ["meta"]) },
      { id: "emoji", label: "Open Emoji Panel", shortcut: "Win + .", action: chordAction(".", 190, ["meta"]) },
      { id: "clipboard", label: "Open Clipboard", shortcut: "Win + V", action: chordAction("V", 86, ["meta"]) },
    ],
  },
  {
    title: "Productivity",
    commands: [
      { id: "alt-tab", label: "Switch Between Apps", shortcut: "Alt + Tab", action: chordAction("Tab", 9, ["alt"]) },
      { id: "task-manager", label: "Open Task Manager", shortcut: "Ctrl + Shift + Esc", action: chordAction("Escape", 27, ["control", "shift"]) },
      { id: "exit-app", label: "Exit Active App", shortcut: "Alt + F4", action: chordAction("F4", 115, ["alt"]) },
      { id: "start-menu", label: "Open Start", shortcut: "Ctrl + Esc", action: chordAction("Escape", 27, ["control"]) },
    ],
  },
  {
    title: "Navigation",
    commands: [
      { id: "browser-back", label: "Go Back", shortcut: "Alt + Left", action: { type: "system", command: "browser_back" } },
      { id: "browser-forward", label: "Go Forward", shortcut: "Alt + Right", action: { type: "system", command: "browser_forward" } },
      { id: "browser-refresh", label: "Refresh", shortcut: "F5", action: { type: "system", command: "browser_refresh" } },
      { id: "browser-home", label: "Go Home", shortcut: "Alt + Home", action: { type: "system", command: "browser_home" } },
    ],
  },
  {
    title: "Mouse",
    commands: [
      { id: "mouse-left", label: "Primary Click", action: mouseAction("left") },
      { id: "mouse-right", label: "Secondary Click", action: mouseAction("right") },
      { id: "mouse-middle", label: "Middle Click", action: mouseAction("middle") },
      { id: "mouse-back", label: "Back", action: mouseAction("back") },
      { id: "mouse-forward", label: "Forward", action: mouseAction("forward") },
      { id: "scroll-up", label: "Scroll Up", action: { type: "scroll", dx: 0, dy: -1 } },
      { id: "scroll-down", label: "Scroll Down", action: { type: "scroll", dx: 0, dy: 1 } },
      { id: "scroll-left", label: "Scroll Left", action: { type: "scroll", dx: -1, dy: 0 } },
      { id: "scroll-right", label: "Scroll Right", action: { type: "scroll", dx: 1, dy: 0 } },
    ],
  },
];

export const actionCommands: CommandDef[] = [
  { id: "dpi-next", label: "Next DPI Level", action: { type: "dpi", command: "next_level" } },
  { id: "dpi-previous", label: "Previous DPI Level", action: { type: "dpi", command: "previous_level" } },
  { id: "dpi-shift", label: "DPI Shift", action: { type: "dpi", command: { shift: { index: 0 } } } },
  { id: "profile-next", label: "Next Profile", action: { type: "profile", target: "next" } },
  { id: "profile-previous", label: "Previous Profile", action: { type: "profile", target: "previous" } },
  { id: "g-shift", label: "G-Shift Layer", action: { type: "shift_layer" } },
  { id: "macro-wheel", label: "Macro Wheel", action: { type: "wheel" } },
  { id: "disabled", label: "Disable Button", action: { type: "none" } },
  { id: "media-play", label: "Play / Pause", action: { type: "media", command: "play_pause" } },
  { id: "media-next", label: "Next Track", action: { type: "media", command: "next_track" } },
  { id: "media-previous", label: "Previous Track", action: { type: "media", command: "previous_track" } },
  { id: "media-mute", label: "Mute", action: { type: "media", command: "mute" } },
  { id: "media-vol-up", label: "Volume Up", action: { type: "media", command: "volume_up" } },
  { id: "media-vol-down", label: "Volume Down", action: { type: "media", command: "volume_down" } },
];

export const systemCommands: CommandDef[] = [
  { id: "sys-copy", label: "Copy", shortcut: "Ctrl + C", action: { type: "system", command: "copy" } },
  { id: "sys-paste", label: "Paste", shortcut: "Ctrl + V", action: { type: "system", command: "paste" } },
  { id: "sys-cut", label: "Cut", shortcut: "Ctrl + X", action: { type: "system", command: "cut" } },
  { id: "sys-undo", label: "Undo", shortcut: "Ctrl + Z", action: { type: "system", command: "undo" } },
  { id: "sys-redo", label: "Redo", shortcut: "Ctrl + Y", action: { type: "system", command: "redo" } },
  { id: "sys-select-all", label: "Select All", shortcut: "Ctrl + A", action: { type: "system", command: "select_all" } },
  { id: "sys-save", label: "Save", shortcut: "Ctrl + S", action: { type: "system", command: "save" } },
  { id: "sys-print", label: "Print", shortcut: "Ctrl + P", action: { type: "system", command: "print" } },
  { id: "sys-show-desktop", label: "Show Desktop", shortcut: "Win + D", action: { type: "system", command: "show_desktop" } },
  { id: "sys-task-view", label: "Task View", shortcut: "Win + Tab", action: { type: "system", command: "task_view" } },
  { id: "sys-lock", label: "Lock PC", shortcut: "Win + L", action: { type: "system", command: "lock" } },
  { id: "sys-sleep", label: "Sleep", action: { type: "system", command: "sleep" } },
  { id: "sys-explorer", label: "Open File Explorer", shortcut: "Win + E", action: { type: "system", command: "file_explorer" } },
];

export const keyGroups: { title: string; keys: KeyChoice[] }[] = [
  {
    title: "Letters",
    keys: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => ({
      label: letter,
      key: key(letter, letter.charCodeAt(0)),
    })),
  },
  {
    title: "Numbers",
    keys: "1234567890".split("").map((digit) => ({
      label: digit,
      key: key(digit, digit.charCodeAt(0)),
    })),
  },
  {
    title: "Function",
    keys: Array.from({ length: 12 }, (_, index) => ({
      label: `F${index + 1}`,
      key: key(`F${index + 1}`, 112 + index),
    })),
  },
  {
    title: "Navigation",
    keys: [
      { label: "Tab", key: key("Tab", 9) },
      { label: "Enter", key: key("Enter", 13) },
      { label: "Esc", key: key("Escape", 27) },
      { label: "Space", key: key("Space", 32) },
      { label: "Backspace", key: key("Backspace", 8) },
      { label: "Delete", key: key("Delete", 46) },
      { label: "Home", key: key("Home", 36) },
      { label: "End", key: key("End", 35) },
      { label: "Page Up", key: key("PageUp", 33) },
      { label: "Page Down", key: key("PageDown", 34) },
      { label: "↑", key: key("ArrowUp", 38) },
      { label: "↓", key: key("ArrowDown", 40) },
      { label: "←", key: key("ArrowLeft", 37) },
      { label: "→", key: key("ArrowRight", 39) },
    ],
  },
  {
    title: "Symbols",
    keys: [
      { label: "-", key: key("-", 189) },
      { label: "=", key: key("=", 187) },
      { label: "[", key: key("[", 219) },
      { label: "]", key: key("]", 221) },
      { label: ";", key: key(";", 186) },
      { label: "'", key: key("'", 222) },
      { label: ",", key: key(",", 188) },
      { label: ".", key: key(".", 190) },
      { label: "/", key: key("/", 191) },
      { label: "\\", key: key("\\", 220) },
      { label: "`", key: key("`", 192) },
    ],
  },
  {
    title: "Modifiers",
    keys: [
      { label: "Ctrl", key: key("Control", 17) },
      { label: "Shift", key: key("Shift", 16) },
      { label: "Alt", key: key("Alt", 18) },
      { label: "Win", key: key("Meta", 91) },
    ],
  },
];

const codeToKey: Record<string, Key> = {
  Tab: key("Tab", 9),
  Enter: key("Enter", 13),
  Escape: key("Escape", 27),
  Space: key("Space", 32),
  Backspace: key("Backspace", 8),
  Delete: key("Delete", 46),
  Insert: key("Insert", 45),
  Home: key("Home", 36),
  End: key("End", 35),
  PageUp: key("PageUp", 33),
  PageDown: key("PageDown", 34),
  ArrowUp: key("ArrowUp", 38),
  ArrowDown: key("ArrowDown", 40),
  ArrowLeft: key("ArrowLeft", 37),
  ArrowRight: key("ArrowRight", 39),
  Minus: key("-", 189),
  Equal: key("=", 187),
  BracketLeft: key("[", 219),
  BracketRight: key("]", 221),
  Semicolon: key(";", 186),
  Quote: key("'", 222),
  Comma: key(",", 188),
  Period: key(".", 190),
  Slash: key("/", 191),
  Backslash: key("\\", 220),
  Backquote: key("`", 192),
  ControlLeft: key("Control", 17),
  ShiftLeft: key("Shift", 16),
  AltLeft: key("Alt", 18),
  MetaLeft: key("Meta", 91),
};

export function keyFromEvent(event: KeyboardEvent): Key | null {
  if (event.code.startsWith("Key") && event.code.length === 4) {
    const letter = event.code.slice(3);
    return key(letter, letter.charCodeAt(0));
  }
  if (event.code.startsWith("Digit") && event.code.length === 6) {
    const digit = event.code.slice(5);
    return key(digit, digit.charCodeAt(0));
  }
  if (/^F\d{1,2}$/.test(event.code)) {
    const number = Number(event.code.slice(1));
    if (number >= 1 && number <= 24) return key(event.code, 111 + number);
  }
  return codeToKey[event.code] ?? null;
}

export function modifierFromEvent(event: KeyboardEvent): Modifier | null {
  if (event.key === "Control") return "control";
  if (event.key === "Shift") return "shift";
  if (event.key === "Alt") return "alt";
  if (event.key === "Meta") return "meta";
  return null;
}
