import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';
import { Field, type InputProps } from './Input';
import { CheckIcon, ChevronDownIcon, SearchIcon } from './icons';
import { useListboxEscape, useMenuPosition } from './useMenuPosition';

export interface SelectMenuOption<T extends string = string> {
  value: T;
  label: ReactNode;
  meta?: string;
  badge?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SelectMenuProps<T extends string = string> {
  options: SelectMenuOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  placeholder?: string;
  /** Adds a search field inside the dropdown for long lists. */
  searchable?: boolean;
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  error?: InputProps['error'];
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * Rich dropdown select (Macro Uni's custom `dark-select` generalised): trigger button with chevron,
 * options with icons, meta text, badges and a checkmark on the selected row, plus optional in-menu search.
 */
export function SelectMenu<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  searchable = false,
  label,
  hint,
  error,
  disabled,
  className,
  'aria-label': ariaLabel,
}: SelectMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const autoId = useId();
  const menuId = `sm-${autoId}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pos = useMenuPosition(open, triggerRef, menuRef, 6);

  useListboxEscape(
    open,
    useCallback(() => {
      setOpen(false);
      triggerRef.current?.focus();
    }, []),
  );

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const text = `${typeof o.label === 'string' ? o.label : ''} ${o.meta ?? ''} ${o.value}`.toLowerCase();
      return text.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const selIdx = filtered.findIndex((o) => o.value === value);
    const firstEnabled = filtered.findIndex((o) => !o.disabled);
    setActiveIndex(selIdx >= 0 ? selIdx : firstEnabled);
    if (searchable) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, open]);

  const choose = (option: SelectMenuOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      let idx = activeIndex;
      for (let i = 0; i < filtered.length; i++) {
        idx = (idx + dir + filtered.length) % filtered.length;
        if (!filtered[idx]?.disabled) {
          setActiveIndex(idx);
          break;
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filtered[activeIndex];
      if (item) choose(item);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <>
      <Field label={label} hint={hint} error={error} className={className} htmlFor={label ? `${menuId}-trigger` : undefined}>
        <div ref={rootRef} className="nori-selectmenu" onKeyDown={onKeyDown}>
          <button
            ref={triggerRef}
            id={`${menuId}-trigger`}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            aria-invalid={error ? true : undefined}
            className={cn('nori-selectmenu-trigger', !selected && 'nori-selectmenu-trigger--placeholder')}
            onClick={() => setOpen((prev) => !prev)}
          >
            <span className="nori-selectmenu-trigger__main">
              {selected?.icon ? <span className="nori-selectmenu__icon">{selected.icon}</span> : null}
              <span className="nori-selectmenu-trigger__label">{selected ? selected.label : placeholder}</span>
              {selected?.meta ? <span className="nori-selectmenu__meta">{selected.meta}</span> : null}
              {selected?.badge ? <span className="nori-selectmenu__badge">{selected.badge}</span> : null}
            </span>
            <ChevronDownIcon size={14} className={cn('nori-selectmenu-chevron', open && 'nori-selectmenu-chevron--open')} />
          </button>
        </div>
      </Field>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              className="nori-selectmenu-menu"
              role="listbox"
              aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
              data-placement={pos.placement}
              style={{
                top: pos.top,
                left: pos.left,
                right: 'auto',
                minWidth: pos.width || undefined,
                visibility: pos.ready ? 'visible' : 'hidden',
              }}
              onMouseDown={(e) => {
                if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
              }}
              onKeyDown={onKeyDown}
            >
              {searchable ? (
                <div className="nori-selectmenu-search">
                  <SearchIcon size={13} />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActiveIndex(0);
                    }}
                    placeholder="Filter options…"
                    aria-label="Filter options"
                  />
                </div>
              ) : null}
              <div ref={listRef} className="nori-selectmenu-list">
                {filtered.length === 0 ? <div className="nori-selectmenu__empty">No matches</div> : null}
                {filtered.map((option, index) => {
                  const isSelected = option.value === value;
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={option.value}
                      data-index={index}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={isSelected}
                      disabled={option.disabled}
                      className={cn(
                        'nori-selectmenu-option',
                        isActive && 'nori-selectmenu-option--active',
                        isSelected && 'nori-selectmenu-option--selected',
                      )}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(option)}
                    >
                      <span className="nori-selectmenu-option__left">
                        {option.icon ? <span className="nori-selectmenu__icon">{option.icon}</span> : null}
                        <span>{option.label}</span>
                      </span>
                      <span className="nori-selectmenu-option__right">
                        {option.meta ? <span className="nori-selectmenu__meta">{option.meta}</span> : null}
                        {option.badge ? <span className="nori-selectmenu__badge">{option.badge}</span> : null}
                        {isSelected ? <CheckIcon size={14} className="nori-selectmenu__check" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
