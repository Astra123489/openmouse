import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from '../utils/cn';
import { Field, type InputProps } from './Input';
import { ChevronDownIcon } from './icons';

export interface ComboboxProps extends Omit<InputProps, 'onChange' | 'value' | 'defaultValue' | 'onSelect'> {
  options: Array<string | { value: string; label?: string }>;
  value: string;
  /** Fires on both free typing and selecting an option. */
  onChange: (value: string) => void;
  onSelect?: (value: string) => void;
}

/** Editable text input with autocomplete suggestions (for fonts, paths, tags or free-form names). */
export function Combobox({
  options,
  value,
  onChange,
  onSelect,
  label,
  hint,
  error,
  placeholder,
  disabled,
  className,
  id,
}: ComboboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const normalized = useMemo(
    () => options.map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: o.value, label: o.label ?? o.value })),
    [options],
  );

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return normalized.slice(0, 50);
    return normalized.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)).slice(0, 50);
  }, [normalized, value]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  const pick = (opt: { value: string }) => {
    onChange(opt.value);
    onSelect?.(opt.value);
    setOpen(false);
  };

  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} className={className}>
      <div ref={wrapRef} className="nori-combobox">
        <div className="nori-input-wrap">
          <input
            id={inputId}
            role="combobox"
            aria-expanded={open && filtered.length > 0}
            aria-autocomplete="list"
            aria-invalid={error ? true : undefined}
            disabled={disabled}
            value={value}
            placeholder={placeholder}
            className="nori-input nori-input--has-right nori-combobox__input"
            onChange={(e) => {
              onChange(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onFocus={() => {
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (!open) setOpen(true);
                else setActive((a) => Math.min(filtered.length - 1, a + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === 'Enter' && open && filtered[active]) {
                e.preventDefault();
                pick(filtered[active]);
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle suggestions"
            className="nori-combobox__toggle"
            onMouseDown={(e) => {
              e.preventDefault();
              setOpen((o) => !o);
            }}
          >
            <ChevronDownIcon size={13} />
          </button>
        </div>
        {open && filtered.length > 0 ? (
          <div className="nori-selectmenu-menu nori-combobox__menu" role="listbox">
            {filtered.map((opt, index) => (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={opt.value === value}
                className={cn('nori-selectmenu-option', index === active && 'nori-selectmenu-option--active')}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(opt)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </Field>
  );
}
