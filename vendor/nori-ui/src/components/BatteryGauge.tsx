import { cn } from '../utils/cn';
import { Stat } from './Stat';
import { Sparkline, type SparklineTone } from './Sparkline';

export interface BatteryGaugeProps {
  /** Battery percentage 0–100. Null/undefined when the device does not report it. */
  level?: number | null;
  charging?: boolean;
  /** Recent battery percentages, oldest first. Needs at least two samples to draw a sparkline. */
  samples?: number[];
  /** Estimated minutes until empty (or until full while charging). */
  estimateMinutes?: number | null;
  label?: string;
  className?: string;
}

function formatEstimate(minutes?: number | null): string | null {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || minutes < 0) return null;
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/**
 * Battery gauge with charging state, runtime estimate and a history sparkline.
 * Unreported levels render as an en dash — no invented percentages.
 */
export function BatteryGauge({
  level,
  charging = false,
  samples,
  estimateMinutes,
  label = 'Battery',
  className,
}: BatteryGaugeProps) {
  const hasLevel = typeof level === 'number' && Number.isFinite(level);
  const pct = hasLevel ? Math.min(100, Math.max(0, Math.round(level as number))) : null;

  const tone: SparklineTone | 'accent' = !hasLevel
    ? 'muted'
    : charging || pct! > 30
      ? 'accent'
      : pct! <= 15
        ? 'danger'
        : 'warning';

  const estimate = formatEstimate(estimateMinutes);
  let caption: string | undefined;
  if (estimate) caption = charging ? `≈ ${estimate} until full` : `≈ ${estimate} remaining`;
  else if (!hasLevel) caption = 'Not reported by this device';

  const history = (samples ?? []).filter((v) => typeof v === 'number' && Number.isFinite(v));

  return (
    <div
      className={cn('nori-battery', className)}
      data-tone={tone}
      data-charging={charging ? 'true' : undefined}
    >
      <Stat
        className="nori-battery__stat"
        label={label}
        value={pct === null ? '–' : `${pct}%`}
        delta={charging ? 'Charging' : undefined}
        deltaTone={charging ? 'accent' : 'muted'}
        caption={caption}
      />
      <div className="nori-battery__spark">
        {history.length >= 2 ? (
          <Sparkline
            values={history}
            min={0}
            max={100}
            width={148}
            height={34}
            tone={tone}
            aria-label={`${label} history, ${history.length} samples`}
          />
        ) : (
          <span className="nori-battery__no-history">No history yet</span>
        )}
      </div>
    </div>
  );
}
