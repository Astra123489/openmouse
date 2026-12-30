import { useState } from 'react';
import { cn } from '../utils/cn';
import { Button } from './Button';
import { ColorPicker } from './ColorPicker';
import { IconButton } from './IconButton';
import { NumberInput } from './NumberInput';
import { Switch } from './Switch';
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon } from './icons';

export interface DpiStage {
  /** Stable stage id, 1-based in the UI ("S1", "S2", …). */
  index: number;
  dpi: number;
  color?: string;
  enabled: boolean;
}

export interface DpiStageCapabilities {
  /** Maximum number of stages the device firmware accepts. Default 5. */
  maxStages?: number;
  /** Set false when the device has no per-stage LED colour. */
  colors?: boolean;
  minDpi?: number;
  maxDpi?: number;
}

export interface DpiStageEditorProps {
  stages: DpiStage[];
  activeIndex?: number;
  min?: number;
  max?: number;
  step?: number;
  capabilities?: DpiStageCapabilities;
  onChange?: (stages: DpiStage[]) => void;
  onActivate?: (index: number) => void;
  disabled?: boolean;
  className?: string;
}

export const DPI_STAGE_COLORS = ['#6da34d', '#8fd0cf', '#d8a14a', '#d98fd0', '#c93b44', '#7fb4d6', '#e08a3c'];

function freeDpi(desired: number, used: number[], lo: number, hi: number, step: number): number | null {
  const base = Math.min(hi, Math.max(lo, Number(desired.toFixed(2))));
  const isFree = (value: number) => !used.some((u) => Math.abs(u - value) < 1e-6);
  if (isFree(base)) return base;
  const maxIter = Math.ceil((hi - lo) / step) + 1;
  for (let i = 1; i <= maxIter; i++) {
    const up = Number((base + i * step).toFixed(2));
    if (up <= hi && isFree(up)) return up;
    const down = Number((base - i * step).toFixed(2));
    if (down >= lo && isFree(down)) return down;
  }
  return null;
}

/**
 * Multi-stage DPI list (1–5 stages) with active-stage selection and per-stage colour.
 * Reordering is button-only — there is no drag-and-drop — and edits are snapped to a free DPI value so
 * two stages can never share the same sensitivity.
 */
export function DpiStageEditor({
  stages,
  activeIndex,
  min = 100,
  max = 26000,
  step = 50,
  capabilities,
  onChange,
  onActivate,
  disabled,
  className,
}: DpiStageEditorProps) {
  const [notice, setNotice] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);

  const lo = Math.max(min, capabilities?.minDpi ?? min);
  const hi = Math.min(max, capabilities?.maxDpi ?? max);
  const colorsEnabled = capabilities?.colors !== false;
  const maxStages = capabilities?.maxStages ?? 5;

  const updateStage = (index: number, patch: Partial<DpiStage>) => {
    onChange?.(stages.map((stage) => (stage.index === index ? { ...stage, ...patch } : stage)));
  };

  const changeDpi = (stage: DpiStage, value: number) => {
    const used = stages.filter((s) => s.index !== stage.index).map((s) => s.dpi);
    const next = freeDpi(value, used, lo, hi, step);
    if (next === null) {
      setNotice({ tone: 'danger', text: `No free DPI value left for stage ${stage.index}.` });
      return;
    }
    if (Math.abs(next - value) > 1e-6) {
      setNotice({
        tone: 'info',
        text: `Stage ${stage.index} moved to ${next} DPI to avoid a duplicate of ${value} DPI.`,
      });
    } else {
      setNotice(null);
    }
    updateStage(stage.index, { dpi: next });
  };

  const moveStage = (position: number, direction: -1 | 1) => {
    const target = position + direction;
    if (target < 0 || target >= stages.length) return;
    const next = [...stages];
    [next[position], next[target]] = [next[target], next[position]];
    setNotice(null);
    onChange?.(next);
  };

  const removeStage = (index: number) => {
    if (stages.length <= 1) return;
    setNotice(null);
    onChange?.(stages.filter((stage) => stage.index !== index));
  };

  const addStage = () => {
    if (stages.length >= maxStages) return;
    const newIndex = stages.reduce((maxIndex, stage) => Math.max(maxIndex, stage.index), 0) + 1;
    const used = stages.map((stage) => stage.dpi);
    const last = stages[stages.length - 1];
    const seed = last ? last.dpi + step : lo;
    const dpi = freeDpi(seed, used, lo, hi, step) ?? freeDpi(lo, used, lo, hi, step);
    if (dpi === null) {
      setNotice({ tone: 'danger', text: 'No free DPI value is available for a new stage.' });
      return;
    }
    setNotice(null);
    onChange?.([
      ...stages,
      {
        index: newIndex,
        dpi,
        color: DPI_STAGE_COLORS[stages.length % DPI_STAGE_COLORS.length],
        enabled: true,
      },
    ]);
  };

  return (
    <div className={cn('nori-dpi', className)} data-disabled={disabled ? 'true' : undefined}>
      <ol className="nori-dpi__list" aria-label="DPI stages">
        {stages.map((stage, position) => {
          const active = activeIndex === stage.index;
          const color = stage.color ?? DPI_STAGE_COLORS[position % DPI_STAGE_COLORS.length];
          return (
            <li
              key={stage.index}
              className={cn(
                'nori-dpi__row',
                active && 'nori-dpi__row--active',
                !stage.enabled && 'nori-dpi__row--off',
              )}
              data-active={active ? 'true' : undefined}
            >
              <button
                type="button"
                className="nori-dpi__activate"
                aria-pressed={active}
                aria-label={`Activate stage ${stage.index}`}
                disabled={disabled || !stage.enabled}
                onClick={() => onActivate?.(stage.index)}
              >
                <span className="nori-dpi__swatch" style={{ background: color }} aria-hidden="true" />
                <span className="nori-dpi__index">S{stage.index}</span>
              </button>

              <div className="nori-dpi__value">
                <NumberInput
                  label={<span className="nori-sr-only">Stage {stage.index} DPI</span>}
                  value={stage.dpi}
                  min={lo}
                  max={hi}
                  step={step}
                  suffix="DPI"
                  disabled={disabled}
                  onChange={(value) => changeDpi(stage, value)}
                />
              </div>

              {colorsEnabled ? (
                <div className="nori-dpi__color">
                  <ColorPicker
                    label={<span className="nori-sr-only">Stage {stage.index} colour</span>}
                    value={color}
                    disabled={disabled}
                    onChange={(hex) => updateStage(stage.index, { color: hex })}
                  />
                </div>
              ) : null}

              <Switch
                checked={stage.enabled}
                disabled={disabled}
                aria-label={`Stage ${stage.index} enabled`}
                onChange={(checked) => updateStage(stage.index, { enabled: checked })}
              />

              <div className="nori-dpi__reorder">
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={`Move stage ${stage.index} up`}
                  disabled={disabled || position === 0}
                  onClick={() => moveStage(position, -1)}
                >
                  <ChevronUpIcon size={13} />
                </IconButton>
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={`Move stage ${stage.index} down`}
                  disabled={disabled || position === stages.length - 1}
                  onClick={() => moveStage(position, 1)}
                >
                  <ChevronDownIcon size={13} />
                </IconButton>
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove stage ${stage.index}`}
                  disabled={disabled || stages.length <= 1}
                  onClick={() => removeStage(stage.index)}
                >
                  <TrashIcon size={13} />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="nori-dpi__footer">
        <Button
          size="sm"
          leftIcon={<PlusIcon size={12} />}
          disabled={disabled || stages.length >= maxStages}
          onClick={addStage}
        >
          Add stage
        </Button>
        <span className="nori-dpi__limit">
          {stages.length} / {maxStages} stages
          {colorsEnabled ? '' : ' · per-stage colour not supported'}
        </span>
      </div>

      {notice ? (
        <div
          className={cn('nori-dpi__notice', notice.tone === 'danger' && 'nori-dpi__notice--danger')}
          role="status"
        >
          {notice.text}
        </div>
      ) : null}
    </div>
  );
}
