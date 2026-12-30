import type { HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export type StatusTone = 'accent' | 'warning' | 'danger' | 'info' | 'muted';

export interface StatusDotProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone;
  size?: number;
  pulse?: boolean;
  label?: string;
}

export function StatusDot({ tone = 'accent', size = 8, pulse, label, className, ...rest }: StatusDotProps) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={!label ? true : undefined}
      className={cn('nori-statusdot-wrap', className)}
      {...rest}
    >
      <span
        className={cn('nori-statusdot', `nori-statusdot--${tone}`, pulse && 'nori-statusdot--pulse')}
        style={{ width: size, height: size }}
      />
      {label ? <span className="nori-statusdot-label">{label}</span> : null}
    </span>
  );
}
