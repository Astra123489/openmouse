import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual intent. Default `secondary` is the raised neutral matte button. */
  variant?: ButtonVariant;
  /** Control height: sm 26px, md 32px, lg 38px. */
  size?: ButtonSize;
  /** Icon rendered before the label. */
  leftIcon?: ReactNode;
  /** Icon rendered after the label. */
  rightIcon?: ReactNode;
  /** Stretch to fill the parent width. */
  fullWidth?: boolean;
  /** Shows a spinner in place of the left icon and disables interaction. */
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', leftIcon, rightIcon, fullWidth, loading, className, children, type = 'button', disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'nori-button',
        variant !== 'secondary' && `nori-button--${variant}`,
        size !== 'md' && `nori-button--${size}`,
        fullWidth && 'nori-button--block',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span className="nori-button__icon">
          <Spinner size={14} label="Working" />
        </span>
      ) : leftIcon ? (
        <span className="nori-button__icon">{leftIcon}</span>
      ) : null}
      {children}
      {rightIcon ? <span className="nori-button__icon">{rightIcon}</span> : null}
    </button>
  );
});
