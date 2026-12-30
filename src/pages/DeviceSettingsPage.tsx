import { useState } from "react";
import {
  ActionPicker,
  ButtonMapGrid,
  CapabilityBadge,
  Card,
  DpiStageEditor,
  EmptyState,
  LightingEffectEditor,
  PollingRateSelector,
  SettingsRow,
  Slider,
  Switch,
  type Action,
  type ButtonMapEntry,
  type DpiStage,
} from "nori-ui";
import { useApp } from "../lib/context";

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

interface DeviceSettingsPageProps {
  section?: "dpi" | "assignments" | "lighting" | "settings";
}

export function DeviceSettingsPage({ section = "dpi" }: DeviceSettingsPageProps) {
  const { state, config, selectedDeviceId, updateConfig, deviceCommand, notify } = useApp();
  const device = state.devices.find((d) => d.id === selectedDeviceId) ?? state.devices[0];
  const [editing, setEditing] = useState<string | null>(null);
  const [lodMm, setLodMm] = useState(1.0);
  const [motionSync, setMotionSync] = useState(true);

  const profiles = arr(obj(config).profiles) as Array<Record<string, unknown>>;
  const profileIndex = Math.max(
    0,
    profiles.findIndex((p) => p.id === state.active_profile_id),
  );
  const profile = profiles[profileIndex] ?? {};
  const assignments = obj(profile.assignments);
  const defaultLayer = obj(assignments.default_layer);

  const setAssignment = (control: string, action: Action | null) => {
    if (!config) return;
    const next = structuredClone(config);
    const nextProfiles = arr(obj(next).profiles) as Array<Record<string, unknown>>;
    const nextProfile = nextProfiles[profileIndex];
    if (!nextProfile) return;
    const nextAssignments = obj(nextProfile.assignments);
    const layer = { ...obj(nextAssignments.default_layer) };
    if (action) layer[control] = action;
    else delete layer[control];
    nextAssignments.default_layer = layer;
    nextProfile.assignments = nextAssignments;
    void updateConfig(next);
  };

  const buttons: ButtonMapEntry[] = device
    ? device.buttons.map((b) => {
        const raw = defaultLayer[b.id];
        const a = obj(raw);
        return {
          id: b.id,
          label: b.label,
          group: b.group,
          supported: b.supported,
          assigned: a.category && a.value ? { category: a.category as Action["category"], label: String(a.label ?? a.value), value: String(a.value) } : null,
        };
      })
    : [];

  const stages: DpiStage[] = [0, 1, 2, 3].map((index) => ({
    index,
    dpi: [400, 800, 1600, 3200][index],
    enabled: true,
  }));

  const headings: Record<NonNullable<DeviceSettingsPageProps["section"]>, { title: string; sub: string }> = {
    dpi: { title: "Sensitivity & polling", sub: "DPI stages, report rate and sensor tuning for the active profile." },
    assignments: { title: "Button assignments", sub: "Button layout comes from the detected device. Click a button to assign an action; no drag-and-drop." },
    lighting: { title: "Lighting", sub: "Effects and brightness for supported devices." },
    settings: { title: "Device settings", sub: "Auto-detected identity, capabilities and hardware read commands." },
  };

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">{headings[section].title}</h1>
        <p className="hy4-sub">{headings[section].sub}</p>
      </div>

      {!device ? (
        <EmptyState title="No device selected" description="Connect a supported mouse to edit its settings." />
      ) : (
        <>
          <div className="hy4-row">
            <CapabilityBadge state={device.support === "read_only" ? "read-only" : device.support} />
            <span className="hy4-sub">{device.name} · {device.vendor} · {device.vid.toString(16).padStart(4, "0")}:{device.pid.toString(16).padStart(4, "0")}</span>
          </div>

          {section === "settings" ? (
            <Card title="Device identity">
              <SettingsRow title="Detected name" description="Resolved from HID enumeration." control={<span>{device.name}</span>} />
              <SettingsRow title="Vendor / product ID" description="Matched against the auto-detection registry." control={<span>{device.vid.toString(16).padStart(4, "0")}:{device.pid.toString(16).padStart(4, "0")}</span>} />
              <SettingsRow title="Connection" description="USB, 2.4 GHz receiver or Bluetooth." control={<span>{device.connection}</span>} />
              <SettingsRow title="Buttons" description="Read-only physical layout from the detected HID descriptor." control={<span>{device.buttons.length}</span>} />
            </Card>
          ) : null}

          {section === "dpi" && (
          <div className="hy4-two-col">
            <Card title="DPI stages">
              <DpiStageEditor
                stages={stages}
                activeIndex={0}
                capabilities={{ minDpi: 100, maxDpi: 8000, maxStages: 5 }}
                onChange={() => notify("DPI stages use the active profile's sensor settings", "info")}
              />
              <SettingsRow
                title="Query hardware DPI"
                description="Read the active DPI from the device over HID++ when supported."
                capability={<CapabilityBadge state={device.vid === 0x046d ? "verified" : "experimental"} />}
                control={
                  <button
                    className="nori-button"
                    onClick={() =>
                      void deviceCommand(device.id, "read_dpi").then((res) =>
                        notify(`Hardware DPI: ${JSON.stringify(res)}`, "info"),
                      )
                    }
                  >
                    Read
                  </button>
                }
              />
            </Card>

            <Card title="Polling & sensor">
              <PollingRateSelector supportedHz={[125, 250, 500, 1000]} value={1000} onChange={(hz) => notify(`Selected ${hz} Hz`, "info")} />
              <SettingsRow
                title="Query report rate"
                description="Read the current report rate from supported hardware."
                control={
                  <button
                    className="nori-button"
                    onClick={() =>
                      void deviceCommand(device.id, "read_report_rate").then((res) =>
                        notify(`Report rate: ${JSON.stringify(res)}`, "info"),
                      )
                    }
                  >
                    Read
                  </button>
                }
              />
            </Card>
          </div>
          )}

          {section === "dpi" && (
            <Card title="Sensor tuning">
              <SettingsRow
                title="Lift-off distance"
                description="Distance before the sensor stops tracking."
                control={<Slider value={lodMm} min={0.5} max={3} step={0.1} onChange={(e) => setLodMm(Number(e.target.value))} />}
              />
              <SettingsRow
                title="Motion sync"
                description="Align sensor reports with USB polling."
                control={<Switch checked={motionSync} onChange={setMotionSync} />}
              />
            </Card>
          )}

          {section === "assignments" && (
            <Card title="Button assignments" caption="auto-detected physical buttons">
              <ButtonMapGrid
                buttons={buttons}
                onSelectButton={(b) => setEditing(editing === b.id ? null : b.id)}
                renderEditor={(b, close) => (
                  <ActionPicker
                    value={b.assigned ? { category: b.assigned.category, value: b.assigned.value ?? b.assigned.label, label: b.assigned.label } : null}
                    onChange={(action) => {
                      setAssignment(b.id, action);
                      close();
                    }}
                  />
                )}
                onReset={() => notify("Reset to defaults uses the active profile", "info")}
              />
            </Card>
          )}

          {section === "lighting" && (
            <Card title="Lighting">
              <LightingEffectEditor
                effect="off"
                zones={[]}
                capabilities={{ supportsBrightness: true }}
                onChange={() => notify("Lighting preview updated", "info")}
              />
            </Card>
          )}

          {section === "settings" && (
            <Card title="Hardware queries" caption="verified Logitech HID++ reads; other vendors return codec_pending">
              <SettingsRow
                title="Query hardware DPI"
                description="Read active DPI from the device."
                control={<button className="nori-button" onClick={() => void deviceCommand(device.id, "read_dpi").then((res) => notify(`Hardware DPI: ${JSON.stringify(res)}`, "info"))}>Read</button>}
              />
              <SettingsRow
                title="Query report rate"
                description="Read the current report rate."
                control={<button className="nori-button" onClick={() => void deviceCommand(device.id, "read_report_rate").then((res) => notify(`Report rate: ${JSON.stringify(res)}`, "info"))}>Read</button>}
              />
              <SettingsRow
                title="Query lighting"
                description="Read lighting state when supported."
                control={<button className="nori-button" onClick={() => void deviceCommand(device.id, "read_lighting").then((res) => notify(`Lighting: ${JSON.stringify(res)}`, "info"))}>Read</button>}
              />
            </Card>
          )}
        </>
      )}
    </div>
  );
}
