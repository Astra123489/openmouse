import {
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';

export interface PopoverProps {
  trigger: ReactElement;
  children: ReactNode;
  /** Preferred side. Automatically flips when the preferred side does not fit inside the viewport. */
  placement?: 'bottom' | 'top';
  align?: 'start' | 'center' | 'end';
  width?: number | string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  panelClassName?: string;
}

const VIEWPORT_MARGIN = 8;
const OFFSET = 8;

export function Popover({
  trigger,
  children,
  placement = 'bottom',
  align = 'start',
  width,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  className,
  panelClassName,
}: PopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; placement: 'top' | 'bottom' } | null>(null);

  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  });

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }

    const measure = () => {
      const anchor = rootRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;
      const triggerRect = anchor.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth || 0;
      const vh = window.innerHeight || document.documentElement.clientHeight || 0;
      const panelW = panel.offsetWidth || (typeof width === 'number' ? width : 0);
      const panelH = panel.offsetHeight || 0;

      // Flip to the other side when there is more room there and the preferred side cannot fit the panel.
      let side: 'top' | 'bottom' = placement;
      if (placement === 'bottom' && triggerRect.bottom + OFFSET + panelH > vh - VIEWPORT_MARGIN && triggerRect.top > panelH + OFFSET) {
        side = 'top';
      } else if (placement === 'top' && triggerRect.top - OFFSET - panelH < VIEWPORT_MARGIN && vh - triggerRect.bottom > panelH + OFFSET) {
        side = 'bottom';
      }

      let left =
        align === 'center'
          ? triggerRect.left + triggerRect.width / 2 - panelW / 2
          : align === 'end'
            ? triggerRect.right - panelW
            : triggerRect.left;
      left = Math.max(VIEWPORT_MARGIN, Math.min(left, Math.max(VIEWPORT_MARGIN, vw - panelW - VIEWPORT_MARGIN)));

      let top = side === 'bottom' ? triggerRect.bottom + OFFSET : triggerRect.top - panelH - OFFSET;
      top = Math.max(VIEWPORT_MARGIN, top);

      setPos((prev) =>
        prev && prev.top === top && prev.left === left && prev.placement === side ? prev : { top, left, placement: side },
      );
    };

    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, placement, align, width]);

  const triggerNode: ReactNode = isValidElement(trigger)
    ? cloneElement(trigger as ReactElement<Record<string, unknown>>, {
        onClick: (event: MouseEvent) => {
          (trigger.props as { onClick?: (e: MouseEvent) => void }).onClick?.(event);
          if (!event.defaultPrevented) setOpen(!open);
        },
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
      })
    : trigger;

  return (
    <div ref={rootRef} className={cn('nori-popover-wrap', className)}>
      {triggerNode}
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              className={cn('nori-popover-panel nori-popover-panel--fixed', panelClassName)}
              data-placement={pos?.placement ?? placement}
              style={{
                top: pos?.top ?? 0,
                left: pos?.left ?? 0,
                width,
                visibility: pos ? 'visible' : 'hidden',
              }}
            >
              {children}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
