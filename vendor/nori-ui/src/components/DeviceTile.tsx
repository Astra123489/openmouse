import { cn } from '../utils/cn';
import { Badge } from './Badge';
import { Button } from './Button';
import { CapabilityBadge, type CapabilityState } from './CapabilityBadge';
import { Card } from './Card';
import { DropdownMenu, type DropdownEntry } from './DropdownMenu';
import { IconButton } from './IconButton';
import { MoreIcon } from './icons';
import { Stat } from './Stat';
import { StatusDot, type StatusTone } from './StatusDot';

export type DeviceConnection = 'usb' | '2.4g' | 'bt';

export interface DetectedDevice {
  id: string;
  name: string;
  vendor: string;
  /** USB vendor id, e.g. "046D". Shown in the monospace meta line. */
  vid: string;
  /** USB product id, e.g. "C52B". */
  pid: string;
  connection: DeviceConnection;
  /** Battery percentage 0–100. Leave undefined when the device does not report it. */
  battery?: number | null;
  charging?: boolean;
  activeProfile?: string | null;
  dpi?: number | null;
  pollingHz?: number | null;
  support: CapabilityState;
}

export interface DeviceTileProps {
  device: DetectedDevice;
  selected?: boolean;
  onSelect?: (device: DetectedDevice) => void;
  onOpen?: (device: DetectedDevice) => void;
  onForget?: (device: DetectedDevice) => void;
  onReconnect?: (device: DetectedDevice) => void;
  /** Opens the diagnostics view — linked from the unsupported notice. */
  onDiagnose?: (device: DetectedDevice) => void;
  className?: string;
}

const CONNECTION_LABELS: Record<DeviceConnection, string> = {
  usb: 'USB',
  '2.4g': '2.4 GHz',
  bt: 'Bluetooth',
};

const SUPPORT_DOT: Record<CapabilityState, StatusTone> = {
  verified: 'accent',
  experimental: 'warning',
  'read-only': 'info',
  unsupported: 'muted',
};

const UNSUPPORTED_REASON: Record<Exclude<CapabilityState, 'verified' | 'experimental' | 'read-only'>, string> = {
  unsupported: 'No driver profile matches this device yet, so its buttons and settings stay read-only.',
};

function formatNumber(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  return `${value.toLocaleString('en-US')} ${unit}`;
}

/**
 * Auto-detected device card for the HY 4.1 Flash home screen.
 * Text and badge driven only — no artwork, no drag handle, no user-picked illustrations.
 */
export function DeviceTile({
  device,
  selected = false,
  onSelect,
  onOpen,
  onForget,
  onReconnect,
  onDiagnose,
  className,
}: DeviceTileProps) {
  const unsupported = device.support === 'unsupported';
  const hasBattery = device.battery !== null && device.battery !== undefined && !Number.isNaN(device.battery);
  const menuItems: DropdownEntry[] = [
    {
      label: 'Reconnect',
      disabled: unsupported || !onReconnect,
      onSelect: () => onReconnect?.(device),
    },
    { type: 'separator' },
    {
      label: 'Forget device',
      danger: true,
      disabled: !onForget,
      onSelect: () => onForget?.(device),
    },
  ];

  return (
    <Card
      className={cn('nori-devicetile', selected && 'nori-devicetile--selected', className)}
      data-selected={selected ? 'true' : 'false'}
      data-support={device.support}
      aria-label={`${device.name} device`}
      role="group"
    >
      <div className="nori-devicetile__head">
        <button
          type="button"
          className="nori-devicetile__main"
          aria-pressed={selected}
          aria-label={`Select ${device.name}`}
          onClick={() => onSelect?.(device)}
        >
          <StatusDot tone={SUPPORT_DOT[device.support]} pulse={selected} size={9} />
          <span className="nori-devicetile__name">{device.name}</span>
          <span className="nori-devicetile__vendor">{device.vendor}</span>
        </button>
        <div className="nori-devicetile__head-meta">
          {selected ? <Badge tone="accent">Selected</Badge> : null}
          <Badge tone="neutral">{CONNECTION_LABELS[device.connection]}</Badge>
          <CapabilityBadge
            state={device.support}
            reason={
              device.support === 'unsupported'
                ? 'No driver profile is registered for this model.'
                : device.support === 'experimental'
                  ? 'Some controls are mapped from a similar model and may behave differently.'
                  : device.support === 'read-only'
                    ? 'Settings are reported by the device but cannot be written back.'
                    : undefined
            }
          />
          <DropdownMenu
            align="right"
            aria-label={`Actions for ${device.name}`}
            trigger={
              <IconButton variant="ghost" size="sm" aria-label={`More actions for ${device.name}`}>
                <MoreIcon size={14} />
              </IconButton>
            }
            items={menuItems}
          />
        </div>
      </div>

      <div className="nori-devicetile__meta">
        <span className="nori-devicetile__ids">
          VID {device.vid.toUpperCase()} · PID {device.pid.toUpperCase()}
        </span>
        {hasBattery ? (
          <span className="nori-devicetile__battery" data-charging={device.charging ? 'true' : undefined}>
            {Math.round(device.battery as number)}%{device.charging ? ' · Charging' : ''}
          </span>
        ) : null}
      </div>

      <div className="nori-devicetile__stats">
        <Stat label="Profile" value={device.activeProfile || '–'} />
        <Stat label="DPI" value={formatNumber(device.dpi, 'DPI')} />
        <Stat label="Polling" value={formatNumber(device.pollingHz, 'Hz')} />
      </div>

      {unsupported ? (
        <div className="nori-devicetile__notice" role="note">
          <span>{UNSUPPORTED_REASON.unsupported}</span>
          {onDiagnose ? (
            <Button size="sm" variant="ghost" onClick={() => onDiagnose(device)}>
              Diagnostics
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="nori-devicetile__actions">
        <Button variant="primary" size="sm" disabled={unsupported || !onOpen} onClick={() => onOpen?.(device)}>
          Open device
        </Button>
        <Button size="sm" variant="ghost" disabled={unsupported || !onReconnect} onClick={() => onReconnect?.(device)}>
          Reconnect
        </Button>
      </div>
    </Card>
  );
}
