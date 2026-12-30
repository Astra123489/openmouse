import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../utils/cn';
import { Field, type InputProps } from './Input';
import { ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon } from './icons';

export interface NumberInputProps {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Decimal places to round to (defaults to step's decimal precision). */
  precision?: number;
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  error?: InputProps['error'];
  suffix?: string;
  placeholder?: string;
  disabled?: boolean;
  /** `steppers` (default) puts a compact up/down column on the right; `split` puts − and + buttons either side. */
  layout?: 'steppers' | 'split';
  className?: string;
}

function clamp(v: number, min?: number, max?: number): number {
  if (min !== undefined && v < min) return min;
  if (max !== undefined && v > max) return max;
  return v;
}

export function NumberInput({
  value,
  defaultValue = 0,
  onChange,
  min,
  max,
  step = 1,
  precision,
  label,
  hint,
  error,
  suffix,
  placeholder,
  disabled,
  layout = 'steppers',
  className,
}: NumberInputProps) {
  const autoId = useId();
  const inputId = `nori-num-${autoId}`;
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const current = isControlled ? value : internal;

  const digits = precision ?? Math.max(0, (String(step).split('.')[1]?.length ?? 0));
  const [draft, setDraft] = useState(String(current));
  const editing = useRef(false);

  useEffect(() => {
    if (!editing.current) setDraft(String(Number(current.toFixed(digits))));
  }, [current, digits]);

  const commitValue = (next: number) => {
    const rounded = Number(next.toFixed(digits));
    if (!isControlled) setInternal(rounded);
    onChange?.(rounded);
  };

  const commitDraft = () => {
    editing.current = false;
    const parsed = Number(draft);
    if (draft.trim() === '' || Number.isNaN(parsed)) {
      setDraft(String(current));
      return;
    }
    const next = clamp(parsed, min, max);
    commitValue(next);
    setDraft(String(Number(next.toFixed(digits))));
  };

  const stepBy = (dir: number) => {
    const base = draft.trim() !== '' && !Number.isNaN(Number(draft)) ? Number(draft) : current;
    const next = clamp(Number((base + dir * step).toFixed(digits)), min, max);
    commitValue(next);
    setDraft(String(next));
  };

  const inputEl = (
    <input
      id={inputId}
      type="text"
      inputMode="decimal"
      role="spinbutton"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-invalid={error ? true : undefined}
      disabled={disabled}
      placeholder={placeholder}
      value={draft}
      className="nori-number__input"
      onFocus={() => {
        editing.current = true;
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commitDraft}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          stepBy(1);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          stepBy(-1);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          commitDraft();
        }
      }}
    />
  );

  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} className={className}>
      {layout === 'split' ? (
        <div className={cn('nori-number nori-number--split', disabled && 'nori-number--disabled')}>
          <button
            type="button"
            aria-label="Decrease value"
            disabled={disabled || (min !== undefined && current <= min)}
            className="nori-number__split-btn"
            onClick={() => stepBy(-1)}
          >
            <MinusIcon size={12} />
          </button>
          <div className="nori-number__field">
            {inputEl}
            {suffix ? <span className="nori-number__suffix nori-number__suffix--split">{suffix}</span> : null}
          </div>
          <button
            type="button"
            aria-label="Increase value"
            disabled={disabled || (max !== undefined && current >= max)}
            className="nori-number__split-btn"
            onClick={() => stepBy(1)}
          >
            <PlusIcon size={12} />
          </button>
        </div>
      ) : (
        <div className={cn('nori-number', disabled && 'nori-number--disabled')}>
          {inputEl}
          {suffix ? <span className="nori-number__suffix">{suffix}</span> : null}
          <div className="nori-number__steppers">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Increase value"
              disabled={disabled || (max !== undefined && current >= max)}
              className="nori-number__step"
              onClick={() => stepBy(1)}
            >
              <ChevronUpIcon size={12} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Decrease value"
              disabled={disabled || (min !== undefined && current <= min)}
              className="nori-number__step"
              onClick={() => stepBy(-1)}
            >
              <ChevronDownIcon size={12} />
            </button>
          </div>
        </div>
      )}
    </Field>
  );
}
