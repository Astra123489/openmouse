import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { IconButton } from './IconButton';
import { ChevronDownIcon, ChevronUpIcon } from './icons';

export interface ReorderItemState {
  index: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
  moveUp: () => void;
  moveDown: () => void;
}

export interface ReorderableListProps<T> {
  items: T[];
  /** Called with the reordered array and the move that produced it. */
  onReorder: (next: T[], move: { from: number; to: number }) => void;
  renderItem: (item: T, index: number, state: ReorderItemState) => ReactNode;
  getKey?: (item: T, index: number) => string | number;
  /** Used in the move buttons' accessible names ("Move <label> up"). */
  getLabel?: (item: T, index: number) => string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * Accessible reorder list: explicit up/down buttons plus Alt+ArrowUp / Alt+ArrowDown on any row.
 * Deliberately no drag-and-drop and no drag handle — reordering is always a discrete, undoable action.
 */
export function ReorderableList<T>({
  items,
  onReorder,
  renderItem,
  getKey,
  getLabel,
  disabled,
  className,
  'aria-label': ariaLabel = 'Reorderable list',
}: ReorderableListProps<T>) {
  const [announcement, setAnnouncement] = useState('');
  const listRef = useRef<HTMLOListElement>(null);
  const pendingFocus = useRef<number | null>(null);

  const labelFor = (item: T, index: number) => getLabel?.(item, index) ?? `item ${index + 1}`;

  useEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    const rows = listRef.current?.querySelectorAll<HTMLElement>('.nori-reorder__row');
    rows?.[target]?.focus();
  }, [items]);

  const move = (from: number, to: number) => {
    if (disabled || to < 0 || to >= items.length || to === from) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setAnnouncement(`Moved ${labelFor(items[from], from)} to position ${to + 1} of ${items.length}`);
    pendingFocus.current = to;
    onReorder(next, { from, to });
  };

  const onRowKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    if (!event.altKey) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      move(index, index - 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      move(index, index + 1);
    }
  };

  return (
    <div className={cn('nori-reorder', className)} data-disabled={disabled ? 'true' : undefined}>
      <ol ref={listRef} className="nori-reorder__list" aria-label={ariaLabel}>
        {items.map((item, index) => {
          const label = labelFor(item, index);
          const isFirst = index === 0;
          const isLast = index === items.length - 1;
          const key = getKey ? getKey(item, index) : index;
          return (
            <li
              key={key}
              tabIndex={-1}
              className="nori-reorder__row"
              onKeyDown={(event) => onRowKeyDown(event, index)}
            >
              <div className="nori-reorder__content">
                {renderItem(item, index, {
                  index,
                  total: items.length,
                  isFirst,
                  isLast,
                  moveUp: () => move(index, index - 1),
                  moveDown: () => move(index, index + 1),
                })}
              </div>
              <div className="nori-reorder__actions">
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={`Move ${label} up`}
                  disabled={disabled || isFirst}
                  onClick={() => move(index, index - 1)}
                >
                  <ChevronUpIcon size={13} />
                </IconButton>
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={`Move ${label} down`}
                  disabled={disabled || isLast}
                  onClick={() => move(index, index + 1)}
                >
                  <ChevronDownIcon size={13} />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ol>
      <span className="nori-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
