import { cn } from '../utils/cn';
import { Badge } from './Badge';
import { DropdownMenu, type DropdownEntry } from './DropdownMenu';
import { IconButton } from './IconButton';
import { SelectMenu } from './SelectMenu';
import { LockIcon, MoreIcon, UnlockIcon } from './icons';

export interface ProfileSummary {
  id: string;
  name: string;
  description?: string;
  /** Individually locked profiles cannot be switched away from. */
  locked?: boolean;
}

export interface ProfileBindingSummary {
  app: string;
  profileId: string;
}

export interface ProfileSwitcherProps {
  profiles: ProfileSummary[];
  activeId?: string;
  /** Global lock: only the active profile stays selectable and destructive actions are disabled. */
  locked?: boolean;
  /** Foreground app bindings; the apps bound to the active profile are listed underneath. */
  bindings?: ProfileBindingSummary[];
  onSelect: (id: string) => void;
  onLock?: (locked: boolean) => void;
  onManage?: () => void;
  onCreate?: () => void;
  onDuplicate?: (id: string) => void;
  onDelete?: (id: string) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

/**
 * Active-profile selector with lock control, per-app binding summary and an actions menu.
 */
export function ProfileSwitcher({
  profiles,
  activeId,
  locked = false,
  bindings,
  onSelect,
  onLock,
  onManage,
  onCreate,
  onDuplicate,
  onDelete,
  disabled,
  label = 'Active profile',
  className,
}: ProfileSwitcherProps) {
  const active = profiles.find((profile) => profile.id === activeId) ?? null;
  const boundApps = bindings?.filter((binding) => binding.profileId === activeId) ?? [];

  const options = profiles.map((profile) => ({
    value: profile.id,
    label: profile.name,
    meta: profile.description,
    badge:
      profile.locked || (locked && profile.id === activeId) ? (
        <Badge tone="warning">Locked</Badge>
      ) : profile.id === activeId ? (
        <Badge tone="accent">Active</Badge>
      ) : undefined,
    disabled: disabled || profile.locked || (locked && profile.id !== activeId),
  }));

  const items: DropdownEntry[] = [
    { label: 'New profile', disabled: !onCreate, onSelect: () => onCreate?.() },
    {
      label: 'Duplicate active profile',
      disabled: !onDuplicate || !active,
      onSelect: () => {
        if (active) onDuplicate?.(active.id);
      },
    },
    { label: 'Manage profiles…', disabled: !onManage, onSelect: () => onManage?.() },
    { type: 'separator' },
    {
      label: locked ? 'Unlock switching' : 'Lock switching',
      icon: locked ? <UnlockIcon size={13} /> : <LockIcon size={13} />,
      disabled: !onLock,
      onSelect: () => onLock?.(!locked),
    },
    {
      label: 'Delete active profile',
      danger: true,
      disabled: locked || !active || !onDelete,
      onSelect: () => {
        if (active) onDelete?.(active.id);
      },
    },
  ];

  return (
    <div
      className={cn('nori-profileswitcher', className)}
      data-locked={locked ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
    >
      <div className="nori-profileswitcher__row">
        <div className="nori-profileswitcher__select">
          <SelectMenu
            options={options}
            value={activeId}
            onChange={onSelect}
            placeholder="Choose profile…"
            aria-label={label}
            disabled={disabled}
            searchable={profiles.length > 6}
          />
        </div>
        {onLock ? (
          <IconButton
            variant="ghost"
            aria-label={locked ? 'Unlock profile switching' : 'Lock profile switching'}
            aria-pressed={locked}
            disabled={disabled}
            onClick={() => onLock(!locked)}
          >
            {locked ? <LockIcon size={14} /> : <UnlockIcon size={14} />}
          </IconButton>
        ) : null}
        <DropdownMenu
          align="right"
          aria-label="Profile actions"
          trigger={
            <IconButton variant="ghost" aria-label="Profile actions" disabled={disabled}>
              <MoreIcon size={14} />
            </IconButton>
          }
          items={items}
        />
      </div>

      {bindings !== undefined ? (
        <div className="nori-profileswitcher__bindings">
          <span className="nori-profileswitcher__bindings-label">Bound apps</span>
          {boundApps.length === 0 ? (
            <span className="nori-profileswitcher__bindings-empty">No app bindings for this profile</span>
          ) : (
            <span className="nori-profileswitcher__bindings-list">
              {boundApps.map((binding) => (
                <Badge key={binding.app} tone="neutral">
                  {binding.app}
                </Badge>
              ))}
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
