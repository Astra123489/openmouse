import { cn } from '../utils/cn';
import { ColorPicker } from './ColorPicker';
import { SegmentedControl } from './SegmentedControl';
import { Slider } from './Slider';
import { Switch } from './Switch';

export type LightingEffect = 'static' | 'breathing' | 'rainbow' | 'wave' | 'reactive' | 'off';
export type LightingDirection = 'left' | 'right' | 'up' | 'down';

export interface LightingZone {
  id: string;
  label: string;
  color: string;
  /** When provided, a per-zone enable switch is rendered. */
  enabled?: boolean;
}

export interface LightingCapabilities {
  effects?: LightingEffect[];
  supportsBrightness?: boolean;
  supportsSpeed?: boolean;
  supportsDirection?: boolean;
  supportsPerZone?: boolean;
}

export interface LightingConfig {
  effect: LightingEffect;
  color: string;
  /** 0–100 */
  brightness: number;
  /** 0–100 */
  speed: number;
  direction: LightingDirection;
  zones: LightingZone[];
}

export interface LightingEffectEditorProps {
  effect: LightingEffect;
  color?: string;
  brightness?: number;
  speed?: number;
  direction?: LightingDirection;
  zones?: LightingZone[];
  capabilities?: LightingCapabilities;
  onChange: (config: LightingConfig) => void;
  disabled?: boolean;
  className?: string;
}

export const LIGHTING_EFFECT_LABELS: Record<LightingEffect, string> = {
  static: 'Static',
  breathing: 'Breathing',
  rainbow: 'Rainbow',
  wave: 'Wave',
  reactive: 'Reactive',
  off: 'Off',
};

export const LIGHTING_DIRECTION_LABELS: Record<LightingDirection, string> = {
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
};

const DEFAULT_EFFECTS: LightingEffect[] = ['static', 'breathing', 'rainbow', 'wave', 'reactive', 'off'];
const DEFAULT_DIRECTIONS: LightingDirection[] = ['left', 'right', 'up', 'down'];

/**
 * RGB lighting editor: effect, colour, brightness, speed, direction and per-zone colours.
 * Controls unsupported by the device capability descriptor are hidden or disabled, never faked.
 */
export function LightingEffectEditor({
  effect,
  color = '#6da34d',
  brightness = 80,
  speed = 50,
  direction = 'left',
  zones = [],
  capabilities,
  onChange,
  disabled,
  className,
}: LightingEffectEditorProps) {
  const availableEffects = capabilities?.effects ?? DEFAULT_EFFECTS;
  const effects = availableEffects.includes(effect) ? availableEffects : [effect, ...availableEffects];
  const directions = DEFAULT_DIRECTIONS;

  const showBrightness = capabilities?.supportsBrightness !== false;
  const showSpeed = capabilities?.supportsSpeed !== false && effect !== 'static' && effect !== 'off';
  const showDirection = capabilities?.supportsDirection === true && effect === 'wave';
  const showZones = zones.length > 0 && capabilities?.supportsPerZone !== false;

  const emit = (patch: Partial<LightingConfig>) => {
    onChange({ effect, color, brightness, speed, direction, zones, ...patch });
  };

  return (
    <div className={cn('nori-lighting', className)} data-effect={effect}>
      <fieldset className="nori-lighting__fieldset" disabled={disabled}>
        <div className="nori-lighting__row">
          <span className="nori-field__label">Effect</span>
          <SegmentedControl
            aria-label="Lighting effect"
            size="sm"
            value={effect}
            onChange={(next) => emit({ effect: next })}
            options={effects.map((value) => ({ value, label: LIGHTING_EFFECT_LABELS[value] ?? value }))}
          />
        </div>

        <div className="nori-lighting__grid">
          <ColorPicker
            label="Colour"
            value={color}
            disabled={disabled || effect === 'off'}
            onChange={(hex) => emit({ color: hex })}
          />
          {showBrightness ? (
            <Slider
              label="Brightness"
              min={0}
              max={100}
              step={1}
              value={brightness}
              showValue
              formatValue={(v) => `${v}%`}
              onChange={(e) => emit({ brightness: Number(e.target.value) })}
            />
          ) : null}
          {showSpeed ? (
            <Slider
              label="Speed"
              min={0}
              max={100}
              step={1}
              value={speed}
              showValue
              formatValue={(v) => `${v}%`}
              onChange={(e) => emit({ speed: Number(e.target.value) })}
            />
          ) : null}
        </div>

        {showDirection ? (
          <div className="nori-lighting__row">
            <span className="nori-field__label">Direction</span>
            <SegmentedControl
              aria-label="Lighting direction"
              size="sm"
              value={direction}
              onChange={(next) => emit({ direction: next })}
              options={directions.map((value) => ({ value, label: LIGHTING_DIRECTION_LABELS[value] }))}
            />
          </div>
        ) : null}

        {showZones ? (
          <div className="nori-lighting__zones">
            <span className="nori-field__label">Zones</span>
            {zones.map((zone) => (
              <div className="nori-lighting__zone" key={zone.id}>
                <ColorPicker
                  label={zone.label}
                  value={zone.color}
                  disabled={disabled || effect === 'off'}
                  onChange={(hex) =>
                    emit({ zones: zones.map((z) => (z.id === zone.id ? { ...z, color: hex } : z)) })
                  }
                />
                {zone.enabled !== undefined ? (
                  <Switch
                    checked={zone.enabled}
                    aria-label={`${zone.label} enabled`}
                    onChange={(checked) =>
                      emit({ zones: zones.map((z) => (z.id === zone.id ? { ...z, enabled: checked } : z)) })
                    }
                  />
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </fieldset>
    </div>
  );
}
