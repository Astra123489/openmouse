import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface StatusBarProps {
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function StatusBar({ left, right, children, className }: StatusBarProps) {
  return (
    <footer className={cn('nori-statusbar', className)}>
      <div className="nori-statusbar__side">{left ?? children}</div>
      {right ? <div className="nori-statusbar__side nori-statusbar__side--right">{right}</div> : null}
    </footer>
  );
}
