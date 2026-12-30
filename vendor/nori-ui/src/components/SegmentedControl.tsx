import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible group label. */
  'aria-label': string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Freebuff's tab track: a ringed #222622 well holding a flat leaf-green pill that slides between options.
 * Implements radiogroup semantics with roving tabindex and arrow-key navigation.
 */
export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  'aria-label': ariaLabel,
  size = 'md',
  className,
}: SegmentedControlProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const root = rootRef.current;
    const activeIndex = options.findIndex((option) => option.value === value);
    const btn = activeIndex >= 0 ? buttonRefs.current[activeIndex] : null;
    if (!root || !btn) return;

    const update = () => {
      setIndicator({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    update();

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(root);
    return () => observer?.disconnect();
  }, [value, options]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const enabled = options.map((option, i) => (option.disabled ? -1 : i)).filter((i) => i >= 0);
    if (enabled.length === 0) return;
    const currentIndex = options.findIndex((option) => option.value === value);
    const pos = enabled.indexOf(currentIndex);
    let nextPos = pos;
    if (event.key === 'ArrowRight') nextPos = pos < 0 ? 0 : (pos + 1) % enabled.length;
    if (event.key === 'ArrowLeft') nextPos = pos <= 0 ? enabled.length - 1 : pos - 1;
    if (event.key === 'Home') nextPos = 0;
    if (event.key === 'End') nextPos = enabled.length - 1;
    const nextIndex = enabled[nextPos];
    if (nextIndex !== undefined) {
      onChange(options[nextIndex].value);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn('nori-segmented', size === 'sm' && 'nori-segmented--sm', className)}
      onKeyDown={onKeyDown}
    >
      {indicator.ready ? (
        <span
          className="nori-segmented__indicator"
          style={{
            width: indicator.width,
            transform: `translateX(${indicator.left}px)`,
          }}
        />
      ) : null}
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={option.disabled}
            className="nori-segmented__option"
            onClick={() => onChange(option.value)}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
