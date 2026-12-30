import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { StatusBar } from './StatusBar';
import { StatusDot, type StatusTone } from './StatusDot';

export type DetectorState = 'scanning' | 'connected' | 'no-device' | 'unsupported' | 'error';

export interface DetectorStatusProps {
  state: DetectorState;
  /** Overrides the built-in status sentence. */
  message?: ReactNode;
  deviceCount?: number;
  /** Timestamp of the last completed scan (Date, epoch ms or a preformatted string). */
  lastScanAt?: Date | number | string | null;
  onRetry?: () => void;
  onEnableAccess?: () => void;
  className?: string;
}

const STATE_DEFAULT_MESSAGE: Record<DetectorState, (count: number) => string> = {
  scanning: () => 'Scanning for devices…',
  connected: (count) => `${count} ${count === 1 ? 'device' : 'devices'} connected`,
  'no-device': () => 'No supported device detected',
  unsupported: () => 'Device found, but it is not supported yet',
  error: () => 'Device scan failed',
};

const STATE_DOT: Record<Exclude<DetectorState, 'scanning'>, StatusTone> = {
  connected: 'accent',
  'no-device': 'muted',
  unsupported: 'warning',
  error: 'danger',
};

function formatScanTime(value: DetectorStatusProps['lastScanAt']): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toTimeString().slice(0, 8);
}

/**
 * Live hotplug / scan status strip. Purely passive: never moves focus, never opens a modal,
 * and announces state changes politely so a device unplug does not interrupt the user.
 */
export function DetectorStatus({
  state,
  message,
  deviceCount,
  lastScanAt,
  onRetry,
  onEnableAccess,
  className,
}: DetectorStatusProps) {
  const count = deviceCount ?? (state === 'connected' ? 1 : 0);
  const text = message ?? STATE_DEFAULT_MESSAGE[state](count);
  const scanTime = formatScanTime(lastScanAt);

  const retryLabel = state === 'connected' || state === 'no-device' ? 'Rescan' : 'Retry';

  const left = (
    <span className="nori-detector__state">
      {state === 'scanning' ? (
        <Spinner size={12} label="Scanning for devices" />
      ) : (
        <StatusDot tone={STATE_DOT[state]} pulse={state === 'connected'} size={8} />
      )}
      <span className="nori-detector__message">{text}</span>
      {state === 'connected' && deviceCount !== undefined ? (
        <span className="nori-detector__count">{deviceCount}</span>
      ) : null}
    </span>
  );

  const right = (
    <span className="nori-detector__meta">
      {scanTime ? <span className="nori-detector__scan">Last scan {scanTime}</span> : null}
      {state === 'unsupported' && onEnableAccess ? (
        <Button size="sm" variant="primary" onClick={onEnableAccess}>
          Enable access
        </Button>
      ) : null}
      {state !== 'scanning' && onRetry ? (
        <Button size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </span>
  );

  return (
    <div
      className={cn('nori-detector', `nori-detector--${state}`, className)}
      role="status"
      aria-live="polite"
      data-state={state}
    >
      <StatusBar left={left} right={right} />
    </div>
  );
}
