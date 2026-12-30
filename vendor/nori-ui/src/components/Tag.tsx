import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';
import type { BadgeTone } from './Badge';
import { CloseIcon } from './icons';

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'onRemove'> {
  tone?: BadgeTone;
  icon?: ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
  size?: 'sm' | 'md';
}

/** Label/tag pill with an optional × remove button (for filter tags, genres, classes). */
export function Tag({ tone = 'neutral', icon, onRemove, removeLabel, size = 'md', className, children, ...rest }: TagProps) {
  return (
    <span className={cn('nori-tag', `nori-tag--${tone}`, size !== 'md' && `nori-tag--sm`, className)} {...rest}>
      {icon ? <span className="nori-tag__icon">{icon}</span> : null}
      <span>{children}</span>
      {onRemove ? (
        <button
          type="button"
          className="nori-tag__remove"
          aria-label={removeLabel ?? `Remove ${typeof children === 'string' ? children : 'tag'}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <CloseIcon size={10} />
        </button>
      ) : null}
    </span>
  );
}
