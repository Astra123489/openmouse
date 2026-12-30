import { forwardRef, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { mergeRefs } from '../utils/mergeRefs';
import { CloseIcon } from './icons';

export interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  /** Right-aligned slot beside the label (e.g. a counter or a tiny action). */
  labelAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Field({ label, hint, error, htmlFor, labelAction, children, className }: FieldProps) {
  return (
    <div className={cn('nori-field', className)}>
      {label ? (
        labelAction ? (
          <div className="nori-field__label-row">
            <label className="nori-field__label" htmlFor={htmlFor}>
              {label}
            </label>
            {labelAction}
          </div>
        ) : (
          <label className="nori-field__label" htmlFor={htmlFor}>
            {label}
          </label>
        )
      ) : null}
      {children}
      {error ? <span className="nori-field__error">{error}</span> : hint ? <span className="nori-field__hint">{hint}</span> : null}
    </div>
  );
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  labelAction?: ReactNode;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  /** Adds an inline × button while the field has text (works for controlled and uncontrolled inputs). */
  clearable?: boolean;
  onClear?: () => void;
}

const nativeValueSetter =
  typeof window !== 'undefined' ? Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set : undefined;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, labelAction, leftIcon, rightSlot, clearable, onClear, className, id, disabled, readOnly, 'aria-invalid': ariaInvalid, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const localRef = useRef<HTMLInputElement>(null);
  const initialValue = rest.value ?? rest.defaultValue ?? '';
  const [nonEmpty, setNonEmpty] = useState(String(initialValue).length > 0);

  const clearInput = () => {
    const el = localRef.current;
    if (el) {
      if (nativeValueSetter) nativeValueSetter.call(el, '');
      else el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.focus();
    }
    setNonEmpty(false);
    onClear?.();
  };

  // Hide the clear button for empty controlled values, or let CSS :placeholder-shown hide it for uncontrolled ones.
  const hasValue = rest.value !== undefined ? String(rest.value).length > 0 : nonEmpty;
  const showClear = clearable && !disabled && !readOnly && hasValue;

  const control = (
    <div className="nori-input-wrap">
      {leftIcon ? <span className="nori-input-wrap__icon">{leftIcon}</span> : null}
      <input
        ref={mergeRefs(localRef, ref)}
        id={inputId}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={error ? true : ariaInvalid}
        className={cn(
          'nori-input',
          leftIcon && 'nori-input--has-left',
          (rightSlot || showClear) && 'nori-input--has-right',
          clearable && 'nori-input--clearable',
          className,
        )}
        {...rest}
        onChange={(e) => {
          setNonEmpty(e.target.value.length > 0);
          rest.onChange?.(e);
        }}
      />
      {showClear || rightSlot ? (
        <span className="nori-input-wrap__right">
          {showClear ? (
            <button
              type="button"
              className="nori-input__clear"
              aria-label="Clear input"
              tabIndex={-1}
              onClick={clearInput}
              data-uncontrolled={rest.value === undefined ? 'true' : undefined}
            >
              <CloseIcon size={11} />
            </button>
          ) : null}
          {rightSlot}
        </span>
      ) : null}
    </div>
  );

  if (!label && !hint && !error) return control;
  return (
    <Field label={label} hint={hint} error={error} labelAction={labelAction} htmlFor={inputId}>
      {control}
    </Field>
  );
});
