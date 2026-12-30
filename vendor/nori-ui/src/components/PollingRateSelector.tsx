import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { CapabilityBadge, type CapabilityState } from './CapabilityBadge';
import { SegmentedControl } from './SegmentedControl';

/** Standard USB polling rates, in Hz. */
export const POLLING_RATES = [125, 250, 500, 1000, 2000, 4000, 8000] as const;

export interface PollingRateSelectorProps {
  /** Rates the connected device actually supports. Anything outside this list is shown disabled. */
  supportedHz: number[];
  value?: number | null;
  onChange: (hz: number) => void;
  /** Overrides the automatically derived CapabilityBadge state, reason and source. */
  capability?: { state?: CapabilityState; reason?: ReactNode; source?: ReactNode };
  label?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * 125–8000 Hz polling-rate selector gated by device capability: unsupported rates stay visible but
 * disabled, and a CapabilityBadge explains the support state.
 */
export function PollingRateSelector({
  supportedHz,
  value,
  onChange,
  capability,
  label = 'Polling rate',
  disabled,
  className,
}: PollingRateSelectorProps) {
  const rates = Array.from(new Set<number>([...POLLING_RATES, ...supportedHz])).sort((a, b) => a - b);
  const hasValue = typeof value === 'number' && Number.isFinite(value);
  const supported = new Set(supportedHz);
  const valueSupported = hasValue && supported.has(value as number);

  const state: CapabilityState =
    capability?.state ??
    (supportedHz.length === 0 || (hasValue && !valueSupported) ? 'unsupported' : 'verified');

  const reason =
    capability?.reason ??
    (state === 'unsupported'
      ? supportedHz.length === 0
        ? 'This device reports a fixed polling rate.'
        : `${value} Hz is not supported by this device.`
      : undefined);

  return (
    <div className={cn('nori-polling', className)} data-disabled={disabled ? 'true' : undefined}>
      <div className="nori-polling__head">
        <span className="nori-field__label">{label}</span>
        <CapabilityBadge state={state} reason={reason} source={capability?.source} />
      </div>
      <fieldset className="nori-polling__fieldset" disabled={disabled}>
        <SegmentedControl
          aria-label={label}
          size="sm"
          value={hasValue ? String(value) : ''}
          onChange={(next) => {
            const hz = Number(next);
            if (Number.isFinite(hz)) onChange(hz);
          }}
          options={rates.map((hz) => ({
            value: String(hz),
            label: `${hz} Hz`,
            disabled: !supported.has(hz),
          }))}
        />
      </fieldset>
      {supportedHz.length === 0 ? (
        <div className="nori-polling__hint">Polling rate is fixed by the device and cannot be changed.</div>
      ) : null}
    </div>
  );
}
