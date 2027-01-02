import { useMemo, type DragEvent } from "react";
import { ButtonMapGrid, type ActionCategory, type ActionSummary, type ButtonMapEntry } from "nori-ui";
import { actionLabel } from "../lib/actions";
import type { Action, ControlDescriptor, ControlGroup } from "../lib/types";
import { useAppStore } from "../store/useAppStore";

const SHORT_LABELS: Record<string, string> = {
  "mouse.left": "LMB",
  "mouse.right": "RMB",
  "mouse.middle": "MMB",
  "mouse.back": "B4",
  "mouse.forward": "B5",
  "wheel.left": "SL",
  "wheel.right": "SR",
  "mouse.sniper": "SNP",
  "mouse.dpi_up": "DPI+",
  "mouse.dpi_down": "DPI−",
  "mouse.profile": "PRF",
};

const GROUP_TITLES: Record<ControlGroup, string> = {
  primary: "Primary",
  side: "Side",
  wheel: "Wheel",
  dpi: "DPI & Shift",
  custom: "Custom",
};

const GROUP_ORDER: Record<ControlGroup, number> = {
  primary: 0,
  side: 1,
  wheel: 2,
  dpi: 3,
  custom: 4,
};

function noriCategory(action: Action): ActionCategory {
  switch (action.type) {
    case "key":
      return action.modifiers.length > 0 ? "combo" : "key";
    case "mouse":
      return "mouse";
    case "macro":
      return "macro";
    case "media":
      return "media";
    case "system":
      return "system";
    case "profile":
      return "profile";
    case "dpi":
      return "system";
    case "scroll":
      return "scroll";
    case "launch":
      return "launch";
    case "text":
      return "text";
    case "run_script":
      return "script";
    case "shift_layer":
      return "system";
    case "wheel":
      return "wheel";
    default:
      return "disable";
  }
}

interface ButtonCardFallbackProps {
  controls: ControlDescriptor[];
  /** Display names for each control (default button name or current assignment). */
  labels?: Record<string, string>;
  /** Current layer's actions, used for the Nori action category badge. */
  actions?: Record<string, Action>;
  selectedId?: string | null;
  pending?: boolean;
  className?: string;
  onSelect?: (controlId: string) => void;
  onDropControl?: (controlId: string) => void;
}

/**
 * Fallback for detected mice that have no registered product picture on the
 * interactive Assignments page: Nori's card-style button map built straight
 * from the device's auto-detected controls — no fake silhouette.
 */
export function ButtonCardFallback({
  controls,
  labels,
  actions,
  selectedId = null,
  pending = false,
  className = "",
  onSelect,
  onDropControl,
}: ButtonCardFallbackProps) {
  const config = useAppStore((state) => state.config);

  const entries = useMemo<ButtonMapEntry[]>(
    () =>
      [...controls]
        .sort((left, right) => GROUP_ORDER[left.group] - GROUP_ORDER[right.group])
        .map((control) => {
          const action = actions?.[control.id];
          const defaultCategory: ActionCategory =
            control.group === "wheel"
              ? "scroll"
              : control.group === "custom"
                ? "profile"
                : control.group === "dpi"
                  ? "system"
                  : "mouse";
          const assigned: ActionSummary | null =
            action && action.type !== "none"
              ? {
                  category: noriCategory(action),
                  label: labels?.[control.id] || actionLabel(action, config),
                }
              : {
                  category: defaultCategory,
                  label: labels?.[control.id] || control.label,
                };
          return {
            id: control.id,
            label: SHORT_LABELS[control.id] ?? control.label,
            group: GROUP_TITLES[control.group] ?? "Buttons",
            assigned,
            supported: true,
          };
        }),
    [controls, labels, actions, config],
  );

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!onDropControl) return;
    event.preventDefault();
    const cell = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest(".nori-buttongrid__cell");
    const keycap = cell?.querySelector(".nori-keycap")?.textContent?.trim();
    const entry = entries.find((item) => item.label === keycap);
    if (entry) onDropControl(entry.id);
  };

  return (
    <div
      className={`button-card-fallback${pending ? " is-pending" : ""} ${className}`}
      onDragOver={onDropControl ? (event) => event.preventDefault() : undefined}
      onDrop={onDropControl ? handleDrop : undefined}
    >
      <ButtonMapGrid
        aria-label="Mouse buttons"
        title="Mouse buttons"
        buttons={entries}
        columns={4}
        selectedId={selectedId ?? undefined}
        onSelectButton={(entry) => onSelect?.(entry.id)}
      />
    </div>
  );
}
