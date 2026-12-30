import { useId, useState } from 'react';
import { cn } from '../utils/cn';
import { Field, type InputProps } from './Input';
import { Popover } from './Popover';

export const NORI_SWATCH_PRESETS = [
  '#6da34d', '#99bf82', '#578c32', '#8fd0cf', '#7fb4d6', '#4f7f9f',
  '#d8a14a', '#e08a3c', '#c93b44', '#e7a3a3', '#d98fd0', '#e6a1c4',
  '#ffffff', '#acafab', '#6f746e', '#3a3f39', '#252925', '#111312',
];

export interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  presets?: string[];
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  disabled?: boolean;
  className?: string;
}

function normalizeHex(input: string): string | null {
  const v = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return '#' + v.slice(1).split('').map((c) => c + c).join('').toLowerCase();
  }
  return null;
}

export function ColorPicker({ value, onChange, presets = NORI_SWATCH_PRESETS, label, hint, disabled, className }: ColorPickerProps) {
  const [hexDraft, setHexDraft] = useState(value);
  const id = useId();

  const applyHexDraft = () => {
    const valid = normalizeHex(hexDraft);
    if (valid) onChange(valid);
    else setHexDraft(value);
  };

  return (
    <Field label={label} hint={hint} htmlFor={id} className={className}>
      <Popover
        trigger={
          <button id={id} type="button" disabled={disabled} className="nori-color-trigger" aria-label={typeof label === 'string' ? undefined : 'Choose color'}>
            <span className="nori-color-swatch" style={{ background: value }} />
            <span className="nori-color-hex">{value.toUpperCase()}</span>
          </button>
        }
        width={228}
      >
        <div className="nori-color-pop">
          <div className="nori-color-grid">
            {presets.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select color ${hex}`}
                aria-pressed={value.toLowerCase() === hex.toLowerCase()}
                title={hex}
                className={cn('nori-color-cell', value.toLowerCase() === hex.toLowerCase() && 'nori-color-cell--active')}
                style={{ background: hex }}
                onClick={() => {
                  onChange(hex.toLowerCase());
                  setHexDraft(hex.toLowerCase());
                }}
              />
            ))}
          </div>
          <div className="nori-color-custom">
            <label className="nori-color-native-wrap" title="Custom colour picker" aria-label="Custom colour">
              <input
                type="color"
                value={normalizeHex(value) ?? '#000000'}
                onChange={(e) => {
                  onChange(e.target.value);
                  setHexDraft(e.target.value);
                }}
              />
            </label>
            <input
              aria-label="Hex colour value"
              value={hexDraft}
              onChange={(e) => setHexDraft(e.target.value)}
              onBlur={applyHexDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyHexDraft();
                }
              }}
              className="nori-color-hex-input"
              spellCheck={false}
            />
          </div>
        </div>
      </Popover>
    </Field>
  );
}
