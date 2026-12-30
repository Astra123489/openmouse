import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export type BadgeTone = 'neutral' | 'accent' | 'info' | 'warning' | 'danger' | 'purple';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { tone = 'neutral', className, children, ...rest },
  ref,
) {
  return (
    <span ref={ref} className={cn('nori-badge', `nori-badge--${tone}`, className)} {...rest}>
      {children}
    </span>
  );
});

export interface KeycapProps extends HTMLAttributes<HTMLSpanElement> {
  /** Freebuff's menu shortcut badge is leaf green by default; neutral is a dark raised key. */
  tone?: 'accent' | 'neutral';
}

export const Keycap = forwardRef<HTMLSpanElement, KeycapProps>(function Keycap(
  { tone = 'accent', className, children, ...rest },
  ref,
) {
  return (
    <span ref={ref} className={cn('nori-keycap', tone === 'neutral' && 'nori-keycap--neutral', className)} {...rest}>
      {children as ReactNode}
    </span>
  );
});
