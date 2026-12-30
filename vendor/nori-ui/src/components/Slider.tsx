import { forwardRef, useId, type CSSProperties, type InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: string;
  showValue?: boolean;
  formatValue?: (value: number) => string;
}

export const Slider = forwardRef<HTMLInputElement, SliderProps>(function Slider(
  { label, showValue = false, formatValue, className, min = 0, max = 100, value, defaultValue, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const numericValue = Number(value ?? defaultValue ?? min);
  const minNum = Number(min);
  const maxNum = Number(max);
  const pct = maxNum > minNum ? Math.min(100, Math.max(0, ((numericValue - minNum) / (maxNum - minNum)) * 100)) : 0;

  return (
    <div className="nori-slider-wrap">
      {label || showValue ? (
        <div className="nori-field__label-row">
          {label ? (
            <label className="nori-field__label" htmlFor={inputId}>
              {label}
            </label>
          ) : (
            <span />
          )}
          {showValue ? (
            <span className="nori-field__label" style={{ color: 'var(--nori-text)' }}>
              {formatValue ? formatValue(numericValue) : numericValue}
            </span>
          ) : null}
        </div>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        type="range"
        min={min}
        max={max}
        value={value}
        defaultValue={defaultValue}
        aria-label={label ? undefined : (rest['aria-label'] ?? 'Slider')}
        className={cn('nori-slider', className)}
        style={{ '--nori-slider-p': `${pct}%` } as CSSProperties}
        {...rest}
      />
    </div>
  );
});
