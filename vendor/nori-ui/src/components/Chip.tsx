import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'onSelect'> {
  selected?: boolean;
  onSelect?: (selected: boolean) => void;
  count?: number | string;
  icon?: ReactNode;
}

/** Filter chip — raised neutral when idle, tinted leaf-green well with a green ledge when selected. */
export const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  { selected = false, onSelect, count, icon, className, type = 'button', children, onClick, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cn('nori-chip', className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onSelect?.(!selected);
      }}
      {...rest}
    >
      {icon}
      {children}
      {count !== undefined ? <span style={{ opacity: 0.75, fontVariantNumeric: 'tabular-nums' }}>{count}</span> : null}
    </button>
  );
});
