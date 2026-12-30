import { useEffect, useRef, useState, type HTMLAttributes } from 'react';
import { cn } from '../utils/cn';
import { IconButton } from './IconButton';
import { CheckIcon, CopyIcon, TrashIcon } from './icons';

export type LogLevel = 'info' | 'success' | 'warn' | 'error';

export interface LogEntry {
  id?: string | number;
  text: string;
  level?: LogLevel;
  timestamp?: string;
}

export interface LogConsoleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  entries: LogEntry[];
  title?: string;
  autoScroll?: boolean;
  onClear?: () => void;
  showCopy?: boolean;
  height?: number | string;
}

/** Matte terminal/console view with level colours, stick-to-bottom scrolling and copy/clear controls. */
export function LogConsole({
  entries,
  title = 'Console',
  autoScroll = true,
  onClear,
  showCopy = true,
  height = 200,
  className,
  ...rest
}: LogConsoleProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = bodyRef.current;
    if (autoScroll && stickRef.current && el) el.scrollTop = el.scrollHeight;
  }, [entries, autoScroll]);

  const onCopy = async () => {
    const text = entries.map((e) => `${e.timestamp ? `[${e.timestamp}] ` : ''}${e.text}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable (e.g. non-secure origin) — fail quietly without breaking console.
    }
  };

  return (
    <div className={cn('nori-log', className)} {...rest}>
      <div className="nori-log__head">
        <span className="nori-log__title">{title}</span>
        <div className="nori-log__actions">
          {showCopy ? (
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={copied ? 'Copied logs' : 'Copy logs'}
              onClick={() => void onCopy()}
            >
              {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
            </IconButton>
          ) : null}
          {onClear ? (
            <IconButton variant="ghost" size="sm" aria-label="Clear logs" onClick={onClear}>
              <TrashIcon size={13} />
            </IconButton>
          ) : null}
        </div>
      </div>
      <div
        ref={bodyRef}
        role="log"
        className="nori-log__body"
        style={{ height }}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
      >
        {entries.length === 0 ? (
          <div className="nori-log__empty">No output yet.</div>
        ) : (
          entries.map((entry, i) => (
            <div key={entry.id ?? i} className={cn('nori-log__line', `nori-log__line--${entry.level ?? 'info'}`)}>
              {entry.timestamp ? <span className="nori-log__time">{entry.timestamp}</span> : null}
              <span>{entry.text}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
