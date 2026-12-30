import { Select as NoriSelect } from "nori-ui";

interface Option<T extends string> {
  value: T;
  label: string;
  meta?: string;
  badge?: string;
  disabled?: boolean;
  title?: string;
}

interface SelectProps<T extends string> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
}

/**
 * App-level dropdown backed by Nori UI's portaled Select. Keeps the original option shape
 * ({ value, label, meta, badge, disabled }) and folds meta/badge into the visible option text.
 */
export function Select<T extends string>({ value, options, onChange, ariaLabel }: SelectProps<T>) {
  return (
    <NoriSelect
      className="app-select"
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
    >
      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          title={option.title}
        >
          {option.badge ? `[${option.badge}] ` : ""}
          {option.label}
          {option.meta ? ` · ${option.meta}` : ""}
        </option>
      ))}
    </NoriSelect>
  );
}
