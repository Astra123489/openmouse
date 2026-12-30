import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  /** Accessible name — required because there is no visible text. */
  'aria-label': string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { variant = 'default', size = 'md', className, type = 'button', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'nori-icon-button',
        variant !== 'default' && `nori-icon-button--${variant}`,
        size !== 'md' && `nori-icon-button--${size}`,
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
