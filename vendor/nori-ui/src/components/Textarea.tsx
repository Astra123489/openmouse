import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';
import { cn } from '../utils/cn';
import { Field, type InputProps } from './Input';

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> {
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  error?: InputProps['error'];
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, className, id, 'aria-invalid': ariaInvalid, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const textarea = (
    <textarea
      ref={ref}
      id={inputId}
      aria-invalid={error ? true : ariaInvalid}
      className={cn('nori-textarea', className)}
      {...rest}
    />
  );
  if (!label && !hint && !error) return textarea;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId}>
      {textarea}
    </Field>
  );
});
