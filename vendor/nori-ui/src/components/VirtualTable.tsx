import { useMemo, useState, type CSSProperties, type UIEvent } from 'react';
import { cn } from '../utils/cn';
import type { TableColumn } from './Table';

export interface VirtualTableProps<T> {
  rows: T[];
  columns: TableColumn<T>[];
  rowKey: keyof T | ((row: T) => string);
  /** Fixed row height in pixels. Default 36. */
  rowHeight?: number;
  /** Viewport height in pixels. Default 320. */
  height?: number;
  onRowClick?: (row: T) => void;
  selectedKey?: string;
  /** Extra rows rendered above and below the viewport. Default 4. */
  overscan?: number;
  emptyText?: string;
  className?: string;
  'aria-label'?: string;
}

function columnTemplate<T>(columns: TableColumn<T>[]): string {
  return columns
    .map((column) => {
      if (column.width === undefined) return 'minmax(0, 1fr)';
      return typeof column.width === 'number' ? `${column.width}px` : column.width;
    })
    .join(' ');
}

/**
 * Windowed table for very large registries (400+ devices). Only the visible slice of rows is mounted;
 * the header stays fixed and rows keep table semantics via ARIA roles.
 */
export function VirtualTable<T>({
  rows,
  columns,
  rowKey,
  rowHeight = 36,
  height = 320,
  onRowClick,
  selectedKey,
  overscan = 4,
  emptyText = 'Nothing to show yet',
  className,
  'aria-label': ariaLabel = 'Virtual table',
}: VirtualTableProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const template = useMemo(() => columnTemplate(columns), [columns]);
  const safeRowHeight = Math.max(1, rowHeight);

  const getKey = (row: T, index: number) => {
    const key = typeof rowKey === 'function' ? rowKey(row) : String((row as Record<string, unknown>)[String(rowKey)] ?? '');
    return key || String(index);
  };

  const start = Math.max(0, Math.floor(scrollTop / safeRowHeight) - overscan);
  const end = Math.min(rows.length, Math.ceil((scrollTop + height) / safeRowHeight) + overscan);

  const visible: Array<{ row: T; index: number }> = [];
  for (let index = start; index < end; index += 1) {
    visible.push({ row: rows[index], index });
  }

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop);
  };

  return (
    <div
      className={cn('nori-vtable', className)}
      role="table"
      aria-label={ariaLabel}
      aria-rowcount={rows.length + 1}
      aria-colcount={columns.length}
    >
      <div className="nori-vtable__head" role="row" style={{ gridTemplateColumns: template } as CSSProperties}>
        {columns.map((column) => (
          <div
            key={column.key}
            role="columnheader"
            className="nori-vtable__cell nori-vtable__cell--head"
            style={{ textAlign: column.align ?? 'left' }}
          >
            {column.header}
          </div>
        ))}
      </div>

      <div
        className="nori-vtable__body"
        role="rowgroup"
        style={{ height }}
        onScroll={onScroll}
        data-testid="nori-vtable-body"
      >
        {rows.length === 0 ? (
          <div className="nori-vtable__empty" role="row">
            <div role="cell">{emptyText}</div>
          </div>
        ) : (
          <div className="nori-vtable__spacer" style={{ height: rows.length * safeRowHeight }}>
            {visible.map(({ row, index }) => {
              const key = getKey(row, index);
              const selected = selectedKey !== undefined && selectedKey === key;
              return (
                <div
                  key={key}
                  role="row"
                  aria-rowindex={index + 2}
                  aria-selected={selected || undefined}
                  data-row-index={index}
                  className={cn(
                    'nori-vtable__row',
                    selected && 'nori-vtable__row--selected',
                    onRowClick && 'nori-vtable__row--clickable',
                  )}
                  style={{
                    position: 'absolute',
                    top: index * safeRowHeight,
                    height: safeRowHeight,
                    gridTemplateColumns: template,
                  } as CSSProperties}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((column) => (
                    <div
                      key={column.key}
                      role="cell"
                      className="nori-vtable__cell"
                      style={{ textAlign: column.align ?? 'left' }}
                    >
                      {column.render
                        ? column.render(row, index)
                        : String((row as Record<string, unknown>)[column.key] ?? '')}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
