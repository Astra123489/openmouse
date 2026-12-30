import type { HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface ProgressBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Percentage 0–100. Omit (or set `indeterminate`) for a continuous loading bar. */
  value?: number;
  indeterminate?: boolean;
  label?: React.ReactNode;
  showValue?: boolean;
  formatValue?: (value: number) => string;
  tone?: 'accent' | 'danger' | 'gold' | 'info';
  size?: 'sm' | 'md' | 'lg';
}

export function ProgressBar({
  value = 0,
  indeterminate = false,
  label,
  showValue = false,
  formatValue,
  tone = 'accent',
  size = 'md',
  className,
  ...rest
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, value));
  const rounded = Math.round(pct);

  return (
    <div className={cn('nori-progress-wrap', className)} {...rest}>
      {label || showValue ? (
        <div className="nori-progress-head">
          {label ? <span className="nori-progress-label">{label}</span> : <span />}
          {showValue && !indeterminate ? (
            <span className="nori-progress-value">
              {formatValue ? formatValue(pct) : `${rounded}%`}
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={typeof label === 'string' ? label : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : rounded}
        data-indeterminate={indeterminate ? 'true' : undefined}
        className={cn('nori-progress', `nori-progress--${tone}`, size !== 'md' && `nori-progress--${size}`)}
      >
        <div
          className="nori-progress__bar"
          style={indeterminate ? undefined : { width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
