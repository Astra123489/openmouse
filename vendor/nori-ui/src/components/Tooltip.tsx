import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface TooltipProps {
  content: ReactNode;
  placement?: 'top' | 'bottom';
  children: ReactNode;
}

export function Tooltip({ content, placement = 'top', children }: TooltipProps) {
  return (
    <span className="nori-tooltip">
      {children}
      <span role="tooltip" className={cn('nori-tooltip__bubble', placement === 'bottom' && 'nori-tooltip__bubble--bottom')}>
        {content}
      </span>
    </span>
  );
}
