import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Keycap } from './Badge';
import { CheckIcon } from './icons';

export type TrayMenuItemType = 'item' | 'separator' | 'checkbox' | 'header' | 'submenu';

export interface TrayMenuItem {
  id: string;
  label?: string;
  type?: TrayMenuItemType;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  shortcut?: string;
  items?: TrayMenuItem[];
}

/** Serialisable node the native Win32 / Tauri tray layer consumes. */
export interface Win32TrayMenuItem {
  id: string;
  label: string;
  kind: 'item' | 'separator' | 'checkbox' | 'header' | 'submenu';
  checked?: boolean;
  disabled?: boolean;
  items?: Win32TrayMenuItem[];
}

export interface TrayMenuState {
  paused?: boolean;
  profiles?: Array<{ id: string; name: string }>;
  activeProfileId?: string;
}

export interface TrayMenuDescriptorProps {
  items: TrayMenuItem[];
  /** Fires with the clicked item's id (submenu parents never fire). */
  onSelect?: (id: string, item: TrayMenuItem) => void;
  className?: string;
  'aria-label'?: string;
}

/** Builds the standard tray menu: open settings, pause hook, profile switcher, exit. */
export function buildTrayMenuDescriptor(state: TrayMenuState = {}): TrayMenuItem[] {
  const profiles = state.profiles ?? [];
  return [
    { id: 'open-settings', label: 'Open settings', shortcut: 'Ctrl+,' },
    { id: 'pause-hook', label: 'Pause hook', type: 'checkbox', checked: Boolean(state.paused) },
    {
      id: 'profiles',
      label: 'Profiles',
      type: 'submenu',
      items: profiles.length
        ? profiles.map((profile) => ({
            id: `profile:${profile.id}`,
            label: profile.name,
            type: 'checkbox' as const,
            checked: profile.id === state.activeProfileId,
          }))
        : [{ id: 'profiles:none', label: 'No profiles', disabled: true }],
    },
    { id: 'separator', type: 'separator' },
    { id: 'exit', label: 'Exit', danger: true },
  ];
}

/** Strips a TrayMenuItem tree down to the plain contract a native Win32 HMENU builder can consume. */
export function trayMenuToWin32(items: TrayMenuItem[]): Win32TrayMenuItem[] {
  return items.map((item) => {
    const kind = item.type ?? 'item';
    const node: Win32TrayMenuItem = {
      id: item.id,
      label: item.label ?? '',
      kind,
    };
    if (kind === 'checkbox') node.checked = Boolean(item.checked);
    if (kind !== 'separator' && kind !== 'header') node.disabled = Boolean(item.disabled);
    if (kind === 'submenu') node.items = trayMenuToWin32(item.items ?? []);
    return node;
  });
}

function renderItems(
  items: TrayMenuItem[],
  onSelect: TrayMenuDescriptorProps['onSelect'],
  depth: number,
): ReactNode {
  return items.map((item) => {
    const kind = item.type ?? 'item';
    if (kind === 'separator') {
      return <div key={item.id} role="separator" className="nori-traymenu__separator" />;
    }
    if (kind === 'header') {
      return (
        <div key={item.id} className="nori-traymenu__header">
          {item.label}
        </div>
      );
    }
    if (kind === 'submenu') {
      return (
        <div key={item.id} className="nori-traymenu__submenu" role="group" aria-label={item.label}>
          <div className="nori-traymenu__submenu-label">{item.label}</div>
          {renderItems(item.items ?? [], onSelect, depth + 1)}
        </div>
      );
    }
    const checkbox = kind === 'checkbox';
    return (
      <button
        key={item.id}
        type="button"
        role={checkbox ? 'menuitemcheckbox' : 'menuitem'}
        aria-checked={checkbox ? Boolean(item.checked) : undefined}
        aria-disabled={item.disabled || undefined}
        disabled={item.disabled}
        className={cn(
          'nori-traymenu__item',
          item.danger && 'nori-traymenu__item--danger',
          item.checked && 'nori-traymenu__item--checked',
        )}
        style={{ paddingLeft: 10 + depth * 14 }}
        onClick={() => {
          if (item.disabled) return;
          onSelect?.(item.id, item);
        }}
      >
        <span className="nori-traymenu__check" aria-hidden="true">
          {checkbox && item.checked ? <CheckIcon size={12} /> : null}
        </span>
        <span className="nori-traymenu__label">{item.label}</span>
        {item.shortcut ? <Keycap tone="neutral">{item.shortcut}</Keycap> : null}
      </button>
    );
  });
}

/**
 * Windows tray menu contract + visual preview. `buildTrayMenuDescriptor` produces the standard
 * open-settings / pause-hook / profiles / exit tree, `trayMenuToWin32` converts it to the plain
 * serialisable shape the native Win32 layer builds an HMENU from, and this component renders the
 * same tree for in-app preview and tests.
 */
export function TrayMenuDescriptor({
  items,
  onSelect,
  className,
  'aria-label': ariaLabel = 'Tray menu',
}: TrayMenuDescriptorProps) {
  return (
    <div className={cn('nori-traymenu', className)} role="menu" aria-label={ariaLabel}>
      {renderItems(items, onSelect, 0)}
    </div>
  );
}
