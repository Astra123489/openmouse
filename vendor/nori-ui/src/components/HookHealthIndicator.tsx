import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Alert } from './Alert';
import { Badge } from './Badge';
import { Button } from './Button';
import { Stat } from './Stat';
import { StatusDot, type StatusTone } from './StatusDot';
import { Tooltip } from './Tooltip';

export interface HookHealth {
  hookInstalled: boolean;
  watchdogRestarts?: number | null;
  /** Callback latency p99 in microseconds. */
  callbackP99Us?: number | null;
  droppedEvents?: number | null;
  uptimeSec?: number | null;
  /** Resident set size of the driver process in kilobytes. */
  driverRssKb?: number | null;
  lastHookLostAt?: string | number | Date | null;
}

export interface HookHealthIndicatorProps {
  health: HookHealth;
  onDiagnose?: () => void;
  className?: string;
}

/** Placeholder used whenever the driver did not report a number — never a fabricated value. */
export const NORI_UNAVAILABLE = '–';

function isNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function formatUptime(seconds?: number | null): string {
  if (!isNum(seconds) || seconds < 0) return NORI_UNAVAILABLE;
  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

export function formatRss(kilobytes?: number | null): string {
  if (!isNum(kilobytes) || kilobytes < 0) return NORI_UNAVAILABLE;
  if (kilobytes < 1024) return `${Math.round(kilobytes)} KB`;
  return `${(kilobytes / 1024).toFixed(1)} MB`;
}

function formatLostAt(value: HookHealth['lastHookLostAt']): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toTimeString().slice(0, 8);
}

interface MetricRow {
  key: string;
  label: string;
  value: string;
  available: boolean;
}

/**
 * Driver stability monitor: hook state, callback p99, dropped events, watchdog restarts, uptime and
 * driver RAM. Missing telemetry is always shown as an en dash — never as a plausible-looking number.
 */
export function HookHealthIndicator({ health, onDiagnose, className }: HookHealthIndicatorProps) {
  const installed = health.hookInstalled === true;
  const dropped = isNum(health.droppedEvents) ? health.droppedEvents : null;
  const restarts = isNum(health.watchdogRestarts) ? health.watchdogRestarts : null;
  const degraded = installed && ((dropped !== null && dropped > 0) || (restarts !== null && restarts > 0));

  const tone: StatusTone = !installed ? 'danger' : degraded ? 'warning' : 'accent';
  const stateLabel = !installed ? 'Hook lost' : degraded ? 'Degraded' : 'Healthy';
  const badgeTone = !installed ? 'danger' : degraded ? 'warning' : 'accent';
  const lostAt = formatLostAt(health.lastHookLostAt);

  const metrics: MetricRow[] = [
    {
      key: 'callbackP99Us',
      label: 'Callback p99',
      value: isNum(health.callbackP99Us)
        ? `${Math.round(health.callbackP99Us).toLocaleString('en-US')} µs`
        : NORI_UNAVAILABLE,
      available: isNum(health.callbackP99Us),
    },
    {
      key: 'droppedEvents',
      label: 'Dropped events',
      value: dropped !== null ? dropped.toLocaleString('en-US') : NORI_UNAVAILABLE,
      available: dropped !== null,
    },
    {
      key: 'watchdogRestarts',
      label: 'Watchdog restarts',
      value: restarts !== null ? restarts.toLocaleString('en-US') : NORI_UNAVAILABLE,
      available: restarts !== null,
    },
    {
      key: 'uptimeSec',
      label: 'Uptime',
      value: isNum(health.uptimeSec) ? formatUptime(health.uptimeSec) : NORI_UNAVAILABLE,
      available: isNum(health.uptimeSec),
    },
    {
      key: 'driverRssKb',
      label: 'Driver RAM',
      value: isNum(health.driverRssKb) ? formatRss(health.driverRssKb) : NORI_UNAVAILABLE,
      available: isNum(health.driverRssKb),
    },
  ];

  let notice: ReactNode = null;
  if (!installed) {
    notice = (
      <Alert tone="danger" title="Input hook is not installed">
        Keystrokes and clicks are not being intercepted right now.
        {lostAt ? ` Hook was lost at ${lostAt}.` : ''} Run diagnostics before relying on mapped buttons.
      </Alert>
    );
  } else if (lostAt) {
    notice = (
      <Alert tone="warning" title="Hook was lost and recovered">
        Last lost at {lostAt}. The watchdog restarted the hook automatically.
      </Alert>
    );
  } else if (degraded) {
    const parts: string[] = [];
    if (dropped !== null && dropped > 0) parts.push(`${dropped} dropped ${dropped === 1 ? 'event' : 'events'}`);
    if (restarts !== null && restarts > 0) {
      parts.push(`${restarts} watchdog ${restarts === 1 ? 'restart' : 'restarts'}`);
    }
    notice = (
      <Alert tone="warning" title="Hook is running in a degraded state">
        {parts.join(' · ')}. Run diagnostics if input ever feels delayed.
      </Alert>
    );
  }

  return (
    <div
      className={cn('nori-hook', className)}
      data-state={!installed ? 'lost' : degraded ? 'degraded' : 'healthy'}
    >
      <div className="nori-hook__head">
        <span className="nori-hook__status">
          <StatusDot tone={tone} pulse={installed && !degraded} size={9} />
          <span className="nori-hook__status-text">{installed ? 'Hook installed' : 'Hook not installed'}</span>
          <Badge tone={badgeTone}>{stateLabel}</Badge>
        </span>
        {onDiagnose ? (
          <Button size="sm" onClick={onDiagnose}>
            Diagnose
          </Button>
        ) : null}
      </div>

      {notice}

      <div className="nori-hook__stats">
        {metrics.map((metric) => (
          <Stat
            key={metric.key}
            className="nori-hook__stat"
            data-metric={metric.key}
            data-available={metric.available ? 'true' : 'false'}
            label={
              metric.available ? (
                metric.label
              ) : (
                <Tooltip content="Not reported by the driver">
                  <span>{metric.label}</span>
                </Tooltip>
              )
            }
            value={metric.value}
          />
        ))}
      </div>
    </div>
  );
}
