import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Link2,
  MousePointer2,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type {
  ControlDescriptor,
  MouseFinish,
  MouseLayout,
  MousePiece,
  MousePieceKind,
} from "../lib/types";
import {
  FIXED_CONTROL_IDS,
  FIXED_PIECES,
  MOUSE_FINISHES,
  PIECE_DEFS,
  PIECE_GROUPS,
  createMousePiece,
  defaultMouseLayout,
  finishLabel,
  freePlacementFor,
  kindForControl,
  layoutForControls,
  normalizeMouseLayout,
} from "../lib/mouseAppearance";
import { useAppStore } from "../store/useAppStore";
import { MouseLayoutArt, MousePiecePreview } from "./MouseLayoutArt";

const DRAG_TYPE = "application/x-unihub-piece";

export function MouseAppearanceModal() {
  const open = useAppStore((state) => state.appearanceOpen);
  const setOpen = useAppStore((state) => state.setAppearanceOpen);
  const config = useAppStore((state) => state.config);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const device = useAppStore((state) => state.snapshot.devices[0]);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const [draft, setDraft] = useState<MouseLayout>(() =>
    normalizeMouseLayout(config.settings.mouse_layout),
  );
  const [finish, setFinish] = useState<MouseFinish>(config.settings.mouse_finish);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(normalizeMouseLayout(config.settings.mouse_layout));
    setFinish(config.settings.mouse_finish);
    setSelectedPieceId(null);
    // The draft resets only when the editor opens; live profile changes must not
    // overwrite what the user is arranging.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedPieceId) {
        event.preventDefault();
        removePiece(selectedPieceId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // removePiece is stable for this interaction because it only uses setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedPieceId]);

  const profile =
    config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const controls = device?.controls ?? [];
  const selectedPiece = draft.pieces.find((piece) => piece.id === selectedPieceId) ?? null;
  const selectedDef = selectedPiece ? PIECE_DEFS[selectedPiece.kind] : null;
  const linkedIds = useMemo(
    () =>
      new Set([
        ...FIXED_CONTROL_IDS,
        ...draft.pieces
          .map((piece) => piece.control_id)
          .filter((id): id is string => Boolean(id)),
      ]),
    [draft.pieces],
  );
  const unlinkedControls = controls.filter((control) => !linkedIds.has(control.id));
  const linkOptions = controls.filter(
    (control) =>
      !linkedIds.has(control.id) || control.id === selectedPiece?.control_id,
  );

  if (!open) return null;

  const updatePiece = (pieceId: string, patch: Partial<MousePiece>) => {
    setDraft((current) => ({
      ...current,
      pieces: current.pieces.map((piece) =>
        piece.id === pieceId ? { ...piece, ...patch } : piece,
      ),
    }));
  };

  const addPiece = (kind: MousePieceKind, x: number, y: number) => {
    const piece = createMousePiece(kind, x, y, draft.pieces, controls);
    setDraft((current) => ({ ...current, pieces: [...current.pieces, piece] }));
    setSelectedPieceId(piece.id);
  };

  const addPieceAtDefault = (kind: MousePieceKind) => {
    const placement = freePlacementFor(kind, draft.pieces);
    addPiece(kind, placement.x, placement.y);
  };

  const removePiece = (pieceId: string) => {
    setDraft((current) => ({
      ...current,
      pieces: current.pieces.filter((piece) => piece.id !== pieceId),
    }));
    setSelectedPieceId((current) => (current === pieceId ? null : current));
  };

  const placeControl = (control: ControlDescriptor) => {
    if (FIXED_CONTROL_IDS.has(control.id)) return;
    const existing = draft.pieces.find((piece) => piece.control_id === control.id);
    if (existing) {
      setSelectedPieceId(existing.id);
      return;
    }
    const kind = kindForControl(control.id);
    const placement = freePlacementFor(kind, draft.pieces);
    const piece: MousePiece = {
      id: crypto.randomUUID(),
      kind,
      x: placement.x,
      y: placement.y,
      rotation: placement.rotation,
      control_id: control.id,
      z: PIECE_DEFS[kind].z,
    };
    setDraft((current) => ({ ...current, pieces: [...current.pieces, piece] }));
    setSelectedPieceId(piece.id);
  };

  const bringToFront = () => {
    if (!selectedPiece) return;
    const top = Math.max(...draft.pieces.map((piece) => piece.z), 0);
    updatePiece(selectedPiece.id, { z: top + 1 });
  };

  const sendToBack = () => {
    if (!selectedPiece) return;
    const bottom = Math.min(...draft.pieces.map((piece) => piece.z), 0);
    updatePiece(selectedPiece.id, { z: bottom - 1 });
  };

  const resetLayout = () => {
    setDraft(controls.length > 0 ? layoutForControls(controls) : defaultMouseLayout());
    setSelectedPieceId(null);
  };

  const save = () => {
    updateSettings({
      mouse_layout: normalizeMouseLayout(draft),
      mouse_finish: finish,
    });
    setOpen(false);
  };

  const fixedLinked = FIXED_PIECES.filter(
    (piece) =>
      piece.control_id && controls.some((control) => control.id === piece.control_id),
  ).length;
  const linkedCount =
    fixedLinked + draft.pieces.filter((piece) => piece.control_id).length;
  const accent = profile?.lighting.zones.primary
    ? `rgb(${profile.lighting.zones.primary.color[0]}, ${profile.lighting.zones.primary.color[1]}, ${profile.lighting.zones.primary.color[2]})`
    : "#00b8fc";

  return (
    <div className="modal-backdrop appearance-backdrop" onMouseDown={() => setOpen(false)}>
      <div
        className="appearance-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="appearance-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="appearance-head">
          <div>
            <div className="panel-eyebrow">MOUSE APPEARANCE</div>
            <h2 id="appearance-title">Build your mouse</h2>
            <p>
              Primary, secondary, and middle click are fixed. Drag any other button
              from the palette onto the shell, then move it to match your mouse.
              Linked buttons are assignment targets; unlinked pieces are decoration.
            </p>
          </div>
          <button
            className="icon-button"
            aria-label="Close mouse appearance"
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </button>
        </header>

        <div className="appearance-body">
          <div className="appearance-stage" style={{ "--appearance-accent": accent } as CSSProperties}>
            <span className="appearance-stage-halo" />
            <MouseLayoutArt
              layout={draft}
              finish={finish}
              primary={profile?.lighting.zones.primary}
              logo={profile?.lighting.zones.logo}
              editable
              selectedPieceId={selectedPieceId}
              controls={controls}
              onSelectPiece={setSelectedPieceId}
              onMovePiece={(pieceId, x, y) => updatePiece(pieceId, { x, y })}
              onAddPiece={addPiece}
              className="appearance-stage-art"
            />
            <div className="appearance-stage-hint">
              <MousePointer2 size={13} />
              <span>Drag to arrange · Delete removes · Click a piece to link it</span>
            </div>
          </div>

          <aside className="appearance-sidebar">
            <section className="appearance-section">
              <div className="appearance-section-head">
                <span>MOVABLE BUTTONS</span>
                <span className="appearance-section-count">{draft.pieces.length}</span>
              </div>
              <p className="appearance-section-note">
                Primary, secondary, and middle click are fixed. Drag a piece onto the
                shell, or click it to add at a free spot.
              </p>
              {PIECE_GROUPS.map((group) => (
                <div className="appearance-palette-group" key={group.id}>
                  <span className="appearance-palette-title">{group.label}</span>
                  <div className="appearance-palette-grid">
                    {group.kinds.map((kind) => {
                      const def = PIECE_DEFS[kind];
                      const linked =
                        def.controlId !== null && linkedIds.has(def.controlId);
                      return (
                        <button
                          key={kind}
                          className={`appearance-palette-item${linked ? " is-linked" : ""}`}
                          draggable
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "copy";
                            event.dataTransfer.setData(DRAG_TYPE, kind);
                          }}
                          onClick={() => addPieceAtDefault(kind)}
                          title={
                            linked
                              ? `${def.label} is already linked to this mouse`
                              : `Add ${def.label.toLowerCase()}`
                          }
                        >
                          <span className="appearance-palette-art">
                            <MousePiecePreview kind={kind} finish={finish} />
                          </span>
                          <span className="appearance-palette-label">{def.label}</span>
                          {linked ? <Check size={11} className="appearance-linked-mark" /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>

            <section className="appearance-section">
              <div className="appearance-section-head">
                <span>DEVICE CONTROLS</span>
                <span className="appearance-section-count">{linkedCount}</span>
              </div>
              {controls.length === 0 ? (
                <p className="appearance-section-note">
                  No device detected. The layout is still saved and can be edited.
                </p>
              ) : (
                <div className="appearance-control-list">
                  {controls.map((control) => {
                    const isFixed = FIXED_CONTROL_IDS.has(control.id);
                    const piece = draft.pieces.find(
                      (entry) => entry.control_id === control.id,
                    );
                    return (
                      <div className="appearance-control-row" key={control.id}>
                        <span>
                          {control.label}
                          <small>{control.id}</small>
                        </span>
                        {isFixed ? (
                          <span className="appearance-fixed-pill">Fixed</span>
                        ) : piece ? (
                          <button
                            className="appearance-mini-button"
                            onClick={() => setSelectedPieceId(piece.id)}
                          >
                            Locate
                          </button>
                        ) : (
                          <button
                            className="appearance-mini-button is-add"
                            onClick={() => placeControl(control)}
                          >
                            <Plus size={11} /> Place
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {unlinkedControls.length === 0 ? (
                    <div className="appearance-control-done">
                      <Check size={12} /> Every detected control is on the shell
                    </div>
                  ) : null}
                </div>
              )}
            </section>

            <section className="appearance-section">
              <div className="appearance-section-head">
                <span>SELECTED PIECE</span>
              </div>
              {selectedPiece && selectedDef ? (
                <div className="appearance-inspector">
                  <div className="appearance-inspector-title">
                    <strong>{selectedDef.label}</strong>
                    <button
                      className="appearance-icon-button"
                      aria-label="Remove selected piece"
                      title="Remove selected piece"
                      onClick={() => removePiece(selectedPiece.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <label className="appearance-field">
                    <span>
                      <Link2 size={12} /> Links to
                    </span>
                    <select
                      value={selectedPiece.control_id ?? ""}
                      onChange={(event) => {
                        const value = event.target.value || null;
                        if (
                          value &&
                          draft.pieces.some(
                            (piece) =>
                              piece.id !== selectedPiece.id && piece.control_id === value,
                          )
                        ) {
                          return;
                        }
                        updatePiece(selectedPiece.id, { control_id: value });
                      }}
                    >
                      <option value="">Visual only (no assignment)</option>
                      {selectedPiece.control_id &&
                      !controls.some((control) => control.id === selectedPiece.control_id) ? (
                        <option value={selectedPiece.control_id}>
                          Missing control ({selectedPiece.control_id})
                        </option>
                      ) : null}
                      {linkOptions.map((control) => (
                        <option key={control.id} value={control.id}>
                          {control.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="appearance-field">
                    <span>Rotation</span>
                    <div className="appearance-range-row">
                      <input
                        type="range"
                        min="-45"
                        max="45"
                        step="1"
                        value={selectedPiece.rotation}
                        onChange={(event) =>
                          updatePiece(selectedPiece.id, {
                            rotation: Number(event.target.value),
                          })
                        }
                      />
                      <strong>{Math.round(selectedPiece.rotation)}°</strong>
                      <button
                        className="appearance-icon-button"
                        aria-label="Reset rotation"
                        title="Reset rotation"
                        onClick={() =>
                          updatePiece(selectedPiece.id, {
                            rotation: selectedDef.rotation,
                          })
                        }
                      >
                        <RotateCcw size={13} />
                      </button>
                    </div>
                  </label>
                  <div className="appearance-layer-row">
                    <button className="appearance-mini-button" onClick={bringToFront}>
                      <ArrowUp size={11} /> Front
                    </button>
                    <button className="appearance-mini-button" onClick={sendToBack}>
                      <ArrowDown size={11} /> Back
                    </button>
                    <span>
                      x {Math.round(selectedPiece.x)} · y {Math.round(selectedPiece.y)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="appearance-section-note">
                  Select a piece on the shell to link it to a detected control, rotate
                  it, or remove it.
                </p>
              )}
            </section>

            <section className="appearance-section">
              <div className="appearance-section-head">
                <span>FINISH</span>
              </div>
              <div className="mouse-finish-options" role="group" aria-label="Mouse finish">
                {MOUSE_FINISHES.map((option) => (
                  <button
                    key={option.id}
                    className={`mouse-finish-option${finish === option.id ? " active" : ""}`}
                    aria-pressed={finish === option.id}
                    onClick={() => setFinish(option.id)}
                  >
                    <span className="mouse-finish-swatch" data-finish={option.id} />
                    {option.label}
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>

        <footer className="appearance-foot">
          <button className="secondary-button compact-button" onClick={resetLayout}>
            <RotateCcw size={13} /> Reset layout
          </button>
          <span className="appearance-foot-meta">
            {draft.pieces.length} movable + {FIXED_PIECES.length} fixed ·{" "}
            {linkedCount} linked · {finishLabel(finish)}
          </span>
          <div className="appearance-foot-actions">
            <button className="secondary-button" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="primary-button" onClick={save}>
              <Palette size={14} /> Save appearance
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
