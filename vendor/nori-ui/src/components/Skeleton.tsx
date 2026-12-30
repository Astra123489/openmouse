import type { CSSProperties, HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface SkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  variant?: 'text' | 'rect' | 'circle';
  width?: string | number;
  height?: string | number;
  /** Render multiple text lines at once. */
  lines?: number;
}

export function Skeleton({ variant = 'rect', width, height, lines, className, style, ...rest }: SkeletonProps) {
  if (variant === 'text' && lines && lines > 1) {
    return (
      <div className={cn('nori-skeleton-group', className)} aria-busy="true" {...rest}>
        {Array.from({ length: lines }, (_, i) => (
          <span
            key={i}
            className="nori-skeleton nori-skeleton--text"
            aria-hidden="true"
            style={{
              width: i === lines - 1 ? '68%' : width ?? '100%',
              height,
              ...style,
            }}
          />
        ))}
      </div>
    );
  }

  const resolvedHeight = height ?? (variant === 'text' ? 12 : undefined);
  const resolvedRadius = variant === 'circle' ? 'var(--nori-radius-full)' : undefined;
  return (
    <div
      aria-busy="true"
      aria-hidden={lines ? true : undefined}
      className={cn('nori-skeleton', variant !== 'rect' && `nori-skeleton--${variant}`, className)}
      style={{ width: width ?? '100%', height: resolvedHeight, borderRadius: resolvedRadius, ...style } as CSSProperties}
      {...rest}
    />
  );
}
