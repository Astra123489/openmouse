import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';

export interface OverlaySurfaceProps {
  open: boolean;
  /** Monitor index or label this surface targets (exposed as `data-monitor` for native placement). */
  monitor?: number | string;
  /**
   * Opt in to keyboard focus and Escape dismissal. Defaults to false: the surface never calls focus(),
   * never traps focus, never locks scrolling and never listens for Escape globally.
   */
  focusable?: boolean;
  /** Make every pixel click-through to the window underneath. */
  clickThrough?: boolean;
  /** Transparent background (default). Set false for a dimming scrim. */
  transparent?: boolean;
  onDismiss?: () => void;
  label?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * Focusless, always-on-top overlay primitive for game overlays such as the radial wheel menu.
 * Unlike Modal and Drawer it does not portal a focus trap, auto-focus anything, steal Escape from the
 * foreground window, or show a backdrop by default — safe to render above a fullscreen game.
 */
export function OverlaySurface({
  open,
  monitor = 0,
  focusable = false,
  clickThrough = false,
  transparent = true,
  onDismiss,
  label,
  className,
  children,
}: OverlaySurfaceProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !focusable) return;
    const node = contentRef.current;
    if (!node) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onDismiss?.();
      }
    };
    node.addEventListener('keydown', onKeyDown);
    return () => node.removeEventListener('keydown', onKeyDown);
  }, [open, focusable, onDismiss]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={cn(
        'nori-overlay-surface',
        clickThrough && 'nori-overlay-surface--click-through',
        transparent && 'nori-overlay-surface--transparent',
        className,
      )}
      data-nori-overlay="surface"
      data-monitor={String(monitor)}
      data-focusable={focusable ? 'true' : 'false'}
      data-click-through={clickThrough ? 'true' : 'false'}
      data-transparent={transparent ? 'true' : 'false'}
      onMouseDown={(event) => {
        if (focusable && !clickThrough && event.target === event.currentTarget) onDismiss?.();
      }}
    >
      <div
        ref={contentRef}
        className="nori-overlay-surface__content"
        tabIndex={focusable ? 0 : undefined}
        role={label ? 'region' : undefined}
        aria-label={label}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
