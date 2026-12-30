import { useEffect, useRef, useState } from 'react';
import { cn } from '../utils/cn';
import { Badge, Keycap } from './Badge';
import { Field, type InputProps } from './Input';
import { IconButton } from './IconButton';
import { CloseIcon } from './icons';

export interface MouseButtonRecorderProps {
  /** Captured value such as "Left", "Back" or a chord like "Left+Right". Empty string means unassigned. */
  value?: string;
  onCapture: (value: string) => void;
  /** Keyboard key that cancels recording. Default "Escape". */
  cancelKey?: string;
  /** Maximum buttons in a chord. Default 4. */
  maxButtons?: number;
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
}

const BUTTON_NAMES: Record<number, string> = {
  0: 'Left',
  1: 'Middle',
  2: 'Right',
  3: 'Back',
  4: 'Forward',
};

function wheelName(event: WheelEvent): string | null {
  if (event.deltaY < 0) return 'WheelUp';
  if (event.deltaY > 0) return 'WheelDown';
  if (event.deltaX < 0) return 'WheelLeft';
  if (event.deltaX > 0) return 'WheelRight';
  return null;
}

/**
 * Captures physical mouse buttons, wheel directions and button chords — the mouse-side counterpart
 * to ShortcutRecorder. While recording, events are intercepted so clicks never activate the page.
 */
export function MouseButtonRecorder({
  value = '',
  onCapture,
  cancelKey = 'Escape',
  maxButtons = 4,
  label,
  hint,
  placeholder = 'Click to record',
  allowClear = true,
  disabled,
  className,
}: MouseButtonRecorderProps) {
  const [recording, setRecording] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pressedRef = useRef<string[]>([]);
  const heldRef = useRef<Set<string>>(new Set());
  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;
  const allowClearRef = useRef(allowClear);
  allowClearRef.current = allowClear;
  const maxRef = useRef(maxButtons);
  maxRef.current = maxButtons;

  useEffect(() => {
    if (!recording) return;
    pressedRef.current = [];
    heldRef.current = new Set();

    const finish = (captured: string) => {
      pressedRef.current = [];
      heldRef.current = new Set();
      setRecording(false);
      onCaptureRef.current(captured);
      buttonRef.current?.focus();
    };

    const onMouseDown = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const name = BUTTON_NAMES[event.button];
      if (!name) return;
      if (!pressedRef.current.includes(name) && pressedRef.current.length < maxRef.current) {
        pressedRef.current = [...pressedRef.current, name];
      }
      heldRef.current.add(name);
    };

    const onMouseUp = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const name = BUTTON_NAMES[event.button];
      if (name) heldRef.current.delete(name);
      if (heldRef.current.size === 0 && pressedRef.current.length > 0) {
        finish(pressedRef.current.join('+'));
      }
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const name = wheelName(event);
      if (!name) return;
      const combo = [...pressedRef.current.filter((item) => item !== name), name];
      if (combo.length > maxRef.current) combo.splice(0, combo.length - maxRef.current);
      finish(combo.join('+'));
    };

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === cancelKey) {
        event.preventDefault();
        event.stopPropagation();
        pressedRef.current = [];
        heldRef.current = new Set();
        setRecording(false);
        buttonRef.current?.focus();
      } else if ((event.key === 'Backspace' || event.key === 'Delete') && allowClearRef.current) {
        event.preventDefault();
        event.stopPropagation();
        finish('');
      }
    };

    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('mouseup', onMouseUp, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onMouseDown, true);
      window.removeEventListener('mouseup', onMouseUp, true);
      window.removeEventListener('wheel', onWheel, true);
      window.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [recording, cancelKey]);

  const parts = value ? value.split('+') : [];

  const control = (
    <div className="nori-mouse-recorder">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-pressed={recording}
        aria-label={typeof label === 'string' ? `${label}${value ? `, ${value}` : ''}` : 'Record mouse button'}
        data-recording={recording ? 'true' : undefined}
        className={cn('nori-mouse-recorder__button', recording && 'nori-mouse-recorder__button--recording')}
        onClick={() => setRecording((prev) => !prev)}
      >
        {recording ? (
          <span className="nori-mouse-recorder__prompt">
            Press mouse button or wheel… ({cancelKey} to cancel)
          </span>
        ) : parts.length ? (
          <span className="nori-mouse-recorder__keys">
            {parts.map((part, index) => (
              <Keycap key={`${part}-${index}`} tone="neutral">
                {part}
              </Keycap>
            ))}
            {parts.length > 1 ? <Badge tone="accent">Chord</Badge> : null}
          </span>
        ) : (
          <span className="nori-mouse-recorder__placeholder">{placeholder}</span>
        )}
      </button>
      {recording ? <Badge tone="danger">Recording</Badge> : null}
      {allowClear && value && !recording && !disabled ? (
        <IconButton
          variant="ghost"
          size="sm"
          aria-label="Clear mouse binding"
          onClick={() => onCapture('')}
        >
          <CloseIcon size={12} />
        </IconButton>
      ) : null}
    </div>
  );

  if (!label && !hint) return <div className={className}>{control}</div>;
  return (
    <Field label={label} hint={hint} className={className}>
      {control}
    </Field>
  );
}
