import { useMemo, useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import {
  ACTION_CATEGORIES,
  ACTION_CATEGORY_LABELS,
  ACTION_PRESETS,
  humanizeActionValue,
  type Action,
  type ActionCategory,
  type ActionPickerChoice,
  type ActionPickerOptions,
} from './actions';
import { Badge } from './Badge';
import { Input } from './Input';
import { KeyCombo } from './KeyCombo';
import { SelectMenu } from './SelectMenu';
import { ShortcutRecorder } from './ShortcutRecorder';
import { SearchIcon } from './icons';

export interface ActionPickerProps extends ActionPickerOptions {
  value?: Action | null;
  onChange: (action: Action | null) => void;
  disabled?: boolean;
  /** Shows a search field that filters presets, macros, scripts, profiles and common combos. */
  searchable?: boolean;
  className?: string;
  'aria-label'?: string;
}

const COMMON_COMBOS: Array<{ label: string; combo: string }> = [
  { label: 'Copy', combo: 'Ctrl+C' },
  { label: 'Paste', combo: 'Ctrl+V' },
  { label: 'Cut', combo: 'Ctrl+X' },
  { label: 'Undo', combo: 'Ctrl+Z' },
  { label: 'Redo', combo: 'Ctrl+Y' },
  { label: 'Save', combo: 'Ctrl+S' },
  { label: 'Select all', combo: 'Ctrl+A' },
];

const PRESET_CATEGORIES: ActionCategory[] = ['mouse', 'media', 'system', 'scroll', 'wheel', 'disable'];
const LIST_CATEGORIES: ActionCategory[] = ['macro', 'script', 'profile'];

interface SearchHit {
  category: ActionCategory;
  value: string;
  label: string;
  display: string;
}

function makeAction(
  category: ActionCategory,
  raw: string,
  choices: Record<'macro' | 'script' | 'profile', ActionPickerChoice[]>,
): Action | null {
  if (category === 'disable') return { category, value: 'none', label: 'Disabled' };
  if (!raw.trim()) return null;
  if (category === 'key' || category === 'combo') {
    return { category, value: raw, label: raw };
  }
  if (category === 'text') return { category, value: raw, label: raw };
  if (category === 'launch') return { category, value: raw, label: raw };
  if (category === 'macro' || category === 'script' || category === 'profile') {
    const choice = choices[category].find((c) => c.id === raw);
    return { category, value: raw, label: choice?.label ?? raw };
  }
  return { category, value: raw, label: humanizeActionValue(raw) };
}

/**
 * Categorised action selector shared by button maps, macros, wheel segments and profile actions.
 * Searchable; captures key chords through ShortcutRecorder; unsupported categories stay visible,
 * disabled, and explain why in a tooltip.
 */
export function ActionPicker({
  value,
  onChange,
  categories = ACTION_CATEGORIES,
  macros = [],
  scripts = [],
  profiles = [],
  unsupported,
  disabled,
  searchable = true,
  className,
  'aria-label': ariaLabel,
}: ActionPickerProps) {
  const [query, setQuery] = useState('');
  const [chosenCategory, setChosenCategory] = useState<ActionCategory | null>(null);
  const choices = useMemo(() => ({ macro: macros, script: scripts, profile: profiles }), [macros, scripts, profiles]);

  const available = useMemo(
    () => categories.filter((c) => !unsupported?.[c]),
    [categories, unsupported],
  );

  const fallbackCategory = available[0] ?? categories[0] ?? 'combo';
  const activeCategory: ActionCategory =
    value?.category ?? (chosenCategory && categories.includes(chosenCategory) ? chosenCategory : fallbackCategory);

  const activeBlocked = Boolean(unsupported?.[activeCategory]) && value?.category !== activeCategory;
  const currentValue = value && value.category === activeCategory ? value.value : '';

  const categoryMeta = (cat: ActionCategory): string => {
    if (cat === 'key' || cat === 'combo') return 'Record a key or chord';
    if (cat === 'text') return 'Type literal text';
    if (cat === 'launch') return 'App path or URL';
    if (cat === 'macro') return `${macros.length} macro${macros.length === 1 ? '' : 's'}`;
    if (cat === 'script') return `${scripts.length} script${scripts.length === 1 ? '' : 's'}`;
    if (cat === 'profile') return `${profiles.length} profile${profiles.length === 1 ? '' : 's'}`;
    return `${ACTION_PRESETS[cat]?.length ?? 0} presets`;
  };

  const categoryOptions = categories.map((cat) => {
    const reason = unsupported?.[cat];
    return {
      value: cat,
      label: ACTION_CATEGORY_LABELS[cat],
      meta: reason ?? categoryMeta(cat),
      disabled: Boolean(reason),
      badge: reason ? <Badge tone="neutral">Unavailable</Badge> : undefined,
    };
  });

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const all: SearchHit[] = [];
    for (const cat of available) {
      if (PRESET_CATEGORIES.includes(cat)) {
        for (const token of ACTION_PRESETS[cat] ?? []) {
          const display = cat === 'disable' ? 'Disabled (do nothing)' : humanizeActionValue(token);
          all.push({ category: cat, value: token, label: display, display });
        }
      }
      if ((cat === 'key' || cat === 'combo') && COMMON_COMBOS.length) {
        for (const item of COMMON_COMBOS) {
          all.push({ category: cat, value: item.combo, label: item.combo, display: `${item.label} · ${item.combo}` });
        }
      }
      if (cat === 'macro' || cat === 'script' || cat === 'profile') {
        for (const choice of choices[cat]) {
          all.push({ category: cat, value: choice.id, label: choice.label, display: choice.label });
        }
      }
    }
    const seen = new Set<string>();
    return all
      .filter((hit) => {
        const key = `${hit.category}:${hit.value}`;
        if (seen.has(key)) return false;
        seen.add(key);
        const haystack = `${hit.display} ${hit.label} ${hit.value} ${ACTION_CATEGORY_LABELS[hit.category]}`.toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 24);
  }, [query, available, choices]);

  const emit = (category: ActionCategory, raw: string) => {
    onChange(makeAction(category, raw, choices));
  };

  const chooseCategory = (cat: ActionCategory) => {
    setChosenCategory(cat);
    if (cat === 'disable') {
      emit('disable', 'none');
      return;
    }
    if (value?.category === cat) return;
    emit(cat, '');
  };

  let editor: ReactNode;
  if (activeBlocked) {
    editor = (
      <div className="nori-actionpicker__blocked" role="note">
        {unsupported?.[activeCategory]}
      </div>
    );
  } else if (activeCategory === 'key' || activeCategory === 'combo') {
    editor = (
      <div className="nori-actionpicker__editor">
        <ShortcutRecorder
          label={activeCategory === 'key' ? 'Key' : 'Key combo'}
          value={currentValue}
          disabled={disabled}
          allowClear
          onChange={(combo) => {
            if (!combo) {
              onChange(null);
              return;
            }
            const nextCategory: ActionCategory = activeCategory === 'key' && combo.includes('+') ? 'combo' : activeCategory;
            onChange({ category: nextCategory, value: combo, label: combo });
          }}
        />
        {currentValue ? (
          <div className="nori-actionpicker__preview">
            <span className="nori-actionpicker__preview-label">Captured</span>
            <KeyCombo keys={currentValue} />
          </div>
        ) : null}
      </div>
    );
  } else if (activeCategory === 'text' || activeCategory === 'launch') {
    const isText = activeCategory === 'text';
    editor = (
      <div className="nori-actionpicker__editor">
        <Input
          label={isText ? 'Text to type' : 'Application or URL'}
          placeholder={isText ? 'Hello from Nori' : 'notepad.exe or https://example.com'}
          value={currentValue}
          disabled={disabled}
          onChange={(e) => emit(activeCategory, e.target.value)}
        />
      </div>
    );
  } else if (LIST_CATEGORIES.includes(activeCategory)) {
    const list = choices[activeCategory as 'macro' | 'script' | 'profile'];
    editor =
      list.length === 0 ? (
        <div className="nori-actionpicker__empty">
          No {ACTION_CATEGORY_LABELS[activeCategory].toLowerCase()}s defined yet.
        </div>
      ) : (
        <div className="nori-actionpicker__editor">
          <SelectMenu
            options={list.map((c) => ({ value: c.id, label: c.label, meta: c.meta }))}
            value={currentValue || undefined}
            onChange={(id) => emit(activeCategory, id)}
            placeholder={`Choose ${ACTION_CATEGORY_LABELS[activeCategory].toLowerCase()}…`}
            aria-label={ACTION_CATEGORY_LABELS[activeCategory]}
            disabled={disabled}
          />
        </div>
      );
  } else {
    const presets = ACTION_PRESETS[activeCategory] ?? [];
    editor = (
      <div className="nori-actionpicker__editor">
        <SelectMenu
          options={presets.map((token) => ({
            value: token,
            label: activeCategory === 'disable' ? 'Disabled (do nothing)' : humanizeActionValue(token),
          }))}
          value={currentValue || undefined}
          onChange={(token) => emit(activeCategory, token)}
          placeholder={`Choose ${ACTION_CATEGORY_LABELS[activeCategory].toLowerCase()}…`}
          aria-label={ACTION_CATEGORY_LABELS[activeCategory]}
          disabled={disabled}
        />
      </div>
    );
  }

  const categorySelect = (
    <SelectMenu
      options={categoryOptions}
      value={activeCategory}
      onChange={chooseCategory}
      disabled={disabled}
      aria-label="Action category"
      placeholder="Choose category"
    />
  );

  return (
    <div
      className={cn('nori-actionpicker', className)}
      role="group"
      aria-label={ariaLabel ?? 'Action picker'}
      data-disabled={disabled ? 'true' : undefined}
      data-category={activeCategory}
    >
      {searchable ? (
        <div className="nori-actionpicker__search">
          <Input
            aria-label="Search actions"
            placeholder="Search actions…"
            leftIcon={<SearchIcon size={13} />}
            value={query}
            disabled={disabled}
            clearable
            onClear={() => setQuery('')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      ) : null}

      {query.trim() ? (
        <div className="nori-actionpicker__results" role="listbox" aria-label="Action search results">
          {hits.length === 0 ? (
            <div className="nori-actionpicker__empty">No actions match “{query.trim()}”.</div>
          ) : (
            hits.map((hit) => {
              const selected = value?.category === hit.category && value?.value === hit.value;
              return (
                <button
                  key={`${hit.category}:${hit.value}`}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={cn('nori-actionpicker__result', selected && 'nori-actionpicker__result--selected')}
                  onClick={() => {
                    emit(hit.category, hit.value);
                    setQuery('');
                  }}
                >
                  <span className="nori-actionpicker__result-label">{hit.display}</span>
                  <span className="nori-actionpicker__result-cat">{ACTION_CATEGORY_LABELS[hit.category]}</span>
                </button>
              );
            })
          )}
        </div>
      ) : null}

      <div className="nori-actionpicker__row">
        <span className="nori-actionpicker__field-label">Category</span>
        {categorySelect}
      </div>

      {editor}

      <div className="nori-actionpicker__current" aria-live="polite">
        <span className="nori-actionpicker__current-label">Current</span>
        {value ? (
          <>
            <Badge tone="neutral">{ACTION_CATEGORY_LABELS[value.category]}</Badge>
            <span className="nori-actionpicker__current-value">
              {value.label ?? humanizeActionValue(value.value)}
            </span>
          </>
        ) : (
          <span className="nori-actionpicker__current-empty">Nothing assigned</span>
        )}
      </div>
    </div>
  );
}
