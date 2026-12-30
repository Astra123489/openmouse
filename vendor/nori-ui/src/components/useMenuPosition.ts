import { useLayoutEffect, useState, type RefObject } from 'react';

export interface MenuPosition {
  top: number;
  left: number;
  width: number;
  placement: 'top' | 'bottom';
  ready: boolean;
}

/**
 * Positions a portaled dropdown menu relative to its trigger button in fixed viewport coordinates,
 * flipping above the trigger when there is not enough room below and clamping inside the viewport.
 * Tracks window resize and scroll (capture phase, so scrolling a Modal body repositions the menu too).
 */
export function useMenuPosition(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  menuRef: RefObject<HTMLElement | null>,
  offset = 6,
): MenuPosition {
  const [pos, setPos] = useState<MenuPosition>({ top: 0, left: 0, width: 0, placement: 'bottom', ready: false });

  useLayoutEffect(() => {
    if (!open) {
      setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const measure = () => {
      const anchor = anchorRef.current;
      const menu = menuRef.current;
      if (!anchor || !menu) return;
      const r = anchor.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth || 0;
      const vh = window.innerHeight || document.documentElement.clientHeight || 0;
      const menuW = menu.offsetWidth || r.width;
      const menuH = menu.offsetHeight || 0;

      let placement: 'top' | 'bottom' = 'bottom';
      if (r.bottom + offset + menuH > vh - 8 && r.top > menuH + offset + 8) placement = 'top';

      let top = placement === 'bottom' ? r.bottom + offset : r.top - offset - menuH;
      top = Math.max(8, top);
      let left = Math.min(r.left, vw - menuW - 8);
      left = Math.max(8, left);
      const width = r.width;

      setPos((prev) =>
        prev.ready && prev.top === top && prev.left === left && prev.width === width && prev.placement === placement
          ? prev
          : { top, left, width, placement, ready: true },
      );
    };

    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, anchorRef, menuRef, offset]);

  return pos;
}

/**
 * Closes a portaled listbox on Escape in the capture phase so a parent Modal or Drawer
 * (which listens on document bubble phase) stays open and only the dropdown closes.
 */
export function useListboxEscape(open: boolean, onClose: () => void) {
  useLayoutEffect(() => {
    if (!open) return;
    const onKeyCapture = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [open, onClose]);
}
