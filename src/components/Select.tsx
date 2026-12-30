import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

interface Option<T extends string> {
  value: T;
  label: string;
  meta?: string;
  badge?: string;
  disabled?: boolean;
  title?: string;
}

interface SelectProps<T extends string> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function Select<T extends string>({ value, options, onChange, ariaLabel }: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="dark-select" ref={ref}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="dark-select-value">{selected?.label}</span>
        <ChevronDown size={15} />
      </button>
      {open ? (
        <div className="dark-select-menu" role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              aria-disabled={option.disabled}
              disabled={option.disabled}
              title={option.title}
              className={`dark-select-option${option.disabled ? " is-disabled" : ""}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              <span className="dark-select-check">
                {option.value === value ? <Check size={13} /> : null}
              </span>
              <span className="dark-select-option-label">{option.label}</span>
              {(option.badge || option.meta) && (
                <span className="dark-select-option-side">
                  {option.badge ? <span className="dark-select-badge">{option.badge}</span> : null}
                  {option.meta ? <span className="dark-select-meta">{option.meta}</span> : null}
                </span>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
