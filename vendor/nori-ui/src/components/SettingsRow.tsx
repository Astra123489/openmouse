import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface SettingsRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  /** Control rendered on the right (Switch, Slider, SelectMenu, Button…). */
  control?: ReactNode;
  /** Optional capability badge or other metadata shown under the description. */
  capability?: ReactNode;
  icon?: ReactNode;
  /** Associates the title with a form control id. */
  htmlFor?: string;
  disabled?: boolean;
  /** Stack the control under the text instead of right-aligning it. */
  stacked?: boolean;
}

/**
 * Settings layout row: title + description on the left, control on the right — the OpenMouse-style
 * settings list pattern, with an optional capability badge.
 */
export function SettingsRow({
  title,
  description,
  control,
  capability,
  icon,
  htmlFor,
  disabled,
  stacked,
  className,
  ...rest
}: SettingsRowProps) {
  const titleNode = htmlFor ? (
    <label className="nori-settingsrow__title" htmlFor={htmlFor}>
      {title}
    </label>
  ) : (
    <span className="nori-settingsrow__title">{title}</span>
  );

  return (
    <div
      className={cn(
        'nori-settingsrow',
        stacked && 'nori-settingsrow--stacked',
        disabled && 'nori-settingsrow--disabled',
        className,
      )}
      data-disabled={disabled ? 'true' : undefined}
      aria-disabled={disabled || undefined}
      {...rest}
    >
      <div className="nori-settingsrow__text">
        <div className="nori-settingsrow__heading">
          {icon ? <span className="nori-settingsrow__icon">{icon}</span> : null}
          {titleNode}
        </div>
        {description ? <div className="nori-settingsrow__description">{description}</div> : null}
        {capability ? <div className="nori-settingsrow__capability">{capability}</div> : null}
      </div>
      {control ? <div className="nori-settingsrow__control">{control}</div> : null}
    </div>
  );
}
