import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical';
  label?: ReactNode;
  className?: string;
}

export function Separator({ orientation = 'horizontal', label, className }: SeparatorProps) {
  if (label && orientation === 'horizontal') {
    return (
      <div role="separator" className={cn('nori-separator nori-separator--labeled', className)}>
        <span className="nori-separator__line" />
        <span className="nori-separator__text">{label}</span>
        <span className="nori-separator__line" />
      </div>
    );
  }
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn('nori-separator', orientation === 'vertical' && 'nori-separator--vertical', className)}
    />
  );
}
