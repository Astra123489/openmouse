import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface ScrollAreaProps {
  children: ReactNode;
  className?: string;
  height?: number | string;
  maxHeight?: number | string;
}

/**
 * Overlay scrollbar container: content uses full width (no scrollbar gutter) and a floating thumb
 * fades in while the pointer is over the area or it is scrolling, then fades back out.
 */
export function ScrollArea({ children, className, height, maxHeight }: ScrollAreaProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ height: 0, top: 0, visibleOverflow: false });
  const [shown, setShown] = useState(false);
  const hoverRef = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 1 || clientHeight <= 0) {
      setThumb({ height: 0, top: 0, visibleOverflow: false });
      return;
    }
    const trackH = clientHeight - 6;
    const h = Math.max(24, (clientHeight / scrollHeight) * trackH);
    const maxScroll = scrollHeight - clientHeight;
    const top = 3 + (maxScroll > 0 ? (scrollTop / maxScroll) * (trackH - h) : 0);
    setThumb({ height: h, top, visibleOverflow: true });
  }, []);

  useEffect(() => {
    update();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(update);
    obs.observe(el);
    Array.from(el.children).forEach((child) => obs.observe(child));
    return () => obs.disconnect();
  }, [update]);

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  const flash = () => {
    update();
    setShown(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (!hoverRef.current) setShown(false);
    }, 800);
  };

  return (
    <div
      className={cn('nori-scrollarea', className)}
      style={{ height, maxHeight: height !== undefined ? maxHeight : undefined }}
      onPointerEnter={() => {
        hoverRef.current = true;
        update();
        setShown(true);
      }}
      onPointerLeave={() => {
        hoverRef.current = false;
        setShown(false);
      }}
    >
      <div
        ref={viewportRef}
        tabIndex={0}
        className="nori-scrollarea__viewport"
        style={{
          height: height !== undefined ? '100%' : undefined,
          maxHeight: height === undefined ? maxHeight : undefined,
        }}
        onScroll={flash}
      >
        {children}
      </div>
      {thumb.visibleOverflow ? (
        <div
          aria-hidden="true"
          className="nori-scrollarea__thumb"
          data-visible={shown ? 'true' : 'false'}
          style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
        />
      ) : null}
    </div>
  );
}
