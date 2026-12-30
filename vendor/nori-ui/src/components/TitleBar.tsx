import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { CloseIcon, MinimizeIcon, SquareIcon } from './icons';

export interface TitleBarProps {
  title?: ReactNode;
  version?: string;
  icon?: ReactNode;
  children?: ReactNode;
  right?: ReactNode;
  onMinimize?: () => void;
  onToggleMaximize?: () => void;
  onClose?: () => void;
  className?: string;
}

/**
 * Frameless window titlebar for Tauri / Electron apps. Carries `data-tauri-drag-region` on the
 * non-interactive regions, so Tauri windows drag out of the box while buttons stay clickable.
 */
export function TitleBar({
  title,
  version,
  icon,
  children,
  right,
  onMinimize,
  onToggleMaximize,
  onClose,
  className,
}: TitleBarProps) {
  return (
    <header className={cn('nori-titlebar', className)} data-tauri-drag-region>
      <div className="nori-titlebar__brand" data-tauri-drag-region onDoubleClick={onToggleMaximize}>
        {icon ? <span className="nori-titlebar__icon">{icon}</span> : null}
        {title ? <span className="nori-titlebar__title" data-tauri-drag-region>{title}</span> : null}
        {version ? <span className="nori-titlebar__version" data-tauri-drag-region>v{version}</span> : null}
      </div>
      {children ? <div className="nori-titlebar__center" data-tauri-drag-region>{children}</div> : null}
      <div className="nori-titlebar__actions">
        {right}
        {onMinimize ? (
          <button type="button" aria-label="Minimize window" className="nori-titlebar__btn" onClick={onMinimize}>
            <MinimizeIcon size={13} />
          </button>
        ) : null}
        {onToggleMaximize ? (
          <button type="button" aria-label="Toggle maximize window" className="nori-titlebar__btn" onClick={onToggleMaximize}>
            <SquareIcon size={11} />
          </button>
        ) : null}
        {onClose ? (
          <button type="button" aria-label="Close window" className="nori-titlebar__btn nori-titlebar__btn--close" onClick={onClose}>
            <CloseIcon size={13} />
          </button>
        ) : null}
      </div>
    </header>
  );
}
