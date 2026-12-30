import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  render?: (row: T, index: number) => ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: string | number;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: keyof T | ((row: T) => string);
  emptyText?: string;
  onRowClick?: (row: T) => void;
  selectedKey?: string;
  compact?: boolean;
  className?: string;
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  emptyText = 'Nothing to show yet',
  onRowClick,
  selectedKey,
  compact,
  className,
}: TableProps<T>) {
  const getKey = (row: T, i: number) => {
    const k = typeof rowKey === 'function' ? rowKey(row) : String(row[rowKey]);
    return k ?? String(i);
  };

  return (
    <div className={cn('nori-table-wrap', className)}>
      <table className={cn('nori-table', compact && 'nori-table--compact')}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                style={{
                  width: col.width,
                  textAlign: col.align ?? 'left',
                }}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="nori-table__empty">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => {
              const key = getKey(row, i);
              const selected = selectedKey !== undefined && selectedKey === key;
              return (
                <tr
                  key={key}
                  aria-selected={selected || undefined}
                  className={cn(selected && 'nori-table__row--selected')}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={{ textAlign: col.align ?? 'left' }}
                    >
                      {col.render ? col.render(row, i) : String((row as Record<string, unknown>)[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
