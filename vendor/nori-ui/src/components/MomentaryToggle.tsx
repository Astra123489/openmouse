import type { KeyboardEvent } from 'react';
import { cn } from '../utils/cn';
import { Badge } from './Badge';
import { Button } from './Button';
import { StatusDot } from './StatusDot';

export interface MomentaryToggleProps {
  active: boolean;
  /** `hold` is active only while pressed; `toggle` flips on each click. */
  mode: 'hold' | 'toggle';
  onChange: (active: boolean) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * G-Shift / shift-layer control. In `hold` mode the layer is active between pointer/key down and
 * pointer/key up; in `toggle` mode each activation flips it. Shows state with a StatusDot + Badge.
 */
export function MomentaryToggle({
  active,
  mode,
  onChange,
  label = 'G-Shift',
  hint,
  disabled,
  className,
}: MomentaryToggleProps) {
  const hold = mode === 'hold';

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!hold || disabled) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat && !active) onChange(true);
    }
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!hold || disabled) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (active) onChange(false);
    }
  };

  return (
    <div
      className={cn('nori-momentary', disabled && 'nori-momentary--disabled', className)}
      data-mode={mode}
      data-active={active ? 'true' : undefined}
    >
      <Button
        variant={active ? 'primary' : 'secondary'}
        aria-pressed={active}
        disabled={disabled}
        className="nori-momentary__button"
        leftIcon={<StatusDot tone={active ? 'accent' : 'muted'} size={8} pulse={active && hold} />}
        rightIcon={<Badge tone={active ? 'accent' : 'neutral'}>{hold ? 'Hold' : 'Toggle'}</Badge>}
        onClick={
          hold
            ? undefined
            : () => {
                onChange(!active);
              }
        }
        onPointerDown={
          hold
            ? () => {
                if (!disabled && !active) onChange(true);
              }
            : undefined
        }
        onPointerUp={
          hold
            ? () => {
                if (!disabled && active) onChange(false);
              }
            : undefined
        }
        onPointerLeave={
          hold
            ? () => {
                if (!disabled && active) onChange(false);
              }
            : undefined
        }
        onPointerCancel={
          hold
            ? () => {
                if (!disabled && active) onChange(false);
              }
            : undefined
        }
        onKeyDown={hold ? handleKeyDown : undefined}
        onKeyUp={hold ? handleKeyUp : undefined}
      >
        {label}
      </Button>
      {hint ? <span className="nori-momentary__hint">{hint}</span> : null}
      <span className="nori-sr-only" role="status" aria-live="polite">
        {label} {active ? 'active' : 'inactive'}
      </span>
    </div>
  );
}
