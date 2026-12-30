import { Crosshair, LoaderPinwheel, MousePointerClick, Settings, Sun } from "lucide-react";
import type { DeviceTab } from "../lib/types";

interface DeviceRailProps {
  active: DeviceTab;
  onChange: (tab: DeviceTab) => void;
}

const items = [
  { tab: "dpi" as const, label: "Sensitivity (DPI)", icon: Crosshair },
  { tab: "assignments" as const, label: "Assignments", icon: MousePointerClick },
  { tab: "lightsync" as const, label: "LIGHTSYNC", icon: Sun },
  { tab: "wheel" as const, label: "Macro Wheel", icon: LoaderPinwheel },
];

export function DeviceRail({ active, onChange }: DeviceRailProps) {
  return (
    <aside className="device-rail" aria-label="Device settings navigation">
      <div className="device-rail-main">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              className={`rail-button${active === item.tab ? " active" : ""}`}
              aria-label={item.label}
              data-tooltip={item.label}
              onClick={() => onChange(item.tab)}
            >
              <Icon size={22} strokeWidth={1.8} />
            </button>
          );
        })}
      </div>
      <button
        className={`rail-button rail-settings${active === "settings" ? " active" : ""}`}
        aria-label="Device Settings"
        data-tooltip="Device Settings"
        onClick={() => onChange("settings")}
      >
        <Settings size={22} strokeWidth={1.8} />
      </button>
    </aside>
  );
}
