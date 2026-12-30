import {
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '../utils/cn';
import { Keycap } from './Badge';

export type DropdownEntry =
  | {
      type?: 'item';
      label: ReactNode;
      icon?: ReactNode;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      onSelect?: () => void;
    }
  | { type: 'separator' }
  | { type: 'label'; label: ReactNode };

export interface DropdownMenuProps {
  trigger: ReactNode;
  items: DropdownEntry[];
  /** Alignment of the menu panel relative to the trigger. Default `left`. */
  align?: 'left' | 'right';
  'aria-label'?: string;
  className?: string;
}

/**
 * Freebuff-style menu: #1a1d1a panel, 14px radius, 4px padding, 34px rows, 10px row radius,
 * optional green squircle shortcut badges.
 */
export function DropdownMenu({ trigger, items, align = 'left', 'aria-label': ariaLabel = 'Menu', className }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectableIndices = items
    .map((entry, index) => (entry.type === undefined || entry.type === 'item' ? (entry.disabled ? -1 : index) : -1))
    .filter((index) => index >= 0);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDownGlobal = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDownGlobal);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDownGlobal);
    };
  }, [open]);

  useEffect(() => {
    if (open && activeIndex >= 0) itemRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  const openMenu = (initialIndex?: number) => {
    setOpen(true);
    setActiveIndex(initialIndex ?? selectableIndices[0] ?? -1);
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const pos = selectableIndices.indexOf(activeIndex);
      const nextPos =
        event.key === 'ArrowDown'
          ? (pos + 1) % selectableIndices.length
          : pos <= 0
            ? selectableIndices.length - 1
            : pos - 1;
      setActiveIndex(selectableIndices[nextPos] ?? -1);
    }
  };

  const triggerNode: ReactNode = isValidElement(trigger)
    ? cloneElement(trigger as ReactElement<Record<string, unknown>>, {
        onClick: (event: React.MouseEvent) => {
          (trigger.props as { onClick?: (e: React.MouseEvent) => void }).onClick?.(event);
          if (!event.defaultPrevented) setOpen((prev) => !prev);
        },
        onKeyDown: (event: React.KeyboardEvent) => {
          (trigger.props as { onKeyDown?: (e: React.KeyboardEvent) => void }).onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            openMenu();
          }
        },
        'aria-haspopup': 'menu',
        'aria-expanded': open,
      })
    : trigger;

  return (
    <div ref={rootRef} className={cn('nori-menu-wrap', className)} onKeyDown={onMenuKeyDown}>
      {triggerNode}
      {open ? (
        <div className={cn('nori-menu', align === 'right' && 'nori-menu--right')} role="menu" aria-label={ariaLabel}>
          {items.map((entry, index) => {
            if (entry.type === 'separator') {
              return <div key={index} role="separator" className="nori-menu__separator" />;
            }
            if (entry.type === 'label') {
              return (
                <div key={index} className="nori-menu__label">
                  {entry.label}
                </div>
              );
            }
            return (
              <button
                key={index}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                role="menuitem"
                disabled={entry.disabled}
                data-highlighted={activeIndex === index ? 'true' : undefined}
                className={cn('nori-menu__item', entry.danger && 'nori-menu__item--danger')}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  setOpen(false);
                  entry.onSelect?.();
                }}
              >
                <span className="nori-menu__item-main">
                  {entry.icon}
                  {entry.label}
                </span>
                {entry.shortcut ? <Keycap>{entry.shortcut}</Keycap> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
