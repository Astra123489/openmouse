import type { CSSProperties, HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface SpinnerProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  size?: 'sm' | 'md' | 'lg' | number;
  label?: string;
}

export function Spinner({ size = 'md', label = 'Loading', className, style, ...rest }: SpinnerProps) {
  const px = typeof size === 'number' ? size : size === 'sm' ? 14 : size === 'lg' ? 24 : 18;
  return (
    <span
      role="status"
      aria-label={label}
      className={cn('nori-spinner', className)}
      style={{ width: px, height: px, ...style } as CSSProperties}
      {...rest}
    >
      <svg width={px} height={px} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.5" />
        <path
          d="M17.5 10a7.5 7.5 0 00-7.5-7.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
