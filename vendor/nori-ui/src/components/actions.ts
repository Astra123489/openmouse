/**
 * Shared action vocabulary for HY 4.1 Flash style device configuration UIs:
 * ActionPicker, ButtonMapGrid, WheelMenuEditor and MacroStepList all speak the same `Action` shape.
 */

export type ActionCategory =
  | 'key'
  | 'combo'
  | 'mouse'
  | 'media'
  | 'system'
  | 'macro'
  | 'script'
  | 'profile'
  | 'scroll'
  | 'text'
  | 'launch'
  | 'wheel'
  | 'disable';

export interface Action {
  category: ActionCategory;
  /**
   * Canonical value: a combo string ("Ctrl+Shift+K"), a button or media token ("Back", "PlayPause"),
   * a macro/script/profile id, literal text, or an application path / URL.
   */
  value: string;
  /** Optional display label. When omitted, consumers can derive one with `describeAction`. */
  label?: string;
}

/** Lightweight read-only view of an assigned action, used by ButtonMapGrid and WheelMenuEditor. */
export interface ActionSummary {
  category: ActionCategory;
  label: string;
  value?: string;
}

export interface ActionPickerChoice {
  id: string;
  label: string;
  meta?: string;
}

/** Options shared by ActionPicker and the editors that embed it. */
export interface ActionPickerOptions {
  /** Categories offered to the user. Defaults to every category. */
  categories?: ActionCategory[];
  macros?: ActionPickerChoice[];
  scripts?: ActionPickerChoice[];
  profiles?: ActionPickerChoice[];
  /** Categories that cannot be used on the current device, mapped to the reason shown in a tooltip. */
  unsupported?: Partial<Record<ActionCategory, string>>;
}

export const ACTION_CATEGORIES: ActionCategory[] = [
  'key',
  'combo',
  'mouse',
  'media',
  'system',
  'macro',
  'script',
  'profile',
  'scroll',
  'text',
  'launch',
  'wheel',
  'disable',
];

export const ACTION_CATEGORY_LABELS: Record<ActionCategory, string> = {
  key: 'Key',
  combo: 'Key combo',
  mouse: 'Mouse button',
  media: 'Media',
  system: 'System',
  macro: 'Macro',
  script: 'Script',
  profile: 'Profile',
  scroll: 'Scroll',
  text: 'Text',
  launch: 'Launch app / URL',
  wheel: 'Wheel segment',
  disable: 'Disabled',
};

/** Built-in tokens offered for the fixed-list categories. */
export const ACTION_PRESETS: Partial<Record<ActionCategory, string[]>> = {
  mouse: ['Left', 'Right', 'Middle', 'Back', 'Forward', 'WheelUp', 'WheelDown', 'WheelLeft', 'WheelRight'],
  media: ['PlayPause', 'NextTrack', 'PrevTrack', 'Stop', 'Mute', 'VolumeUp', 'VolumeDown'],
  system: ['Copy', 'Paste', 'Cut', 'Undo', 'Redo', 'LockScreen', 'ShowDesktop', 'TaskView', 'Screenshot'],
  scroll: ['ScrollUp', 'ScrollDown', 'ScrollLeft', 'ScrollRight', 'PageUp', 'PageDown'],
  wheel: ['WheelUp', 'WheelDown', 'WheelLeft', 'WheelRight'],
  disable: ['none'],
};

/** "PlayPause" → "Play Pause"; keeps combos like "Ctrl+Shift+K" intact. */
export function humanizeActionValue(value: string): string {
  if (value.includes('+') || value.includes(' ')) return value;
  const spaced = value.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function describeAction(action: Action | ActionSummary | null | undefined): string {
  if (!action) return 'Unassigned';
  if (action.label) return action.label;
  if (action.category === 'disable') return 'Disabled';
  return humanizeActionValue(action.value ?? '');
}

export function summarizeAction(action: Action | null | undefined): ActionSummary | null {
  if (!action) return null;
  return {
    category: action.category,
    label: describeAction(action),
    value: action.value,
  };
}
