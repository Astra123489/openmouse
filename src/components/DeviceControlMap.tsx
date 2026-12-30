import type { DragEvent } from "react";
import type { ControlDescriptor } from "../lib/types";

interface DeviceControlMapProps {
  deviceName: string;
  vendor: string;
  controls: ControlDescriptor[];
  labels: Record<string, string>;
  selectedId: string | null;
  pending: boolean;
  onSelect: (controlId: string) => void;
  onDropControl: (controlId: string) => void;
}

const groupOrder: { id: string; label: string }[] = [
  { id: "primary", label: "Primary" },
  { id: "side", label: "Side" },
  { id: "wheel", label: "Wheel" },
  { id: "dpi", label: "DPI" },
  { id: "custom", label: "Custom" },
];

/**
 * Control layout is derived from the auto-detected HID buttons. There is no
 * draggable mouse illustration: buttons are fixed targets, commands are
 * assigned by clicking a target or dropping a command on it.
 */
export function DeviceControlMap({
  deviceName,
  vendor,
  controls,
  labels,
  selectedId,
  pending,
  onSelect,
  onDropControl,
}: DeviceControlMapProps) {
  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>, controlId: string) => {
    event.preventDefault();
    onDropControl(controlId);
  };

  return (
    <div className={`control-map${pending ? " is-pending" : ""}`}>
      <div className="control-map-head">
        <div>
          <div className="panel-eyebrow">AUTO-DETECTED CONTROLS</div>
          <div className="control-map-device">
            {deviceName}
            <span>{vendor}</span>
          </div>
        </div>
        <span className="control-map-count">
          {controls.length} {controls.length === 1 ? "button" : "buttons"}
        </span>
      </div>
      <div className="control-map-grid">
        {groupOrder.map((group) => {
          const entries = controls.filter((control) => control.group === group.id);
          if (entries.length === 0) return null;
          return (
            <div className="control-map-group" key={group.id}>
              <div className="control-map-group-title">{group.label}</div>
              <div className="control-map-row">
                {entries.map((control) => (
                  <button
                    key={control.id}
                    className={`control-map-button${selectedId === control.id ? " is-selected" : ""}`}
                    onClick={() => onSelect(control.id)}
                    onDragOver={handleDragOver}
                    onDrop={(event) => handleDrop(event, control.id)}
                    title={labels[control.id] ?? control.label}
                  >
                    <span className="control-map-label">{control.label}</span>
                    <span className="control-map-binding">
                      {labels[control.id] ?? control.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="control-map-foot">
        {pending
          ? "Click a control to assign the selected command."
          : "Click a control to inspect it, or drop a command onto it."}
      </div>
    </div>
  );
}
