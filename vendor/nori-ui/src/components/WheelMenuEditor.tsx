import { useState, type CSSProperties } from 'react';
import { cn } from '../utils/cn';
import {
  describeAction,
  summarizeAction,
  type Action,
  type ActionPickerOptions,
  type ActionSummary,
} from './actions';
import { ActionPicker } from './ActionPicker';
import { Badge } from './Badge';
import { Button } from './Button';
import { Panel } from './Card';
import { ColorPicker } from './ColorPicker';
import { IconButton } from './IconButton';
import { Input } from './Input';
import { ReorderableList } from './ReorderableList';
import { CloseIcon, PlusIcon } from './icons';

export interface WheelSegment {
  id: string;
  label: string;
  action: ActionSummary | null;
  color: string;
}

export interface WheelMenuEditorProps {
  segments: WheelSegment[];
  /** Show the circular segment preview. Default true. */
  preview?: boolean;
  onChange: (segments: WheelSegment[]) => void;
  /** Options forwarded to the embedded ActionPicker (macros, scripts, profiles, unsupported categories). */
  picker?: ActionPickerOptions;
  maxSegments?: number;
  disabled?: boolean;
  title?: string;
  className?: string;
}

export const WHEEL_SEGMENT_COLORS = ['#6da34d', '#8fd0cf', '#d8a14a', '#d98fd0', '#c93b44', '#7fb4d6', '#e08a3c', '#e6a1c4'];

function summaryToAction(summary: ActionSummary | null): Action | null {
  if (!summary) return null;
  return { category: summary.category, value: summary.value ?? summary.label, label: summary.label };
}

/**
 * Radial wheel segment editor without drag-and-drop: segments are reordered with buttons or
 * Alt+Arrow keys, and each segment's label, colour and action are edited in place.
 */
export function WheelMenuEditor({
  segments,
  preview = true,
  onChange,
  picker,
  maxSegments = 12,
  disabled,
  title = 'Wheel menu',
  className,
}: WheelMenuEditorProps) {
  const [selectedId, setSelectedId] = useState<string | null>(segments[0]?.id ?? null);
  const selected = segments.find((segment) => segment.id === selectedId) ?? segments[0] ?? null;
  const selectedIndex = selected ? segments.findIndex((segment) => segment.id === selected.id) : -1;

  const updateSegment = (id: string, patch: Partial<WheelSegment>) => {
    onChange(segments.map((segment) => (segment.id === id ? { ...segment, ...patch } : segment)));
  };

  const addSegment = () => {
    if (segments.length >= maxSegments) return;
    const used = new Set(segments.map((segment) => segment.id));
    let n = segments.length + 1;
    while (used.has(`seg-${n}`)) n += 1;
    const next: WheelSegment = {
      id: `seg-${n}`,
      label: `Segment ${n}`,
      action: null,
      color: WHEEL_SEGMENT_COLORS[segments.length % WHEEL_SEGMENT_COLORS.length],
    };
    onChange([...segments, next]);
    setSelectedId(next.id);
  };

  const removeSegment = (id: string) => {
    const next = segments.filter((segment) => segment.id !== id);
    onChange(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
  };

  return (
    <Panel
      className={cn('nori-wheel-editor', className)}
      title={
        <span className="nori-wheel-editor__title">
          {title}
          <Badge tone="neutral">{segments.length} segments</Badge>
        </span>
      }
    >
      <div className="nori-wheel-editor__body">
        {preview ? (
          <div className="nori-wheel-editor__preview-wrap">
            <div
              className="nori-wheel-editor__preview"
              aria-hidden="true"
              style={{ '--nori-wheel-count': Math.max(segments.length, 1) } as CSSProperties}
            >
              <div className="nori-wheel-editor__hub" />
              {segments.map((segment, index) => {
                const angle = (360 / Math.max(segments.length, 1)) * index - 90;
                const isSelected = selected?.id === segment.id;
                return (
                  <span
                    key={segment.id}
                    className={cn('nori-wheel-editor__spoke', isSelected && 'nori-wheel-editor__spoke--selected')}
                    style={
                      {
                        transform: `rotate(${angle}deg) translateY(-74px) rotate(${-angle}deg)`,
                        '--nori-wheel-color': segment.color,
                      } as CSSProperties
                    }
                  >
                    {segment.label}
                  </span>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="nori-wheel-editor__main">
          {segments.length === 0 ? (
            <div className="nori-wheel-editor__empty">No segments yet. Add one to start building the wheel.</div>
          ) : (
            <ReorderableList
              items={segments}
              getKey={(segment) => segment.id}
              getLabel={(segment) => segment.label}
              disabled={disabled}
              aria-label="Wheel segments"
              onReorder={(next) => onChange(next)}
              renderItem={(segment, index) => {
                const isSelected = selected?.id === segment.id;
                return (
                  <div className={cn('nori-wheel-editor__row', isSelected && 'nori-wheel-editor__row--selected')}>
                    <button
                      type="button"
                      className="nori-wheel-editor__row-main"
                      aria-pressed={isSelected}
                      aria-label={`Edit segment ${index + 1}: ${segment.label}`}
                      onClick={() => setSelectedId(segment.id)}
                    >
                      <span
                        className="nori-wheel-editor__swatch"
                        style={{ background: segment.color }}
                        aria-hidden="true"
                      />
                      <span className="nori-wheel-editor__row-text">
                        <span className="nori-wheel-editor__row-label">{segment.label}</span>
                        <span
                          className={cn(
                            'nori-wheel-editor__row-action',
                            !segment.action && 'nori-wheel-editor__row-action--empty',
                          )}
                        >
                          {describeAction(segment.action)}
                        </span>
                      </span>
                    </button>
                    {!disabled ? (
                      <IconButton
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove segment ${segment.label}`}
                        onClick={() => removeSegment(segment.id)}
                      >
                        <CloseIcon size={12} />
                      </IconButton>
                    ) : null}
                  </div>
                );
              }}
            />
          )}

          <div className="nori-wheel-editor__footer">
            <Button
              size="sm"
              leftIcon={<PlusIcon size={12} />}
              disabled={disabled || segments.length >= maxSegments}
              onClick={addSegment}
            >
              Add segment
            </Button>
            <span className="nori-wheel-editor__limit">
              {segments.length} / {maxSegments}
            </span>
          </div>

          {selected && !disabled ? (
            <div className="nori-wheel-editor__editor" role="group" aria-label={`Edit segment ${selectedIndex + 1}`}>
              <div className="nori-wheel-editor__editor-grid">
                <Input
                  label="Label"
                  value={selected.label}
                  onChange={(e) => updateSegment(selected.id, { label: e.target.value })}
                />
                <ColorPicker
                  label="Colour"
                  value={selected.color}
                  onChange={(hex) => updateSegment(selected.id, { color: hex })}
                />
              </div>
              <div className="nori-wheel-editor__picker">
                <span className="nori-field__label">Action</span>
                <ActionPicker
                  value={summaryToAction(selected.action)}
                  onChange={(action) => updateSegment(selected.id, { action: summarizeAction(action) })}
                  {...picker}
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}
