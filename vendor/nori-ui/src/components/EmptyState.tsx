import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  size?: 'sm' | 'md';
}

export function EmptyState({ icon, title, description, action, size = 'md', className, ...rest }: EmptyStateProps) {
  return (
    <div className={cn('nori-empty', size !== 'md' && 'nori-empty--sm', className)} {...rest}>
      {icon ? <div className="nori-empty__icon">{icon}</div> : null}
      <div className="nori-empty__title">{title}</div>
      {description ? <div className="nori-empty__desc">{description}</div> : null}
      {action ? <div className="nori-empty__action">{action}</div> : null}
    </div>
  );
}
