import { Fragment, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Keycap } from './Badge';
import type { DropdownEntry } from './DropdownMenu';

export interface MenuEntriesProps {
  items: DropdownEntry[];
  activeIndex: number;
  onHover: (index: number) => void;
  onSelectItem: (onSelect?: () => void) => void;
  itemRefs?: React.MutableRefObject<Array<HTMLButtonElement | null>>;
}

/** Shared menu row renderer used by DropdownMenu and ContextMenu so shortcuts, icons and separators stay identical. */
export function MenuEntries({ items, activeIndex, onHover, onSelectItem, itemRefs }: MenuEntriesProps): ReactNode {
  return items.map((entry, index) => {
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
      <Fragment key={index}>
        <button
          ref={
            itemRefs
              ? (el) => {
                  itemRefs.current[index] = el;
                }
              : undefined
          }
          type="button"
          role="menuitem"
          disabled={entry.disabled}
          data-highlighted={activeIndex === index ? 'true' : undefined}
          className={cn('nori-menu__item', entry.danger && 'nori-menu__item--danger')}
          onMouseEnter={() => onHover(index)}
          onClick={() => onSelectItem(entry.onSelect)}
        >
          <span className="nori-menu__item-main">
            {entry.icon}
            {entry.label}
          </span>
          {entry.shortcut ? <Keycap>{entry.shortcut}</Keycap> : null}
        </button>
      </Fragment>
    );
  });
}

export function selectableMenuIndices(items: DropdownEntry[]): number[] {
  return items
    .map((entry, index) =>
      entry.type === undefined || entry.type === 'item' ? (entry.disabled ? -1 : index) : -1,
    )
    .filter((index) => index >= 0);
}
