import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  caption?: ReactNode;
  elevated?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { title, caption, elevated, className, children, ...rest },
  ref,
) {
  return (
    <div ref={ref} className={cn('nori-card', elevated && 'nori-card--raised', className)} {...rest}>
      {caption ? <span className="nori-card__caption">{caption}</span> : null}
      {title ? <div className="nori-card__title">{title}</div> : null}
      {children ? <div className="nori-card__body">{children}</div> : null}
    </div>
  );
});

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
}

export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { title, actions, footer, className, children, ...rest },
  ref,
) {
  return (
    <section ref={ref} className={cn('nori-panel', className)} {...rest}>
      {title || actions ? (
        <header className="nori-panel__header">
          <div className="nori-panel__title">{title}</div>
          {actions ? <div className="nori-panel__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className="nori-panel__body">{children}</div>
      {footer ? <footer className="nori-panel__footer">{footer}</footer> : null}
    </section>
  );
});
