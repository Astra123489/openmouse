import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface SidebarItem {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  section?: string;
  disabled?: boolean;
}

export interface SidebarProps {
  items: SidebarItem[];
  value: string;
  onValueChange: (value: string) => void;
  header?: ReactNode;
  footer?: ReactNode;
  'aria-label'?: string;
  className?: string;
}

export function Sidebar({ items, value, onValueChange, header, footer, 'aria-label': ariaLabel = 'Sidebar', className }: SidebarProps) {
  let lastSection: string | undefined;
  return (
    <aside className={cn('nori-sidebar', className)}>
      {header ? <div className="nori-sidebar__header">{header}</div> : null}
      <nav aria-label={ariaLabel} className="nori-sidebar__nav">
        {items.map((item) => {
          const showSection = item.section && item.section !== lastSection;
          lastSection = item.section ?? lastSection;
          const selected = item.value === value;
          return (
            <div key={item.value}>
              {showSection ? <div className="nori-sidebar__section">{item.section}</div> : null}
              <button
                type="button"
                disabled={item.disabled}
                aria-current={selected ? 'page' : undefined}
                className={cn('nori-sidebar__item', selected && 'nori-sidebar__item--active')}
                onClick={() => onValueChange(item.value)}
              >
                <span className="nori-sidebar__item-main">
                  {item.icon ? <span className="nori-sidebar__icon">{item.icon}</span> : null}
                  <span className="nori-sidebar__label">{item.label}</span>
                </span>
                {item.badge ? <span className="nori-sidebar__badge">{item.badge}</span> : null}
              </button>
            </div>
          );
        })}
      </nav>
      {footer ? <div className="nori-sidebar__footer">{footer}</div> : null}
    </aside>
  );
}
