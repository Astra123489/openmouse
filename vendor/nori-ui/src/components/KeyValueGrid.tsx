import { useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { IconButton } from './IconButton';
import { CheckIcon, CopyIcon } from './icons';

export interface KeyValueEntry {
  key: string;
  value: ReactNode;
  /** Force monospace for this value regardless of the grid default. */
  mono?: boolean;
  /** Override the grid-wide copyable default for this row. */
  copyable?: boolean;
}

export interface KeyValueGridProps {
  entries: KeyValueEntry[];
  /** Add a copy button to every string/number value. Default false. */
  copyable?: boolean;
  /** Render values in monospace by default (HID reports, descriptors). Default false. */
  monospace?: boolean;
  columns?: 1 | 2;
  emptyText?: string;
  className?: string;
  'aria-label'?: string;
}

/**
 * Label/value grid for raw HID reports, diagnostics and device descriptors, with optional
 * monospace values and per-row clipboard copy.
 */
export function KeyValueGrid({
  entries,
  copyable = false,
  monospace = false,
  columns = 1,
  emptyText = 'No entries',
  className,
  'aria-label': ariaLabel = 'Key value details',
}: KeyValueGridProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copy = async (entry: KeyValueEntry) => {
    const text = typeof entry.value === 'string' || typeof entry.value === 'number' ? String(entry.value) : null;
    if (text === null) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(entry.key);
      setTimeout(() => setCopiedKey((current) => (current === entry.key ? null : current)), 1400);
    } catch {
      // Clipboard unavailable (non-secure origin) — fail quietly.
    }
  };

  if (entries.length === 0) {
    return <div className={cn('nori-kvgrid__empty', className)}>{emptyText}</div>;
  }

  return (
    <dl
      className={cn('nori-kvgrid', columns === 2 && 'nori-kvgrid--two', className)}
      aria-label={ariaLabel}
      data-columns={columns}
    >
      {entries.map((entry) => {
        const canCopy =
          (entry.copyable ?? copyable) &&
          (typeof entry.value === 'string' || typeof entry.value === 'number');
        const isCopied = copiedKey === entry.key;
        return (
          <div className="nori-kvgrid__row" key={entry.key}>
            <dt className="nori-kvgrid__key">{entry.key}</dt>
            <dd className="nori-kvgrid__value-wrap">
              <span
                className={cn(
                  'nori-kvgrid__value',
                  (entry.mono ?? monospace) && 'nori-kvgrid__value--mono',
                )}
              >
                {entry.value}
              </span>
              {canCopy ? (
                <IconButton
                  variant="ghost"
                  size="sm"
                  className="nori-kvgrid__copy"
                  aria-label={isCopied ? `Copied ${entry.key}` : `Copy ${entry.key}`}
                  onClick={() => void copy(entry)}
                >
                  {isCopied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                </IconButton>
              ) : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
