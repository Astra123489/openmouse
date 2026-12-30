import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface SplitPaneProps {
  first: ReactNode;
  second: ReactNode;
  /** horizontal = side-by-side columns; vertical = stacked rows. */
  orientation?: 'horizontal' | 'vertical';
  /** Percentage of the container occupied by the first pane (0–100). */
  size?: number;
  defaultSize?: number;
  onSizeChange?: (size: number) => void;
  minSize?: number;
  maxSize?: number;
  className?: string;
}

function clampSize(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(v * 10) / 10));
}

export function SplitPane({
  first,
  second,
  orientation = 'horizontal',
  size: controlledSize,
  defaultSize = 50,
  onSizeChange,
  minSize = 20,
  maxSize = 80,
  className,
}: SplitPaneProps) {
  const [internalSize, setInternalSize] = useState(defaultSize);
  const isControlled = controlledSize !== undefined;
  const size = isControlled ? controlledSize : internalSize;
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ pos: number; size: number } | null>(null);
  const onSizeChangeRef = useRef(onSizeChange);
  onSizeChangeRef.current = onSizeChange;

  const updateSize = (next: number) => {
    const clamped = clampSize(next, minSize, maxSize);
    if (!isControlled) setInternalSize(clamped);
    onSizeChange?.(clamped);
  };

  useEffect(() => {
    if (!dragging) return;
    const prevSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    const onMove = (e: globalThis.PointerEvent) => {
      const el = containerRef.current;
      const start = dragStart.current;
      if (!el || !start) return;
      const rect = el.getBoundingClientRect();
      const span = orientation === 'horizontal' ? rect.width : rect.height;
      if (span <= 0) return;
      const pos = orientation === 'horizontal' ? e.clientX : e.clientY;
      const deltaPct = ((pos - start.pos) / span) * 100;
      updateSize(start.size + deltaPct);
    };
    const onUp = () => {
      dragStart.current = null;
      setDragging(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging, orientation, minSize, maxSize, isControlled]);

  const onDividerKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const incKey = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
    const decKey = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
    if (e.key === incKey) {
      e.preventDefault();
      updateSize(size + 2);
    } else if (e.key === decKey) {
      e.preventDefault();
      updateSize(size - 2);
    }
  };

  const horizontal = orientation === 'horizontal';

  return (
    <div
      ref={containerRef}
      className={cn('nori-split', horizontal ? 'nori-split--horizontal' : 'nori-split--vertical', className)}
    >
      <div
        className="nori-split__pane nori-split__pane--first"
        style={horizontal ? { flexBasis: `${size}%` } : { flexBasis: `${size}%` }}
      >
        {first}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-label="Resize panes"
        aria-orientation={horizontal ? 'vertical' : 'horizontal'}
        aria-valuenow={Math.round(size)}
        aria-valuemin={minSize}
        aria-valuemax={maxSize}
        className={cn('nori-split__divider', dragging && 'nori-split__divider--active')}
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          e.preventDefault();
          dragStart.current = { pos: horizontal ? e.clientX : e.clientY, size };
          setDragging(true);
        }}
        onKeyDown={onDividerKeyDown}
      >
        <span className="nori-split__grip" />
      </div>
      <div className="nori-split__pane nori-split__pane--second">{second}</div>
    </div>
  );
}
