import { cn } from '../utils/cn';
import { CheckIcon } from './icons';

export interface StepItem {
  label: string;
  description?: string;
}

export interface StepperProps {
  steps: StepItem[];
  /** 0-based index of the active step. Steps before it are shown complete. */
  current: number;
  onStepClick?: (index: number) => void;
  className?: string;
}

/**
 * Equal-column stepper: connector half-lines live in a dedicated top rail around each mark,
 * so every segment has identical length regardless of how long a step label is.
 */
export function Stepper({ steps, current, onStepClick, className }: StepperProps) {
  return (
    <ol className={cn('nori-stepper', className)}>
      {steps.map((step, i) => {
        const done = i < current;
        const active = i === current;
        const first = i === 0;
        const last = i === steps.length - 1;

        const content = (
          <>
            <div className="nori-stepper__rail">
              <span className={cn('nori-stepper__line', !first && i <= current && 'nori-stepper__line--done')} data-invisible={first ? 'true' : undefined} aria-hidden="true" />
              <span className={cn('nori-stepper__mark', (done || active) && 'nori-stepper__mark--accent')}>
                {done ? <CheckIcon size={13} /> : i + 1}
              </span>
              <span className={cn('nori-stepper__line', !last && i < current && 'nori-stepper__line--done')} data-invisible={last ? 'true' : undefined} aria-hidden="true" />
            </div>
            <span className="nori-stepper__text">
              <span className="nori-stepper__label">{step.label}</span>
              {step.description ? <span className="nori-stepper__desc">{step.description}</span> : null}
            </span>
          </>
        );

        return (
          <li key={i} className={cn('nori-stepper__step', active && 'nori-stepper__step--current')} aria-current={active ? 'step' : undefined}>
            {onStepClick ? (
              <button type="button" className="nori-stepper__btn" onClick={() => onStepClick(i)}>
                {content}
              </button>
            ) : (
              <div className="nori-stepper__btn nori-stepper__btn--static">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
