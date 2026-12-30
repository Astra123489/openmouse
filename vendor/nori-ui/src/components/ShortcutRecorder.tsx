import { useEffect, useRef, useState } from 'react';
import { cn } from '../utils/cn';
import { Keycap } from './Badge';
import { Field, type InputProps } from './Input';
import { CloseIcon } from './icons';

export interface ShortcutRecorderProps {
  /** Combo string such as "Ctrl+Shift+K". Empty string means unassigned. */
  value: string;
  onChange: (combo: string) => void;
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
}

const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta']);

/** Normalise a KeyboardEvent into a canonical "Ctrl+Shift+K" string. Returns null for lone modifiers / Escape. */
export function comboFromKeyEvent(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>): string | null {
  if (MODIFIER_KEYS.has(e.key) || e.key === 'Escape') return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');
  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  return parts.join('+');
}

export function ShortcutRecorder({
  value,
  onChange,
  label,
  hint,
  placeholder = 'Click to record',
  allowClear = true,
  disabled,
  className,
}: ShortcutRecorderProps) {
  const [recording, setRecording] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!recording) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecording(false);
        buttonRef.current?.focus();
        return;
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (allowClear) onChangeRef.current('');
        setRecording(false);
        return;
      }
      const combo = comboFromKeyEvent(e);
      if (combo) {
        onChangeRef.current(combo);
        setRecording(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recording, allowClear]);

  useEffect(() => {
    if (!recording) return;
    const onPointerDown = (e: PointerEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) setRecording(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [recording]);

  const parts = value ? value.split('+') : [];

  return (
    <Field label={label} hint={hint} className={className}>
      <div className="nori-shortcut">
        <button
          ref={buttonRef}
          type="button"
          disabled={disabled}
          aria-label={typeof label === 'string' ? `${label}${value ? `, ${value}` : ''}` : 'Record shortcut'}
          aria-pressed={recording}
          data-recording={recording ? 'true' : undefined}
          className={cn('nori-shortcut__button', recording && 'nori-shortcut__button--recording')}
          onClick={() => setRecording((r) => !r)}
        >
          {recording ? (
            <span className="nori-shortcut__prompt">Press shortcut… (Esc to cancel)</span>
          ) : parts.length ? (
            <span className="nori-shortcut__keys">
              {parts.map((part, i) => (
                <Keycap key={`${part}-${i}`} tone="neutral">
                  {part}
                </Keycap>
              ))}
            </span>
          ) : (
            <span className="nori-shortcut__placeholder">{placeholder}</span>
          )}
        </button>
        {allowClear && value && !recording && !disabled ? (
          <button
            type="button"
            aria-label="Clear shortcut"
            className="nori-shortcut__clear"
            onClick={() => onChange('')}
          >
            <CloseIcon size={12} />
          </button>
        ) : null}
      </div>
    </Field>
  );
}
