import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Badge, type BadgeTone } from './Badge';
import { Tooltip } from './Tooltip';

export type CapabilityState = 'verified' | 'experimental' | 'read-only' | 'unsupported';

export const CAPABILITY_LABELS: Record<CapabilityState, string> = {
  verified: 'Verified',
  experimental: 'Experimental',
  'read-only': 'Read-only',
  unsupported: 'Unsupported',
};

const CAPABILITY_TONES: Record<CapabilityState, BadgeTone> = {
  verified: 'accent',
  experimental: 'warning',
  'read-only': 'info',
  unsupported: 'neutral',
};

export interface CapabilityBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  state: CapabilityState;
  /** Why the feature is in this state (shown in a tooltip). */
  reason?: ReactNode;
  /** Where the capability claim comes from, e.g. "OpenMouse registry". */
  source?: ReactNode;
  /** Hide the text label and render only the status dot (label stays in aria-label / tooltip). */
  dotOnly?: boolean;
}

/**
 * OpenMouse-style support state per feature: verified / experimental / read-only / unsupported.
 * A tone-coded Badge with an optional Tooltip carrying the reason and provenance.
 */
export const CapabilityBadge = forwardRef<HTMLSpanElement, CapabilityBadgeProps>(function CapabilityBadge(
  { state, reason, source, dotOnly, className, ...rest },
  ref,
) {
  const label = CAPABILITY_LABELS[state];
  const badge = (
    <Badge
      ref={ref}
      tone={CAPABILITY_TONES[state]}
      data-state={state}
      aria-label={dotOnly ? label : undefined}
      className={cn('nori-capbadge', dotOnly && 'nori-capbadge--dot', className)}
      {...rest}
    >
      {dotOnly ? null : (
        <>
          <span className="nori-capbadge__dot" aria-hidden="true" />
          {label}
        </>
      )}
    </Badge>
  );

  if (!reason && !source) return badge;

  const tip = (
    <span className="nori-capbadge__tip">
      {reason ? <span className="nori-capbadge__reason">{reason}</span> : null}
      {source ? <span className="nori-capbadge__source">Source: {source}</span> : null}
    </span>
  );

  return <Tooltip content={tip}>{badge}</Tooltip>;
});
