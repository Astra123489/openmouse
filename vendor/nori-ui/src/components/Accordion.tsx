import { useId, useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { ChevronRightIcon } from './icons';

export interface AccordionEntry {
  value: string;
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps {
  items: AccordionEntry[];
  openValues?: string[];
  defaultOpen?: string[];
  onValueChange?: (values: string[]) => void;
  multiple?: boolean;
  className?: string;
}

export function Accordion({
  items,
  openValues: controlledOpen,
  defaultOpen = [],
  onValueChange,
  multiple = false,
  className,
}: AccordionProps) {
  const [uncontrolled, setUncontrolled] = useState<string[]>(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolled;
  const baseId = useId();

  const toggle = (value: string) => {
    const isOpen = open.includes(value);
    let next: string[];
    if (multiple) next = isOpen ? open.filter((v) => v !== value) : [...open, value];
    else next = isOpen ? [] : [value];
    if (!isControlled) setUncontrolled(next);
    onValueChange?.(next);
  };

  return (
    <div className={cn('nori-accordion', className)}>
      {items.map((item) => {
        const isOpen = open.includes(item.value);
        const panelId = `${baseId}-${item.value}-panel`;
        return (
          <div key={item.value} className={cn('nori-accordion__item', isOpen && 'nori-accordion__item--open')} data-open={isOpen ? 'true' : undefined}>
            <button
              type="button"
              disabled={item.disabled}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="nori-accordion__trigger"
              onClick={() => toggle(item.value)}
            >
              <ChevronRightIcon size={14} className={cn('nori-accordion__chevron', isOpen && 'nori-accordion__chevron--open')} />
              <span className="nori-accordion__titles">
                <span className="nori-accordion__title">{item.title}</span>
                {item.subtitle ? <span className="nori-accordion__subtitle">{item.subtitle}</span> : null}
              </span>
              {item.badge ? <span className="nori-accordion__badge">{item.badge}</span> : null}
            </button>
            {isOpen ? (
              <div id={panelId} role="region" className="nori-accordion__panel">
                {item.content}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
