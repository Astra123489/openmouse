import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';
import { IconButton } from './IconButton';
import { AlertCircleIcon, CheckCircleIcon, CloseIcon, InfoIcon, WarningIcon } from './icons';

export type ToastTone = 'neutral' | 'accent' | 'info' | 'warning' | 'danger';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  icon?: ReactNode;
  action?: ToastAction;
  onClose?: () => void;
}

export function Toast({ title, description, tone = 'neutral', icon, action, onClose, className, ...rest }: ToastProps) {
  const defaultIcon = (() => {
    switch (tone) {
      case 'accent':
        return <CheckCircleIcon size={16} />;
      case 'info':
        return <InfoIcon size={16} />;
      case 'warning':
        return <WarningIcon size={16} />;
      case 'danger':
        return <AlertCircleIcon size={16} />;
      default:
        return null;
    }
  })();

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('nori-toast', `nori-toast--${tone}`, className)}
      {...rest}
    >
      {(icon || defaultIcon) && <span className="nori-toast__icon">{icon ?? defaultIcon}</span>}
      <div className="nori-toast__body">
        {title ? <div className="nori-toast__title">{title}</div> : null}
        {description ? <div className="nori-toast__desc">{description}</div> : null}
        {action ? (
          <button
            type="button"
            className="nori-toast__action"
            onClick={() => {
              action.onClick();
            }}
          >
            {action.label}
          </button>
        ) : null}
      </div>
      {onClose ? (
        <IconButton variant="ghost" size="sm" aria-label="Dismiss notification" className="nori-toast__close" onClick={onClose}>
          <CloseIcon size={12} />
        </IconButton>
      ) : null}
    </div>
  );
}

export interface ToastOptions {
  title?: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  /** Auto-dismiss after N milliseconds. 0 keeps it open until dismissed. Default 3600. */
  duration?: number;
  action?: ToastAction & { dismissOnClick?: boolean };
}

interface ToastRecord extends ToastOptions {
  id: string;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

export interface ToastProviderProps {
  children: ReactNode;
  /** Maximum toasts visible at once. Default 4. */
  limit?: number;
  /** Default auto-dismiss duration in ms. Default 3600 (0 = sticky). */
  defaultDuration?: number;
}

export function ToastProvider({ children, limit = 4, defaultDuration = 3600 }: ToastProviderProps) {
  const [items, setItems] = useState<ToastRecord[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const counter = useRef(0);

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current.clear();
    setItems([]);
  }, []);

  const schedule = useCallback(
    (id: string, duration: number) => {
      if (duration <= 0) return;
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = `nori-toast-${++counter.current}`;
      const duration = options.duration ?? defaultDuration;
      setItems((prev) => [...prev.slice(-(Math.max(1, limit) - 1)), { ...options, id, duration }]);
      schedule(id, duration);
      return id;
    },
    [defaultDuration, limit, schedule],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((t) => clearTimeout(t));
      map.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast, dismiss, dismissAll }), [toast, dismiss, dismissAll]);

  const pauseTimer = (id: string) => {
    const t = timers.current.get(id);
    if (t) {
      clearTimeout(t);
      timers.current.delete(id);
    }
  };

  const resumeTimer = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item) schedule(id, item.duration ?? defaultDuration);
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined'
        ? createPortal(
            <div className="nori-toast-viewport" aria-live="polite">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="nori-toast-slot"
                  onMouseEnter={() => pauseTimer(item.id)}
                  onMouseLeave={() => resumeTimer(item.id)}
                >
                  <Toast
                    tone={item.tone}
                    title={item.title}
                    description={item.description}
                    action={
                      item.action
                        ? {
                            label: item.action.label,
                            onClick: () => {
                              item.action?.onClick();
                              if (item.action?.dismissOnClick !== false) dismiss(item.id);
                            },
                          }
                        : undefined
                    }
                    onClose={() => dismiss(item.id)}
                  />
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}
