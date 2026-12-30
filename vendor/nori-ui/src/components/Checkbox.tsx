import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  hint?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, hint, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const input = (
    <span className="nori-check__control">
      <input ref={ref} id={inputId} type="checkbox" className={cn('nori-check__input', className)} {...rest} />
      <svg className="nori-check__mark" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2.2 6.3l2.4 2.4 5.2-5.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );

  if (!label && !hint) return input;
  return (
    <label className="nori-check" htmlFor={inputId} data-disabled={rest.disabled ? 'true' : undefined}>
      {input}
      <span className="nori-check__text">
        {label ? <span className="nori-check__label">{label}</span> : null}
        {hint ? <span className="nori-check__hint">{hint}</span> : null}
      </span>
    </label>
  );
});
