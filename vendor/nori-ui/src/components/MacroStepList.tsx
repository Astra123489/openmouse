import { useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Badge, Keycap } from './Badge';
import { Button } from './Button';
import { Panel } from './Card';
import { EmptyState } from './EmptyState';
import { IconButton } from './IconButton';
import { Input } from './Input';
import { KeyCombo } from './KeyCombo';
import { NumberInput } from './NumberInput';
import { ReorderableList } from './ReorderableList';
import { ScrollArea } from './ScrollArea';
import { PlayIcon, PlusIcon, RecordIcon, StopIcon, TrashIcon } from './icons';

export type MacroStepKind =
  | 'key-down'
  | 'key-up'
  | 'mouse-down'
  | 'mouse-up'
  | 'wheel'
  | 'delay'
  | 'wait'
  | 'text';

export interface MacroStep {
  id: string;
  kind: MacroStepKind;
  /** Key combo / mouse button / text / wheel delta / wait milliseconds depending on `kind`. */
  payload: string | number;
  /** Delay inserted after this step, in milliseconds. */
  delayMs: number;
}

export interface MacroStepListProps {
  steps: MacroStep[];
  selectedId?: string | null;
  /** Step currently being executed during playback — highlighted in the timeline. */
  activeStepId?: string | null;
  onChange?: (steps: MacroStep[]) => void;
  onReorder?: (steps: MacroStep[]) => void;
  onSelect?: (id: string | null) => void;
  onRecord?: () => void;
  onPlay?: () => void;
  onStop?: () => void;
  onAddStep?: () => void;
  recording?: boolean;
  playing?: boolean;
  readOnly?: boolean;
  title?: ReactNode;
  className?: string;
}

export const MACRO_STEP_KIND_LABELS: Record<MacroStepKind, string> = {
  'key-down': 'Key down',
  'key-up': 'Key up',
  'mouse-down': 'Mouse down',
  'mouse-up': 'Mouse up',
  wheel: 'Wheel',
  delay: 'Delay',
  wait: 'Wait',
  text: 'Text',
};

function StepPayload({ step }: { step: MacroStep }) {
  switch (step.kind) {
    case 'key-down':
    case 'key-up':
      return <KeyCombo keys={String(step.payload)} tone="neutral" />;
    case 'mouse-down':
    case 'mouse-up':
      return <Keycap tone="neutral">{String(step.payload)}</Keycap>;
    case 'wheel': {
      const delta = Number(step.payload);
      return (
        <span className="nori-macro__mono">
          Wheel {delta > 0 ? '+' : ''}
          {Number.isNaN(delta) ? String(step.payload) : delta}
        </span>
      );
    }
    case 'delay':
    case 'wait':
      return <span className="nori-macro__mono">{step.payload} ms</span>;
    case 'text':
      return <span className="nori-macro__text">“{String(step.payload)}”</span>;
    default:
      return <span>{String(step.payload)}</span>;
  }
}

/**
 * Macro timeline / sequence editor: record, select, edit, reorder (button + Alt+Arrow only, never
 * drag-and-drop), delete and play back steps while the active step is highlighted.
 */
export function MacroStepList({
  steps,
  selectedId,
  activeStepId,
  onChange,
  onReorder,
  onSelect,
  onRecord,
  onPlay,
  onStop,
  onAddStep,
  recording = false,
  playing = false,
  readOnly = false,
  title,
  className,
}: MacroStepListProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const selected = selectedId !== undefined ? selectedId : internalSelected;

  const select = (id: string | null) => {
    if (selectedId === undefined) setInternalSelected(id);
    onSelect?.(id);
  };

  const selectedIndex = steps.findIndex((step) => step.id === selected);
  const selectedStep = selectedIndex >= 0 ? steps[selectedIndex] : null;

  const patchStep = (id: string, patch: Partial<MacroStep>) => {
    onChange?.(steps.map((step) => (step.id === id ? { ...step, ...patch } : step)));
  };

  const deleteStep = (id: string) => {
    const next = steps.filter((step) => step.id !== id);
    onChange?.(next);
    if (selected === id) select(null);
  };

  const actions =
    onRecord || onPlay || onAddStep ? (
      <div className="nori-macro__actions">
        {onRecord && !readOnly ? (
          <Button
            size="sm"
            variant={recording ? 'danger' : 'secondary'}
            aria-pressed={recording}
            leftIcon={<RecordIcon size={11} />}
            onClick={onRecord}
          >
            {recording ? 'Stop recording' : 'Record'}
          </Button>
        ) : null}
        {onAddStep && !readOnly ? (
          <Button size="sm" leftIcon={<PlusIcon size={12} />} onClick={onAddStep}>
            Add step
          </Button>
        ) : null}
        {onPlay ? (
          <Button
            size="sm"
            variant="primary"
            leftIcon={playing ? <StopIcon size={11} /> : <PlayIcon size={11} />}
            disabled={steps.length === 0 || recording}
            onClick={playing ? onStop ?? onPlay : onPlay}
          >
            {playing ? 'Stop' : 'Play'}
          </Button>
        ) : null}
      </div>
    ) : undefined;

  let payloadEditor: ReactNode = null;
  if (selectedStep) {
    switch (selectedStep.kind) {
      case 'key-down':
      case 'key-up':
        payloadEditor = (
          <div className="nori-macro__field">
            <Input
              label="Key or combo"
              placeholder="A, Ctrl+C, Shift+F5"
              value={String(selectedStep.payload)}
              onChange={(e) => patchStep(selectedStep.id, { payload: e.target.value })}
            />
            {String(selectedStep.payload).trim() ? (
              <div className="nori-macro__preview">
                <KeyCombo keys={String(selectedStep.payload)} />
              </div>
            ) : null}
          </div>
        );
        break;
      case 'mouse-down':
      case 'mouse-up':
        payloadEditor = (
          <Input
            label="Mouse button"
            placeholder="Left, Right, Middle, Back, Forward"
            value={String(selectedStep.payload)}
            onChange={(e) => patchStep(selectedStep.id, { payload: e.target.value })}
          />
        );
        break;
      case 'wheel':
        payloadEditor = (
          <NumberInput
            label="Wheel delta"
            value={Number(selectedStep.payload) || 0}
            min={-10}
            max={10}
            step={1}
            onChange={(value) => patchStep(selectedStep.id, { payload: value })}
          />
        );
        break;
      case 'delay':
      case 'wait':
        payloadEditor = (
          <NumberInput
            label="Wait (ms)"
            value={Number(selectedStep.payload) || 0}
            min={1}
            max={60000}
            step={10}
            onChange={(value) => patchStep(selectedStep.id, { payload: value })}
          />
        );
        break;
      case 'text':
        payloadEditor = (
          <Input
            label="Text"
            value={String(selectedStep.payload)}
            onChange={(e) => patchStep(selectedStep.id, { payload: e.target.value })}
          />
        );
        break;
    }
  }

  return (
    <Panel
      className={cn('nori-macro', className)}
      data-playing={playing ? 'true' : undefined}
      title={
        <span className="nori-macro__title">
          {title ?? 'Macro steps'}
          <Badge tone="neutral">{steps.length} steps</Badge>
          {recording ? <Badge tone="danger">Recording</Badge> : null}
          {playing ? <Badge tone="accent">Playing</Badge> : null}
        </span>
      }
      actions={actions}
    >
      <div className="nori-macro__body">
        {steps.length === 0 ? (
          <EmptyState
            size="sm"
            title="No steps yet"
            description="Record a sequence, or add steps manually to build the macro."
          />
        ) : (
          <ScrollArea maxHeight={264}>
            <ReorderableList
              items={steps}
              getKey={(step) => step.id}
              getLabel={(_, index) => `step ${index + 1}`}
              disabled={readOnly}
              aria-label="Macro steps"
              onReorder={(next) => {
                if (onReorder) onReorder(next);
                else onChange?.(next);
              }}
              renderItem={(step, index) => {
                const isSelected = step.id === selected;
                const isActive = step.id === activeStepId;
                return (
                  <div className={cn('nori-macro__row', isSelected && 'nori-macro__row--selected', isActive && 'nori-macro__row--active')}>
                    <button
                      type="button"
                      className="nori-macro__main"
                      aria-pressed={isSelected}
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={`Step ${index + 1}: ${MACRO_STEP_KIND_LABELS[step.kind]} ${String(step.payload)}, ${step.delayMs} ms delay`}
                      data-kind={step.kind}
                      onClick={() => select(isSelected ? null : step.id)}
                    >
                      <span className="nori-macro__num">{index + 1}</span>
                      <Badge tone={isActive ? 'accent' : 'neutral'}>{MACRO_STEP_KIND_LABELS[step.kind]}</Badge>
                      <span className="nori-macro__payload">
                        <StepPayload step={step} />
                      </span>
                      <span className="nori-macro__delay">+{step.delayMs} ms</span>
                    </button>
                    {!readOnly ? (
                      <IconButton
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete step ${index + 1}`}
                        onClick={() => deleteStep(step.id)}
                      >
                        <TrashIcon size={13} />
                      </IconButton>
                    ) : null}
                  </div>
                );
              }}
            />
          </ScrollArea>
        )}

        {selectedStep && !readOnly ? (
          <div className="nori-macro__editor" aria-label={`Edit step ${selectedIndex + 1}`} role="group">
            <div className="nori-macro__editor-head">
              <span className="nori-macro__editor-title">
                Step {selectedIndex + 1} · {MACRO_STEP_KIND_LABELS[selectedStep.kind]}
              </span>
              <Badge tone="neutral">{selectedStep.kind}</Badge>
            </div>
            <div className="nori-macro__editor-grid">
              {payloadEditor}
              <NumberInput
                label="Delay after step (ms)"
                value={selectedStep.delayMs}
                min={0}
                max={60000}
                step={10}
                onChange={(value) => patchStep(selectedStep.id, { delayMs: value })}
              />
            </div>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
