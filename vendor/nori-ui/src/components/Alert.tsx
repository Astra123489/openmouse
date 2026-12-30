import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';
import { AlertCircleIcon, CheckCircleIcon, InfoIcon, WarningIcon } from './icons';

export type AlertTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  tone?: AlertTone;
  title?: ReactNode;
  /** Custom icon. Defaults to the tone's built-in icon; pass null to hide the icon column. */
  icon?: ReactNode | null;
  children: ReactNode;
}

export function Alert({ tone = 'neutral', title, icon, children, className, ...rest }: AlertProps) {
  const defaultIcon = (() => {
    switch (tone) {
      case 'info':
        return <InfoIcon size={16} />;
      case 'success':
        return <CheckCircleIcon size={16} />;
      case 'warning':
        return <WarningIcon size={16} />;
      case 'danger':
        return <AlertCircleIcon size={16} />;
      default:
        return <InfoIcon size={16} />;
    }
  })();

  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      data-tone={tone}
      className={cn('nori-alert', `nori-alert--${tone}`, className)}
      {...rest}
    >
      {icon !== null ? <span className="nori-alert__icon">{icon ?? defaultIcon}</span> : null}
      <div className="nori-alert__body">
        {title ? <span className="nori-alert__title">{title}</span> : null}
        <div className="nori-alert__content">{children}</div>
      </div>
    </div>
  );
}
