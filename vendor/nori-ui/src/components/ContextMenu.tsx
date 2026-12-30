import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { MenuEntries, selectableMenuIndices } from './MenuEntries';
import type { DropdownEntry } from './DropdownMenu';

export interface ContextMenuProps {
  /** The region you right-click to open the menu. */
  children: ReactNode;
  items: DropdownEntry[];
  disabled?: boolean;
  className?: string;
}

/** Right-click menu that opens at the pointer and clamps itself inside the window. */
export function ContextMenu({ children, items, disabled, className }: ContextMenuProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = selectableMenuIndices(items);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPos(null);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('scroll', close, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('scroll', close, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [pos]);

  useLayoutEffect(() => {
    if (!pos || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const margin = 8;
    const x = Math.min(pos.x, Math.max(margin, window.innerWidth - rect.width - margin));
    const y = Math.min(pos.y, Math.max(margin, window.innerHeight - rect.height - margin));
    if (x !== pos.x || y !== pos.y) setPos({ x, y });
  }, [pos]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!enabled.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = enabled.indexOf(activeIndex);
      const next =
        e.key === 'ArrowDown'
          ? enabled[(i + 1) % enabled.length]
          : enabled[i <= 0 ? enabled.length - 1 : i - 1];
      setActiveIndex(next);
      itemRefs.current[next]?.focus();
    }
  };

  const openAt = (e: MouseEvent) => {
    if (disabled) return;
    e.preventDefault();
    setActiveIndex(enabled[0] ?? -1);
    setPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div className={className} onContextMenu={openAt}>
      {children}
      {pos
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label="Context menu"
              className="nori-menu nori-context-menu"
              style={{ position: 'fixed', top: pos.y, left: pos.x, margin: 0 }}
              onKeyDown={onKeyDown}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <MenuEntries
                items={items}
                activeIndex={activeIndex}
                onHover={setActiveIndex}
                onSelectItem={(cb) => {
                  setPos(null);
                  cb?.();
                }}
                itemRefs={itemRefs}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
