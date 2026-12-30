import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  forwardRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';
import { mergeRefs } from '../utils/mergeRefs';
import { Field, type InputProps } from './Input';
import { CheckIcon, ChevronDownIcon } from './icons';
import { useListboxEscape, useMenuPosition } from './useMenuPosition';

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: InputProps['label'];
  hint?: InputProps['hint'];
  error?: InputProps['error'];
}

interface ParsedOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Flattens <option> children (including inside fragments or <optgroup>) into option records. */
function extractOptions(children: ReactNode): ParsedOption[] {
  const out: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>;
    if (child.type === 'option') {
      const raw = el.props.value !== undefined ? el.props.value : textOf(el.props.children);
      out.push({ value: String(raw), label: el.props.children, disabled: el.props.disabled });
    } else if (el.props.children) {
      out.push(...extractOptions(el.props.children));
    }
  });
  return out;
}

const nativeSelectValueSetter =
  typeof window !== 'undefined' ? Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set : undefined;

/**
 * Nori select: raised matte button trigger with ring + ledge, and a portaled dark listbox whose
 * selected row carries the leaf-green tint fill. Never opens the operating system's native popup,
 * and never gets clipped by a Modal's overflow because the menu portals to document.body.
 * Keeps native <option> children, controlled/uncontrolled value and onChange(e.target.value) API
 * via a visually hidden native <select> used for form submission and change events.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    hint,
    error,
    className,
    id,
    children,
    value,
    defaultValue,
    disabled,
    'aria-invalid': ariaInvalid,
    'aria-label': ariaLabel,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const menuId = `${selectId}-menu`;
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const localSelectRef = useRef<HTMLSelectElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(undefined);

  const options = useMemo(() => extractOptions(children), [children]);
  const isControlled = value !== undefined;
  const selectedValue = isControlled
    ? String(value)
    : (uncontrolledValue ?? (defaultValue !== undefined ? String(defaultValue) : (options[0]?.value ?? '')));
  const selected = options.find((o) => o.value === selectedValue);

  const pos = useMenuPosition(open, triggerRef, menuRef, 6);

  useListboxEscape(
    open,
    useCallback(() => {
      setOpen(false);
      triggerRef.current?.focus();
    }, []),
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const selIdx = options.findIndex((o) => o.value === selectedValue);
    const firstEnabled = options.findIndex((o) => !o.disabled);
    setActiveIndex(selIdx >= 0 ? selIdx : firstEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const el = menuRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, open]);

  const stepActive = (dir: 1 | -1) => {
    if (options.length === 0) return;
    let idx = activeIndex;
    for (let i = 0; i < options.length; i++) {
      idx = (idx + dir + options.length) % options.length;
      if (!options[idx]?.disabled) {
        setActiveIndex(idx);
        return;
      }
    }
  };

  const choose = (option: ParsedOption | undefined) => {
    if (!option || option.disabled) return;
    const native = localSelectRef.current;
    if (native) {
      if (nativeSelectValueSetter) nativeSelectValueSetter.call(native, option.value);
      else native.value = option.value;
      native.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (!isControlled) setUncontrolledValue(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepActive(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = options.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (e.key === 'End') {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i]?.disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(options[activeIndex]);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const control = (
    <div ref={rootRef} className="nori-select-wrap">
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${menuId}-opt-${activeIndex}` : undefined}
        aria-invalid={error ? true : ariaInvalid}
        className={cn('nori-select', className)}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={cn('nori-select__label', !selected && 'nori-select__label--placeholder')}>
          {selected ? selected.label : (ariaLabel ?? '')}
        </span>
        <span className={cn('nori-select-wrap__chevron', open && 'nori-select-wrap__chevron--open')} aria-hidden="true">
          <ChevronDownIcon size={14} />
        </span>
      </button>

      <select
        ref={mergeRefs(localSelectRef, ref)}
        {...rest}
        value={value}
        defaultValue={value !== undefined ? undefined : defaultValue}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="nori-select-native"
      >
        {children}
      </select>
    </div>
  );

  const menu =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="listbox"
            aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
            className="nori-select-menu"
            data-placement={pos.placement}
            style={{
              top: pos.top,
              left: pos.left,
              right: 'auto',
              minWidth: pos.width || undefined,
              visibility: pos.ready ? 'visible' : 'hidden',
            }}
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((option, index) => {
              const isSelected = option.value === selectedValue;
              const isActive = index === activeIndex;
              return (
                <button
                  key={`${option.value}-${index}`}
                  id={`${menuId}-opt-${index}`}
                  data-index={index}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={-1}
                  disabled={option.disabled}
                  className={cn(
                    'nori-select-option',
                    isSelected && 'nori-select-option--selected',
                    isActive && 'nori-select-option--active',
                  )}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(option)}
                >
                  <span className="nori-select-option__label">{option.label}</span>
                  {isSelected ? <CheckIcon size={14} className="nori-select-option__check" /> : null}
                </button>
              );
            })}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {label || hint || error ? (
        <Field label={label} hint={hint} error={error} htmlFor={selectId}>
          {control}
        </Field>
      ) : (
        control
      )}
      {menu}
    </>
  );
});
