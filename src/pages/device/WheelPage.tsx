import { useRef, useState } from "react";
import { ChevronRight, GripVertical, Plus, Trash2 } from "lucide-react";
import { FeaturePanel } from "../../components/FeaturePanel";
import { Select } from "../../components/Select";
import { WheelActionPicker } from "../../components/WheelActionPicker";
import { WheelPreview } from "../../components/WheelPreview";
import { actionLabel } from "../../lib/actions";
import {
  emptyWheelSlice,
  MAX_WHEEL_SLICES,
  MIN_WHEEL_SLICES,
  newWheelId,
} from "../../lib/defaults";
import type {
  Action,
  WheelSlice,
  WheelSliceKind,
  WheelWing,
} from "../../lib/types";
import { useAppStore } from "../../store/useAppStore";
import "../../styles/wheel.css";

type PickerTarget =
  | { type: "slice" }
  | { type: "wing"; index: number }
  | { type: "new-wing" }
  | null;

function placeholderAction(): Action {
  return { type: "none" };
}

function newWing(action: Action, label: string): WheelWing {
  return { id: newWheelId(), label, action };
}

function sliceTypeLabel(kind: WheelSliceKind): string {
  if (kind.type === "command") return "COMMAND";
  if (kind.type === "category") return "CATEGORY";
  return "EMPTY";
}

export function WheelPage() {
  const config = useAppStore((state) => state.config);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const snapshot = useAppStore((state) => state.snapshot);
  const updateWheel = useAppStore((state) => state.updateWheel);
  const queueActionOnDevice = useAppStore((state) => state.queueActionOnDevice);
  const notify = useAppStore((state) => state.notify);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [picker, setPicker] = useState<PickerTarget>(null);
  const [sliceDrop, setSliceDrop] = useState<number | null>(null);
  const [wingDrop, setWingDrop] = useState<number | null>(null);
  const sliceDrag = useRef<number | null>(null);
  const wingDrag = useRef<number | null>(null);

  const profile =
    config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const wheel = profile.wheel;
  const selected = wheel.slices[selectedIndex] ?? wheel.slices[0];
  const kind = selected.kind;
  const device =
    snapshot.devices.find((entry) => entry.id === snapshot.active_device_id) ??
    snapshot.devices[0];
  const wheelBindings = [
    ...Object.entries(profile.assignments.default_layer)
      .filter(([, action]) => action.type === "wheel")
      .map(([control]) => ({ control, shift: false })),
    ...Object.entries(profile.assignments.shift_layer)
      .filter(([, action]) => action.type === "wheel")
      .map(([control]) => ({ control, shift: true })),
  ].map((binding) => ({
    ...binding,
    key: `${binding.shift ? "shift" : "default"}:${binding.control}`,
    label:
      device?.controls.find((control) => control.id === binding.control)?.label ??
      binding.control,
  }));

  const labelFor = (slice: WheelSlice) => slice.label;

  const capacity = wheel.slices.length;
  const capacityOptions = Array.from(
    { length: MAX_WHEEL_SLICES - MIN_WHEEL_SLICES + 1 },
    (_, index) => MIN_WHEEL_SLICES + index,
  ).map((count) => {
    const allowed =
      count >= capacity ||
      wheel.slices.slice(count).every((slice) => slice.kind.type === "empty");
    const angle = 360 / count;
    return {
      value: String(count),
      label: `${count} Slices${count === MAX_WHEEL_SLICES ? " (Full Ring)" : ""}`,
      meta: `${Number.isInteger(angle) ? angle : angle.toFixed(1)}° each`,
      badge: count === MAX_WHEEL_SLICES ? "MAX" : undefined,
      disabled: !allowed,
      title: allowed
        ? undefined
        : `Clear slices ${count + 1}–${capacity} first`,
    };
  });

  const setCapacity = (value: string) => {
    const next = Number(value);
    if (!Number.isInteger(next) || next === capacity) return;
    if (next < capacity) {
      if (!wheel.slices.slice(next).every((slice) => slice.kind.type === "empty")) {
        return;
      }
      updateWheel((wheelSettings) => {
        wheelSettings.slices = wheelSettings.slices.slice(0, next);
      });
      setSelectedIndex((index) => Math.min(index, next - 1));
      return;
    }
    updateWheel((wheelSettings) => {
      while (wheelSettings.slices.length < next) {
        wheelSettings.slices.push(emptyWheelSlice());
      }
    });
  };

  const updateSelected = (update: (slice: WheelSlice) => void) => {
    updateWheel((next) => {
      const slice = next.slices[selectedIndex];
      if (slice) update(slice);
    });
  };

  const setClassification = (type: WheelSliceKind["type"]) => {
    updateSelected((slice) => {
      if (type === "empty") {
        slice.kind = { type: "empty" };
        slice.label = "";
        return;
      }
      if (type === "command") {
        if (slice.kind.type !== "command") {
          slice.kind = { type: "command", action: placeholderAction() };
        }
        return;
      }
      if (slice.kind.type !== "category") {
        slice.kind = {
          type: "category",
          commands: [
            newWing(placeholderAction(), ""),
            newWing(placeholderAction(), ""),
          ],
        };
      }
    });
  };

  const updateCategory = (update: (commands: WheelWing[]) => void) => {
    updateSelected((slice) => {
      if (slice.kind.type === "category") update(slice.kind.commands);
    });
  };

  const applyPicked = (action: Action, label: string) => {
    if (!picker) return;
    if (picker.type === "slice") {
      updateSelected((slice) => {
        slice.kind = { type: "command", action };
        if (!slice.label.trim()) slice.label = label;
      });
      return;
    }
    if (picker.type === "wing") {
      const index = picker.index;
      updateCategory((commands) => {
        const wing = commands[index];
        if (!wing) return;
        wing.action = action;
        if (!wing.label.trim()) wing.label = label;
      });
      return;
    }
    updateCategory((commands) => {
      if (commands.length < 16) commands.push(newWing(action, label));
    });
  };

  const addWing = () => setPicker({ type: "new-wing" });

  const moveSlice = (from: number, to: number) => {
    if (from === to) return;
    updateWheel((next) => {
      const [moved] = next.slices.splice(from, 1);
      if (moved) next.slices.splice(to, 0, moved);
    });
    setSelectedIndex(to);
  };

  const moveWing = (from: number, to: number) => {
    if (from === to) return;
    updateCategory((commands) => {
      const [moved] = commands.splice(from, 1);
      if (moved) commands.splice(to, 0, moved);
    });
  };

  const removeWing = (index: number) => {
    if (kind.type !== "category") return;
    if (kind.commands.length > 2) {
      updateCategory((commands) => {
        commands.splice(index, 1);
      });
      return;
    }

    // A fan needs two commands, so clearing one of the last two promotes the
    // other to a direct slice instead of leaving an unreachable command.
    const remaining = kind.commands[index === 0 ? 1 : 0];
    if (!remaining) return;
    updateSelected((slice) => {
      slice.kind = { type: "command", action: structuredClone(remaining.action) };
      slice.label = remaining.label || slice.label;
    });
    notify("Category converted to a command");
  };

  const clearSlice = () => {
    updateSelected((slice) => {
      slice.kind = { type: "empty" };
      slice.label = "";
    });
  };

  const actionFor = (slice: WheelSlice): Action | null =>
    slice.kind.type === "command" ? slice.kind.action : null;

  return (
    <div className="wheel-page">
      <FeaturePanel title="Macro Wheel">
        <div className="wheel-panel">
          <div className="wheel-panel-scroll">
            <p className="panel-description">
              Hold a button assigned to Macro Wheel, aim at a slice, then release. Releasing
              in the middle or right-clicking cancels.
            </p>

          <section className="wheel-setting">
            <span className="library-section-title">OPEN AT</span>
            <div className="wheel-segmented">
              <button
                className={wheel.placement === "pointer" ? "active" : ""}
                onClick={() =>
                  updateWheel((next) => {
                    next.placement = "pointer";
                  })
                }
              >
                Pointer
              </button>
              <button
                className={wheel.placement === "center" ? "active" : ""}
                onClick={() =>
                  updateWheel((next) => {
                    next.placement = "center";
                  })
                }
              >
                Screen center
              </button>
            </div>
          </section>

          <section className="wheel-setting">
            <div className="wheel-setting-row">
              <span className="library-section-title">WHEEL SIZE</span>
              <strong>{Math.round(wheel.scale * 100)}%</strong>
            </div>
            <input
              className="wheel-scale"
              type="range"
              min={80}
              max={200}
              step={5}
              value={Math.round(wheel.scale * 100)}
              onChange={(event) =>
                updateWheel((next) => {
                  next.scale = Number(event.target.value) / 100;
                })
              }
              aria-label="Wheel size"
            />
          </section>

          <section className="wheel-setting wheel-capacity">
            <div className="wheel-setting-row">
              <span className="library-section-title">
                INNER RING SLICES <span className="wheel-capacity-dot" />
              </span>
              <span className="wheel-capacity-label">SECTOR CAPACITY</span>
            </div>
            <Select
              ariaLabel="Inner ring slices"
              value={String(capacity)}
              options={capacityOptions}
              onChange={setCapacity}
            />
            <p className="wheel-capacity-help">
              A smaller ring is offered only as far as the sectors that are reserved.
            </p>
          </section>

          <section className="wheel-setting wheel-slot-list">
            <div className="wheel-list-head">
              <span className="library-section-title">SLICES</span>
              <span className="wheel-drag-hint">DRAG TO REORDER</span>
            </div>
            {wheel.slices.map((slice, index) => {
              const action = actionFor(slice);
              const detail =
                slice.kind.type === "category"
                  ? `${slice.kind.commands.length} commands`
                  : action
                    ? actionLabel(action, config)
                    : "Unassigned";
              return (
                <button
                  key={slice.id}
                  className={`wheel-slot-row${index === selectedIndex ? " active" : ""}${
                    sliceDrop === index ? " drag-over" : ""
                  }`}
                  draggable
                  onDragStart={(event) => {
                    sliceDrag.current = index;
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData(
                      "application/x-unihub-wheel-slice",
                      String(index),
                    );
                  }}
                  onDragEnd={() => {
                    sliceDrag.current = null;
                    setSliceDrop(null);
                  }}
                  onDragOver={(event) => {
                    if (sliceDrag.current === null) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    if (sliceDrop !== index) setSliceDrop(index);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = sliceDrag.current;
                    sliceDrag.current = null;
                    setSliceDrop(null);
                    if (from !== null) moveSlice(from, index);
                  }}
                  onClick={() => setSelectedIndex(index)}
                >
                  <GripVertical size={12} className="wheel-slot-grip" aria-hidden="true" />
                  <span className="wheel-slot-index">{index + 1}</span>
                  <span className="wheel-slot-name">
                    {slice.label || (slice.kind.type === "category" ? "Category" : detail)}
                  </span>
                  <span className={`wheel-slot-kind ${slice.kind.type}`}>
                    {sliceTypeLabel(slice.kind)}
                  </span>
                  <ChevronRight size={13} />
                </button>
              );
            })}
          </section>
          </div>

          <div className="wheel-panel-footer">
            <p className="panel-caption wheel-panel-tip">
              The wheel uses the active profile. Hold the assigned button, aim, release.
            </p>
            <div className="wheel-current-binding">
              <span className="library-section-title">CURRENT BUTTON</span>
              {wheelBindings.length === 0 ? (
                <span className="wheel-current-empty">Not assigned yet</span>
              ) : (
                <div className="wheel-current-list">
                  {wheelBindings.map((binding) => (
                    <span className="wheel-current-chip" key={binding.key}>
                      {binding.shift ? (
                        <span className="wheel-current-shift">G-SHIFT</span>
                      ) : null}
                      {binding.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              className="wheel-assign-button"
              onClick={() =>
                queueActionOnDevice({ type: "wheel" }, "Macro Wheel", "actions")
              }
            >
              Assign wheel to a button
            </button>
          </div>
        </div>
      </FeaturePanel>

      <section className="wheel-stage">
        <div className="wheel-stage-canvas">
          <WheelPreview
            slices={wheel.slices}
            selectedIndex={selectedIndex}
            labelFor={labelFor}
            actionLabelFor={(action) => actionLabel(action, config)}
            onSelect={setSelectedIndex}
          />
          <p className="wheel-stage-hint">
            Click a sector to edit it. The selected category&apos;s fan appears outside the ring.
          </p>
        </div>

        <aside className="wheel-inspector">
          <header className="wheel-inspector-header">
            <div>
              <span className="wheel-inspector-eyebrow">SLICE {selectedIndex + 1}</span>
              <h3>{selected.label || sliceTypeLabel(kind)}</h3>
            </div>
            <span className={`wheel-slot-kind ${kind.type}`}>{sliceTypeLabel(kind)}</span>
          </header>

          <div className="wheel-inspector-body">
            <span className="library-section-title">CLASSIFICATION</span>
            <div className="wheel-segmented three">
              <button
                className={kind.type === "empty" ? "active" : ""}
                onClick={() => setClassification("empty")}
              >
                Empty
              </button>
              <button
                className={kind.type === "command" ? "active" : ""}
                onClick={() => setClassification("command")}
              >
                Command
              </button>
              <button
                className={kind.type === "category" ? "active" : ""}
                onClick={() => setClassification("category")}
              >
                Category
              </button>
            </div>

            {kind.type !== "empty" ? (
              <>
                <label className="wheel-field">
                  <span className="library-section-title">DISPLAY LABEL</span>
                  <input
                    value={selected.label}
                    placeholder={kind.type === "category" ? "Category name" : "Action name"}
                    onChange={(event) =>
                      updateSelected((slice) => {
                        slice.label = event.target.value;
                      })
                    }
                  />
                </label>

                {kind.type === "command" ? (
                  <div className="wheel-command">
                    <span className="library-section-title">ACTION</span>
                    <button
                      className="wheel-action-card"
                      onClick={() => setPicker({ type: "slice" })}
                    >
                      <span>
                        <strong>{actionLabel(kind.action, config)}</strong>
                        <small>Click to choose a different action</small>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="wheel-category">
                    <div className="wheel-setting-row">
                      <span className="library-section-title">
                        FAN COMMANDS · {kind.commands.length}/16
                      </span>
                      <button
                        className="wheel-add-wing"
                        onClick={addWing}
                        disabled={kind.commands.length >= 16}
                      >
                        <Plus size={13} /> Add
                      </button>
                    </div>
                    <div className="wheel-wing-list">
                      {kind.commands.map((wing, index) => (
                        <div
                          className={`wheel-wing${wingDrop === index ? " drag-over" : ""}`}
                          key={wing.id}
                          onDragOver={(event) => {
                            if (wingDrag.current === null) return;
                            event.preventDefault();
                            event.dataTransfer.dropEffect = "move";
                            if (wingDrop !== index) setWingDrop(index);
                          }}
                          onDrop={(event) => {
                            event.preventDefault();
                            const from = wingDrag.current;
                            wingDrag.current = null;
                            setWingDrop(null);
                            if (from !== null) moveWing(from, index);
                          }}
                        >
                          <span
                            className="wheel-slot-index wheel-drag-handle"
                            draggable
                            title="Drag to reorder"
                            onDragStart={(event) => {
                              wingDrag.current = index;
                              event.dataTransfer.effectAllowed = "move";
                              event.dataTransfer.setData(
                                "application/x-unihub-wheel-wing",
                                String(index),
                              );
                            }}
                            onDragEnd={() => {
                              wingDrag.current = null;
                              setWingDrop(null);
                            }}
                          >
                            {index + 1}
                          </span>
                          <div className="wheel-wing-fields">
                            <input
                              value={wing.label}
                              placeholder={actionLabel(wing.action, config)}
                              onChange={(event) =>
                                updateCategory((commands) => {
                                  const current = commands[index];
                                  if (current) current.label = event.target.value;
                                })
                              }
                            />
                            <button
                              className="wheel-wing-action"
                              onClick={() => setPicker({ type: "wing", index })}
                            >
                              {wing.label.trim() &&
                              wing.label.trim() !== actionLabel(wing.action, config)
                                ? actionLabel(wing.action, config)
                                : "Change action"}
                            </button>
                          </div>
                          <button
                            className="wheel-wing-remove"
                            aria-label={`Remove command ${index + 1}`}
                            title={
                              kind.commands.length <= 2
                                ? "Remove; the last command becomes a direct slice"
                                : "Remove command"
                            }
                            onClick={() => removeWing(index)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <p className="panel-caption">
                      Drag the number to reorder. Removing one of the last two commands
                      turns the other into a direct slice.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="wheel-empty-state">
                <p>This sector is reserved and empty.</p>
                <button onClick={() => setClassification("command")}>
                  Add a command
                </button>
              </div>
            )}
          </div>

          {kind.type !== "empty" ? (
            <footer className="wheel-inspector-footer">
              <button className="wheel-clear" onClick={clearSlice}>
                {kind.type === "command" ? "Clear action" : "Clear category"}
              </button>
              <button
                className="wheel-duplicate"
                onClick={() => {
                  updateWheel((next) => {
                    const source = next.slices[selectedIndex];
                    if (!source) return;
                    const targetIndex = next.slices.findIndex(
                      (slice, index) =>
                        index !== selectedIndex && slice.kind.type === "empty",
                    );
                    if (targetIndex < 0) return;
                    next.slices[targetIndex] = {
                      ...structuredClone(source),
                      id: newWheelId(),
                    };
                  });
                }}
              >
                Copy to empty slice
              </button>
            </footer>
          ) : null}
        </aside>
      </section>

      {picker ? (
        <WheelActionPicker
          title={
            picker.type === "wing" || picker.type === "new-wing"
              ? "Choose a fan command"
              : "Choose a slice action"
          }
          config={config}
          onPick={(picked) => applyPicked(picked.action, picked.label)}
          onClose={() => setPicker(null)}
        />
      ) : null}
    </div>
  );
}
