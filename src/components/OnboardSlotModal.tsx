import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  HardDrive,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  isTauri,
  onboardSlots,
  writeOnboardSlot,
  type OnboardSlot,
  type OnboardWriteOutcome,
} from "../lib/hardware";
import type { Profile } from "../lib/types";

interface OnboardSlotModalProps {
  open: boolean;
  profile: Profile;
  onClose: () => void;
}

function rateLabel(intervalMs: number): string {
  return intervalMs > 0 ? `${Math.round(1000 / intervalMs)} Hz` : "Unknown rate";
}

export function OnboardSlotModal({ open, profile, onClose }: OnboardSlotModalProps) {
  const [slots, setSlots] = useState<OnboardSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [writing, setWriting] = useState(false);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<OnboardWriteOutcome | null>(null);

  useEffect(() => {
    if (!open) return;
    setSlots([]);
    setSelected(null);
    setConfirmed(false);
    setWriteError(null);
    setOutcome(null);
    setLoadError(null);

    if (!isTauri) {
      setLoading(false);
      setLoadError("Onboard writing is only available in the desktop app.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    void onboardSlots()
      .then((result) => {
        if (!cancelled) setSlots(result);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(String(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !writing) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, writing, onClose]);

  if (!open) return null;

  const bindingCount =
    Object.keys(profile.assignments.default_layer).length +
    Object.keys(profile.assignments.shift_layer).length;

  const write = async () => {
    const target = slots.find((slot) => slot.slot === selected);
    if (!target) return;
    setWriting(true);
    setWriteError(null);
    setOutcome(null);
    try {
      const result = await writeOnboardSlot(target.slot, profile.name, profile.assignments);
      setOutcome(result);
    } catch (error) {
      setWriteError(String(error));
    } finally {
      setWriting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={() => {
        if (!writing) onClose();
      }}
    >
      <div
        className="app-settings-modal onboard-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboard-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <div className="panel-eyebrow">ONBOARD MEMORY</div>
            <h2 id="onboard-title">Save to mouse</h2>
          </div>
          <button
            className="icon-button"
            aria-label="Close onboard memory"
            onClick={onClose}
            disabled={writing}
          >
            <X size={18} />
          </button>
        </header>

        <div className="modal-body">
          <p className="onboard-intro">
            Choose a slot on the mouse. The current slot is backed up before writing, and the
            write is verified by reading it back.
          </p>

          <div className="onboard-profile-summary">
            <strong>{profile.name}</strong>
            <span>
              {bindingCount} onboard-capable binding{bindingCount === 1 ? "" : "s"}
            </span>
          </div>

          <div className="onboard-warning">
            <AlertTriangle size={14} />
            <span>
              Writing replaces the selected slot's button assignments. Keep the mouse connected
              until the operation completes.
            </span>
          </div>

          {loading ? (
            <div className="onboard-empty">
              <Loader2 size={16} className="onboard-spinner" />
              Reading onboard memory…
            </div>
          ) : loadError ? (
            <div className="onboard-error">
              <AlertTriangle size={14} />
              <span>{loadError}</span>
            </div>
          ) : slots.length === 0 ? (
            <div className="onboard-empty">No onboard slots found.</div>
          ) : (
            <div className="onboard-slot-list">
              {slots.map((slot) => {
                const isSelected = selected === slot.slot;
                return (
                  <button
                    key={slot.slot}
                    className={`onboard-slot${isSelected ? " selected" : ""}`}
                    onClick={() => {
                      setSelected(slot.slot);
                      setConfirmed(false);
                      setOutcome(null);
                      setWriteError(null);
                    }}
                    disabled={writing || !!outcome}
                  >
                    <span className="onboard-slot-index">SLOT {slot.slot}</span>
                    <span className="onboard-slot-details">
                      <span className="onboard-slot-name">
                        {slot.name || `Onboard profile ${slot.slot}`}
                        {slot.enabled ? "" : " (disabled)"}
                        {slot.crc_valid ? "" : " · CRC invalid"}
                      </span>
                      <span className="onboard-slot-meta">
                        {slot.dpi_levels.length ? `${slot.dpi_levels.join(" / ")} DPI` : "No DPI levels"}
                        {" · "}
                        {rateLabel(slot.report_rate_ms)}
                        {" · "}
                        sector {slot.sector}
                      </span>
                    </span>
                    <span className="onboard-slot-check">
                      {isSelected ? <Check size={16} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {slots.length > 0 && !outcome ? (
            <label className="onboard-confirm">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                disabled={writing}
              />
              I understand this replaces the selected onboard slot.
            </label>
          ) : null}

          {writeError ? (
            <div className="onboard-error">
              <AlertTriangle size={14} />
              <span>{writeError}</span>
            </div>
          ) : null}

          {outcome ? (
            <div className="onboard-outcome">
              <div className="onboard-outcome-header">
                <ShieldCheck size={15} />
                Saved {outcome.profile_name} to slot {outcome.slot}
                {outcome.verified ? " · verified" : ""}
              </div>
              <span className="onboard-path">Backup: {outcome.backup_path}</span>
              {outcome.skipped_controls.length ? (
                <div className="onboard-skipped">
                  Not stored (no onboard mapping): {outcome.skipped_controls.join(", ")}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="onboard-actions">
            <button className="secondary-button" onClick={onClose} disabled={writing}>
              {outcome ? "Close" : "Cancel"}
            </button>
            <button
              className="primary-button"
              onClick={() => void write()}
              disabled={selected === null || !confirmed || writing || !!outcome}
            >
              {writing ? (
                <Loader2 size={14} className="onboard-spinner" />
              ) : (
                <HardDrive size={14} />
              )}
              {writing
                ? "Writing…"
                : selected === null
                  ? "Select a slot"
                  : `Write to slot ${selected}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
