import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Sparkline, type SparklineTone } from './Sparkline';

export interface LiveMeterThresholds {
  /** Value at or above which the meter turns gold. */
  warning?: number;
  /** Value at or above which the meter turns red. */
  danger?: number;
}

export interface LiveMeterProps {
  label?: ReactNode;
  /** Current reading. Null / undefined / NaN renders an en dash and an empty bar. */
  value?: number | null;
  unit: string;
  min?: number;
  max?: number;
  /** Higher-is-worse thresholds used for the colour state. */
  thresholds?: LiveMeterThresholds;
  /** Recent readings, oldest first — drawn as a compact sparkline. */
  history?: number[];
  precision?: number;
  caption?: ReactNode;
  className?: string;
  'aria-label'?: string;
}

function pctOf(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

/**
 * Compact live metric (polling Hz, callback latency, driver RAM) with threshold colouring, a
 * proportional bar and an optional history sparkline.
 */
export function LiveMeter({
  label,
  value,
  unit,
  min = 0,
  max = 100,
  thresholds,
  history,
  precision = 0,
  caption,
  className,
  'aria-label': ariaLabel,
}: LiveMeterProps) {
  const hasValue = typeof value === 'number' && Number.isFinite(value);
  const numeric = hasValue ? (value as number) : null;

  const tone: SparklineTone =
    numeric === null
      ? 'muted'
      : thresholds?.danger !== undefined && numeric >= thresholds.danger
        ? 'danger'
        : thresholds?.warning !== undefined && numeric >= thresholds.warning
          ? 'warning'
          : 'accent';

  const display = numeric === null ? '–' : numeric.toFixed(Math.max(0, precision));
  const pct = numeric === null ? 0 : pctOf(numeric, min, max);
  const spark = (history ?? []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const labelText = typeof label === 'string' ? label : (ariaLabel ?? unit);

  return (
    <div
      className={cn('nori-livemeter', className)}
      data-tone={tone}
      data-available={hasValue ? 'true' : 'false'}
    >
      <div className="nori-livemeter__top">
        <div className="nori-livemeter__readout">
          {label ? <span className="nori-livemeter__label">{label}</span> : null}
          <span className="nori-livemeter__value">
            {display}
            {hasValue ? <span className="nori-livemeter__unit">{unit}</span> : null}
          </span>
        </div>
        {spark.length >= 2 ? (
          <Sparkline
            values={spark}
            min={min}
            max={max}
            width={76}
            height={24}
            tone={tone}
            className="nori-livemeter__spark"
          />
        ) : null}
      </div>

      <div
        className="nori-livemeter__bar"
        role="meter"
        aria-label={ariaLabel ?? labelText}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={numeric ?? undefined}
        aria-valuetext={numeric === null ? 'Unavailable' : `${display} ${unit}`}
      >
        <div className="nori-livemeter__fill" style={{ width: `${pct}%` }} />
        {thresholds?.warning !== undefined ? (
          <span
            className="nori-livemeter__tick nori-livemeter__tick--warning"
            style={{ left: `${pctOf(thresholds.warning, min, max)}%` }}
            aria-hidden="true"
          />
        ) : null}
        {thresholds?.danger !== undefined ? (
          <span
            className="nori-livemeter__tick nori-livemeter__tick--danger"
            style={{ left: `${pctOf(thresholds.danger, min, max)}%` }}
            aria-hidden="true"
          />
        ) : null}
      </div>

      {caption ? <div className="nori-livemeter__caption">{caption}</div> : null}
    </div>
  );
}
