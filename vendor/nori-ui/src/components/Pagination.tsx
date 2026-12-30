import { cn } from '../utils/cn';
import { IconButton } from './IconButton';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

export interface PaginationProps {
  /** 1-based current page. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  className?: string;
}

function buildPages(page: number, pageCount: number, sibling: number): Array<number | 'gap'> {
  const wanted = new Set<number>([1, pageCount]);
  for (let p = page - sibling; p <= page + sibling; p++) {
    if (p >= 1 && p <= pageCount) wanted.add(p);
  }
  const sorted = Array.from(wanted).filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

export function Pagination({ page, pageCount, onPageChange, siblingCount = 1, className }: PaginationProps) {
  const pages = buildPages(page, pageCount, siblingCount);
  return (
    <nav aria-label="Pagination" className={cn('nori-pagination', className)}>
      <IconButton
        size="sm"
        variant="ghost"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
      >
        <ChevronLeftIcon size={14} />
      </IconButton>
      {pages.map((p, i) =>
        p === 'gap' ? (
          <span key={`gap-${i}`} className="nori-pagination__gap" aria-hidden="true">…</span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            className={cn('nori-pagination__btn', p === page && 'nori-pagination__btn--active')}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <IconButton
        size="sm"
        variant="ghost"
        aria-label="Next page"
        disabled={page >= pageCount}
        onClick={() => onPageChange(Math.min(pageCount, page + 1))}
      >
        <ChevronRightIcon size={14} />
      </IconButton>
    </nav>
  );
}
