import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Keycap } from './Badge';
import { SearchIcon } from './icons';

export interface CommandItem {
  id: string;
  label: string;
  group?: string;
  keywords?: string[];
  shortcut?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
  placeholder?: string;
  emptyText?: string;
}

function matches(item: CommandItem, query: string): boolean {
  if (!query.trim()) return true;
  const haystack = `${item.label} ${(item.keywords ?? []).join(' ')}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}

/**
 * Spotlight-style command palette with grouping, fuzzy token filtering, arrow keys and green shortcut badges.
 * Great for macro/action pickers, node palettes and Ctrl+K menus.
 */
export function CommandPalette({
  open,
  onClose,
  items,
  placeholder = 'Type a command or search…',
  emptyText = 'No matching commands',
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const filtered = useMemo(() => items.filter((item) => matches(item, query)), [items, query]);
  const groups = useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      const key = item.group ?? '';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setQuery('');
    setActive(0);
    requestAnimationFrame(() => inputRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prev?.focus();
    };
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  const choose = (item: CommandItem) => {
    if (item.disabled) return;
    onClose();
    item.onSelect?.();
  };

  const move = (delta: number) => {
    const next = [...filtered];
    if (!next.length) return;
    let idx = active;
    for (let step = 0; step < next.length; step++) {
      idx = (idx + delta + next.length) % next.length;
      if (!next[idx]?.disabled) {
        setActive(idx);
        document.getElementById(`nori-cmd-${next[idx].id}`)?.scrollIntoView?.({ block: 'nearest' });
        return;
      }
    }
  };

  return createPortal(
    <div
      className="nori-cmdk-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Command palette" className="nori-cmdk">
        <div className="nori-cmdk__input-row">
          <SearchIcon size={16} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            aria-label="Command search"
            className="nori-cmdk__input"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                move(1);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                move(-1);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const item = filtered[active];
                if (item) choose(item);
              }
            }}
          />
          <Keycap tone="neutral">Esc</Keycap>
        </div>
        <div className="nori-cmdk__list" role="listbox" aria-label="Commands">
          {filtered.length === 0 ? <div className="nori-cmdk__empty">{emptyText}</div> : null}
          {groups.map(([group, list]) => (
            <div key={group || '__all__'}>
              {group ? <div className="nori-cmdk__group">{group}</div> : null}
              {list.map((item) => {
                const globalIndex = filtered.indexOf(item);
                const selected = globalIndex === active;
                return (
                  <button
                    key={item.id}
                    id={`nori-cmd-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    disabled={item.disabled}
                    className={`nori-cmdk__item${selected ? ' nori-cmdk__item--active' : ''}`}
                    onMouseEnter={() => setActive(globalIndex)}
                    onClick={() => choose(item)}
                  >
                    <span className="nori-cmdk__item-main">
                      {item.icon ? <span className="nori-cmdk__icon">{item.icon}</span> : null}
                      {item.label}
                    </span>
                    {item.shortcut ? <Keycap>{item.shortcut}</Keycap> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="nori-cmdk__footer">
          <span>
            <Keycap tone="neutral">↑↓</Keycap> Navigate
          </span>
          <span>
            <Keycap tone="neutral">Enter</Keycap> Select
          </span>
          <span className="nori-cmdk__count">{filtered.length} commands</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
