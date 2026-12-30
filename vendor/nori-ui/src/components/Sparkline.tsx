import { cn } from '../utils/cn';

export type SparklineTone = 'accent' | 'warning' | 'danger' | 'info' | 'muted';

export interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  /** Fixed scale bounds. When omitted the series' own min/max are used. */
  min?: number;
  max?: number;
  tone?: SparklineTone;
  strokeWidth?: number;
  /** Adds a soft area fill under the line. */
  fill?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * Internal inline-SVG sparkline shared by BatteryGauge and LiveMeter.
 * Purely decorative unless an aria-label is provided.
 */
export function Sparkline({
  values,
  width = 120,
  height = 28,
  min,
  max,
  tone = 'accent',
  strokeWidth = 1.6,
  fill = true,
  className,
  'aria-label': ariaLabel,
}: SparklineProps) {
  const points = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (points.length < 2) return null;

  const lo = min ?? Math.min(...points);
  const hi = max ?? Math.max(...points);
  const span = hi - lo || 1;
  const pad = strokeWidth;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const coords = points.map((v, i) => {
    const x = pad + (i / (points.length - 1)) * innerW;
    const clamped = Math.min(hi, Math.max(lo, v));
    const y = pad + innerH - ((clamped - lo) / span) * innerH;
    return [Number(x.toFixed(2)), Number(y.toFixed(2))] as const;
  });

  const line = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const area = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`;
  const last = coords[coords.length - 1];

  return (
    <svg
      className={cn('nori-sparkline', `nori-sparkline--${tone}`, className)}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {fill ? <polygon points={area} fill="currentColor" opacity="0.13" /> : null}
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r={strokeWidth + 0.6} fill="currentColor" />
    </svg>
  );
}
