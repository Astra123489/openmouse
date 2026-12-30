import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface TabItem<T extends string = string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onValueChange: (value: T) => void;
  'aria-label': string;
  className?: string;
}

export function Tabs<T extends string = string>({ items, value, onValueChange, 'aria-label': ariaLabel, className }: TabsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const enabled = items.map((item, i) => (item.disabled ? -1 : i)).filter((i) => i >= 0);
    const pos = enabled.indexOf(items.findIndex((item) => item.value === value));
    let nextPos = pos;
    if (event.key === 'ArrowRight') nextPos = (pos + 1) % enabled.length;
    if (event.key === 'ArrowLeft') nextPos = pos <= 0 ? enabled.length - 1 : pos - 1;
    if (event.key === 'Home') nextPos = 0;
    if (event.key === 'End') nextPos = enabled.length - 1;
    const target = enabled[nextPos];
    if (target !== undefined) {
      onValueChange(items[target].value);
      refs.current[target]?.focus();
    }
  };

  return (
    <div role="tablist" aria-label={ariaLabel} className={cn('nori-tabs', className)} onKeyDown={onKeyDown}>
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            className="nori-tabs__tab"
            onClick={() => onValueChange(item.value)}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
