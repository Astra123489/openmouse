import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { ChevronRightIcon } from './icons';

export interface BreadcrumbItem {
  label: ReactNode;
  href?: string;
  onClick?: () => void;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn('nori-breadcrumb', className)}>
      <ol className="nori-breadcrumb__list">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={i} className="nori-breadcrumb__item">
              {isLast ? (
                <span aria-current="page" className="nori-breadcrumb__current">{item.label}</span>
              ) : item.onClick ? (
                <button type="button" className="nori-breadcrumb__link" onClick={item.onClick}>
                  {item.label}
                </button>
              ) : item.href ? (
                <a href={item.href} className="nori-breadcrumb__link" onClick={item.onClick}>
                  {item.label}
                </a>
              ) : (
                <span className="nori-breadcrumb__plain">{item.label}</span>
              )}
              {!isLast ? <ChevronRightIcon size={12} className="nori-breadcrumb__sep" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
