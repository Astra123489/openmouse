import type { HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface ToolbarProps extends HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/** Horizontal action strip (NodeFlow / Macro Wheel style) with grouped gap spacing. */
export function Toolbar({ children, className, ...rest }: ToolbarProps) {
  return (
    <div role="toolbar" className={cn('nori-toolbar', className)} {...rest}>
      {children}
    </div>
  );
}
