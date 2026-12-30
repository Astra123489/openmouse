import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface StatProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  label: ReactNode;
  value: ReactNode;
  delta?: ReactNode;
  deltaTone?: 'accent' | 'danger' | 'muted';
  caption?: ReactNode;
  icon?: ReactNode;
}

export function Stat({ label, value, delta, deltaTone = 'accent', caption, icon, className, ...rest }: StatProps) {
  return (
    <div className={cn('nori-stat', className)} {...rest}>
      <div className="nori-stat__head">
        <span className="nori-stat__label">{label}</span>
        {icon ? <span className="nori-stat__icon">{icon}</span> : null}
      </div>
      <div className="nori-stat__row">
        <span className="nori-stat__value">{value}</span>
        {delta ? <span className={cn('nori-stat__delta', `nori-stat__delta--${deltaTone}`)}>{delta}</span> : null}
      </div>
      {caption ? <div className="nori-stat__caption">{caption}</div> : null}
    </div>
  );
}
