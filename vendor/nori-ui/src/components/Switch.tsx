import { forwardRef, useId, type ButtonHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** When provided, renders a label + hint row with the switch on the right. */
  label?: string;
  hint?: string;
}

export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { checked, onChange, label, hint, className, id, disabled, onClick, ...rest },
  ref,
) {
  const autoId = useId();
  const switchId = id ?? autoId;

  const control = (
    <button
      ref={ref}
      id={switchId}
      type="button"
      role="switch"
      aria-checked={checked}
      data-on={checked ? 'true' : 'false'}
      disabled={disabled}
      aria-label={!label ? (rest['aria-label'] ?? 'Toggle') : label}
      className={cn('nori-switch', className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onChange(!checked);
      }}
      {...rest}
    >
      <span className="nori-switch__thumb" />
    </button>
  );

  if (!label && !hint) return control;
  return (
    <div
      className="nori-switch-row"
      onClick={(event) => {
        if (disabled) return;
        // Clicks on the switch button itself already toggle; avoid double-firing.
        if (event.target instanceof Node && control && (event.target as HTMLElement).closest?.('.nori-switch')) return;
        onChange(!checked);
      }}
    >
      <span className="nori-switch-row__text">
        {label ? <span className="nori-switch-row__label">{label}</span> : null}
        {hint ? <span className="nori-switch-row__hint">{hint}</span> : null}
      </span>
      {control}
    </div>
  );
});
