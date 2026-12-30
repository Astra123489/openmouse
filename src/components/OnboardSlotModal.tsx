import { useEffect, useState } from "react";
import { Check, HardDrive } from "lucide-react";
import { Alert, Button, Checkbox, EmptyState, Modal, Spinner } from "nori-ui";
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
    <Modal
      open={open}
      onClose={() => {
        if (!writing) onClose();
      }}
      title="Save to mouse"
      description="Choose a slot on the mouse. The current slot is backed up before writing, and the write is verified by reading it back."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={writing}>
            {outcome ? "Close" : "Cancel"}
          </Button>
          <Button
            variant="primary"
            leftIcon={<HardDrive size={14} />}
            loading={writing}
            onClick={() => void write()}
            disabled={selected === null || !confirmed || !!outcome}
          >
            {writing
              ? "Writing…"
              : selected === null
                ? "Select a slot"
                : `Write to slot ${selected}`}
          </Button>
        </>
      }
    >
      <div className="onboard-profile-summary">
        <strong>{profile.name}</strong>
        <span>
          {bindingCount} onboard-capable binding{bindingCount === 1 ? "" : "s"}
        </span>
      </div>

      <div className="settings-modal-stack">
        <Alert tone="warning">
          Writing replaces the selected slot&apos;s button assignments. Keep the mouse connected
          until the operation completes.
        </Alert>
      </div>

      {loading ? (
        <div className="onboard-empty">
          <Spinner size="sm" label="Reading onboard memory" />
          Reading onboard memory…
        </div>
      ) : loadError ? (
        <Alert tone="danger">{loadError}</Alert>
      ) : slots.length === 0 ? (
        <EmptyState size="sm" title="No onboard slots found." />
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
        <div className="onboard-confirm">
          <Checkbox
            label="I understand this replaces the selected onboard slot."
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            disabled={writing}
          />
        </div>
      ) : null}

      {writeError ? (
        <div className="settings-modal-stack">
          <Alert tone="danger">{writeError}</Alert>
        </div>
      ) : null}

      {outcome ? (
        <div className="settings-modal-stack">
          <Alert
            tone="success"
            title={`Saved ${outcome.profile_name} to slot ${outcome.slot}${outcome.verified ? " · verified" : ""}`}
          >
            <span className="onboard-path">Backup: {outcome.backup_path}</span>
            {outcome.skipped_controls.length ? (
              <div className="onboard-skipped">
                Not stored (no onboard mapping): {outcome.skipped_controls.join(", ")}
              </div>
            ) : null}
          </Alert>
        </div>
      ) : null}
    </Modal>
  );
}
