import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { ACTION_CATEGORY_LABELS, type ActionSummary } from './actions';
import { Badge, Keycap } from './Badge';
import { Button } from './Button';
import { Panel } from './Card';
import { Popover } from './Popover';
import { Tooltip } from './Tooltip';

export interface ButtonMapEntry {
  id: string;
  /** Physical button label reported by the device, e.g. "LMB", "Back", "DPI", "Wheel". */
  label: string;
  /** Visual grouping, e.g. "Primary", "Side", "Wheel". */
  group: string;
  assigned: ActionSummary | null;
  supported: boolean;
  locked?: boolean;
}

export interface ButtonMapGridProps {
  buttons: ButtonMapEntry[];
  shiftLayer?: boolean;
  selectedId?: string;
  /** Number of cells per grid row; also used for ArrowUp / ArrowDown navigation. */
  columns?: number;
  title?: ReactNode;
  onSelectButton?: (button: ButtonMapEntry) => void;
  onReset?: () => void;
  onChangeLayer?: (shiftLayer: boolean) => void;
  /** Editor rendered inside the cell popover — typically an `<ActionPicker />`. */
  renderEditor?: (button: ButtonMapEntry, close: () => void) => ReactNode;
  className?: string;
}

/**
 * Read-only physical button map with click-to-edit cells.
 * Strictly no drag-and-drop and no mouse silhouette: cells are text + Keycap driven, each opens its
 * editor in a Popover, and the grid implements roving-tabindex arrow-key navigation.
 */
export function ButtonMapGrid({
  buttons,
  shiftLayer = false,
  selectedId,
  columns = 4,
  title,
  onSelectButton,
  onReset,
  onChangeLayer,
  renderEditor,
  className,
}: ButtonMapGridProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const safeColumns = Math.max(1, columns);

  const groups = useMemo(() => {
    const map = new Map<string, Array<{ button: ButtonMapEntry; index: number }>>();
    buttons.forEach((button, index) => {
      const key = button.group || 'Buttons';
      const bucket = map.get(key);
      if (bucket) bucket.push({ button, index });
      else map.set(key, [{ button, index }]);
    });
    return Array.from(map.entries());
  }, [buttons]);

  const activeTab = Math.min(focusIndex, Math.max(0, buttons.length - 1));

  const isDisabled = (button: ButtonMapEntry) => !button.supported || Boolean(button.locked);

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    let step = 0;
    if (event.key === 'ArrowRight') {
      next = index + 1;
      step = 1;
    } else if (event.key === 'ArrowLeft') {
      next = index - 1;
      step = -1;
    } else if (event.key === 'ArrowDown') {
      next = index + safeColumns;
      step = safeColumns;
    } else if (event.key === 'ArrowUp') {
      next = index - safeColumns;
      step = -safeColumns;
    } else if (event.key === 'Home') {
      next = 0;
      step = 1;
    } else if (event.key === 'End') {
      next = buttons.length - 1;
      step = -1;
    } else {
      return;
    }
    event.preventDefault();
    if (event.key === 'Home' || event.key === 'End') {
      while (next >= 0 && next < buttons.length && isDisabled(buttons[next])) next += step;
    }
    if (next < 0 || next >= buttons.length) return;
    const target = buttons[next];
    if (!target || isDisabled(target)) return;
    setFocusIndex(next);
    buttonRefs.current[next]?.focus();
  };

  const headerActions = (
    <div className="nori-buttongrid__actions">
      {onChangeLayer ? (
        <div className="nori-buttongrid__layers" role="group" aria-label="Button layer">
          <Button
            size="sm"
            variant={!shiftLayer ? 'primary' : 'secondary'}
            aria-pressed={!shiftLayer}
            onClick={() => {
              if (shiftLayer) onChangeLayer(false);
            }}
          >
            Base
          </Button>
          <Button
            size="sm"
            variant={shiftLayer ? 'primary' : 'secondary'}
            aria-pressed={shiftLayer}
            onClick={() => {
              if (!shiftLayer) onChangeLayer(true);
            }}
          >
            Shift
          </Button>
        </div>
      ) : null}
      {onReset ? (
        <Button size="sm" variant="ghost" onClick={onReset}>
          Reset
        </Button>
      ) : null}
    </div>
  );

  return (
    <Panel
      className={cn('nori-buttongrid', className)}
      data-layer={shiftLayer ? 'shift' : 'base'}
      title={
        <span className="nori-buttongrid__title">
          {title ?? 'Button map'}
          {shiftLayer ? <Badge tone="accent">Shift layer</Badge> : null}
        </span>
      }
      actions={onChangeLayer || onReset ? headerActions : undefined}
    >
      {buttons.length === 0 ? (
        <div className="nori-buttongrid__empty">No buttons were reported for this device.</div>
      ) : (
        <div className="nori-buttongrid__groups">
          {groups.map(([group, entries]) => {
            const groupId = `nori-bmap-${group.replace(/\s+/g, '-').toLowerCase()}`;
            const rows: Array<Array<{ button: ButtonMapEntry; index: number }>> = [];
            for (let i = 0; i < entries.length; i += safeColumns) {
              rows.push(entries.slice(i, i + safeColumns));
            }
            return (
              <div className="nori-buttongrid__group" key={group}>
                <div className="nori-buttongrid__group-label" id={groupId}>
                  {group}
                </div>
                <div
                  role="grid"
                  aria-labelledby={groupId}
                  className="nori-buttongrid__grid"
                  style={{ '--nori-buttongrid-cols': safeColumns } as CSSProperties}
                >
                  {rows.map((row, rowIndex) => (
                    <div role="row" className="nori-buttongrid__row" key={rowIndex}>
                      {row.map(({ button, index }) => {
                        const disabled = isDisabled(button);
                        const open = openId === button.id;
                        const cell = (
                          <button
                            ref={(el) => {
                              buttonRefs.current[index] = el;
                            }}
                            type="button"
                            tabIndex={index === activeTab && !disabled ? 0 : -1}
                            disabled={disabled}
                            aria-label={`${button.label}: ${button.assigned ? button.assigned.label : 'Unassigned'}`}
                            className={cn(
                              'nori-buttongrid__cell',
                              open && 'nori-buttongrid__cell--open',
                              selectedId === button.id && 'nori-buttongrid__cell--selected',
                            )}
                            onClick={() => onSelectButton?.(button)}
                            onKeyDown={(event) => moveFocus(event, index)}
                          >
                            <span className="nori-buttongrid__cell-head">
                              <Keycap tone="neutral">{button.label}</Keycap>
                              {button.locked ? (
                                <Badge tone="neutral">Locked</Badge>
                              ) : !button.supported ? (
                                <Badge tone="neutral">Unsupported</Badge>
                              ) : null}
                            </span>
                            <span className="nori-buttongrid__cell-action">
                              {button.assigned ? button.assigned.label : 'Unassigned'}
                            </span>
                            <span className="nori-buttongrid__cell-cat">
                              {button.assigned ? ACTION_CATEGORY_LABELS[button.assigned.category] : 'No action'}
                            </span>
                          </button>
                        );

                        let content: ReactNode = cell;
                        if (disabled) {
                          content = (
                            <Tooltip
                              content={
                                !button.supported ? 'Not supported by this device' : 'Locked by the active profile'
                              }
                            >
                              {cell}
                            </Tooltip>
                          );
                        } else {
                          content = (
                            <Popover
                              open={open}
                              onOpenChange={(next) => setOpenId(next ? button.id : null)}
                              placement="bottom"
                              align="start"
                              width={300}
                              panelClassName="nori-buttongrid__popover"
                              trigger={cell}
                            >
                              <div className="nori-buttongrid__editor">
                                <div className="nori-buttongrid__editor-head">
                                  <Keycap tone="neutral">{button.label}</Keycap>
                                  <span className="nori-buttongrid__editor-title">
                                    {button.label} · {button.group}
                                  </span>
                                </div>
                                {renderEditor ? (
                                  renderEditor(button, () => setOpenId(null))
                                ) : (
                                  <>
                                    <div className="nori-buttongrid__editor-summary">
                                      <span className="nori-buttongrid__editor-action">
                                        {button.assigned ? button.assigned.label : 'Unassigned'}
                                      </span>
                                      {button.assigned ? (
                                        <Badge tone="neutral">{ACTION_CATEGORY_LABELS[button.assigned.category]}</Badge>
                                      ) : null}
                                    </div>
                                    <p className="nori-buttongrid__editor-hint">
                                      Pass <code>renderEditor</code> to embed an ActionPicker for this button.
                                    </p>
                                  </>
                                )}
                              </div>
                            </Popover>
                          );
                        }

                        return (
                          <div role="gridcell" key={button.id} className="nori-buttongrid__cellwrap">
                            {content}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
