import { useEffect } from "react";
import { Layers3 } from "lucide-react";
import { FeaturePanel } from "../../components/FeaturePanel";
import { MouseLayoutArt } from "../../components/MouseLayoutArt";
import { Select } from "../../components/Select";
import { effectLabel, hexToRgb, rgbToHex } from "../../lib/actions";
import type { LightingEffect } from "../../lib/types";
import { useAppStore } from "../../store/useAppStore";

const effectOptions: { value: LightingEffect; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "fixed", label: "Fixed" },
  { value: "breathing", label: "Breathing" },
  { value: "color_cycle", label: "Color Cycle" },
];

export function LightsyncPage() {
  const config = useAppStore((state) => state.config);
  const snapshot = useAppStore((state) => state.snapshot);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const selectedZone = useAppStore((state) => state.selectedZone);
  const selectZone = useAppStore((state) => state.selectZone);
  const updateZone = useAppStore((state) => state.updateZone);
  const syncZones = useAppStore((state) => state.syncLightingZones);

  const profile = config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  const device = snapshot.devices[0];
  const zones = device?.lighting_zones ?? [];

  useEffect(() => {
    if (zones.length && !zones.some((zone) => zone.id === selectedZone)) {
      selectZone(zones[0].id);
    }
  }, [zones, selectedZone, selectZone]);

  if (!device) return null;

  const zoneId = zones.some((zone) => zone.id === selectedZone) ? selectedZone : zones[0]?.id ?? "primary";
  const zone = profile.lighting.zones[zoneId] ?? {
    effect: "fixed" as LightingEffect,
    color: [0, 184, 252] as [number, number, number],
    brightness: 100,
    rate_ms: 8000,
  };
  const colorHex = rgbToHex(zone.color);
  const showColor = zone.effect === "fixed" || zone.effect === "breathing";
  const showRate = zone.effect === "breathing" || zone.effect === "color_cycle";
  const showBrightness = zone.effect !== "off";
  const primary = profile.lighting.zones.primary ?? zone;
  const logo = profile.lighting.zones.logo ?? zone;

  return (
    <>
      <FeaturePanel title="LIGHTSYNC">
        <div className="simple-panel lighting-panel">
          <div className="zone-tabs">
            {zones.map((entry) => (
              <button
                key={entry.id}
                className={entry.id === zoneId ? "active" : ""}
                onClick={() => selectZone(entry.id)}
              >
                {entry.label.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="lighting-controls">
            <div className="field-group">
              <span className="panel-section-label">EFFECT</span>
              <Select
                ariaLabel="Lighting effect"
                value={zone.effect}
                options={effectOptions}
                onChange={(effect) => updateZone(zoneId, { effect })}
              />
            </div>

            {showColor ? (
              <div className="field-group">
                <span className="panel-section-label">COLOR</span>
                <label className="color-picker">
                  <span className="color-picker-swatch" style={{ background: colorHex }} />
                  <span className="color-picker-hex">{colorHex.toUpperCase()}</span>
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(event) =>
                      updateZone(zoneId, { color: hexToRgb(event.target.value) })
                    }
                  />
                </label>
              </div>
            ) : zone.effect === "color_cycle" ? (
              <div className="field-group">
                <span className="panel-section-label">COLOR</span>
                <div className="color-cycle-preview" />
              </div>
            ) : null}

            {showRate ? (
              <div className="field-group">
                <div className="slider-label-row">
                  <span className="panel-section-label">EFFECT RATE</span>
                  <span className="slider-value">{zone.rate_ms}ms</span>
                </div>
                <input
                  className="range-input"
                  type="range"
                  min={500}
                  max={20000}
                  step={500}
                  value={zone.rate_ms}
                  onChange={(event) =>
                    updateZone(zoneId, { rate_ms: Number(event.target.value) })
                  }
                />
              </div>
            ) : null}

            {showBrightness ? (
              <div className="field-group">
                <div className="slider-label-row">
                  <span className="panel-section-label">EFFECT BRIGHTNESS</span>
                  <span className="slider-value">{zone.brightness}%</span>
                </div>
                <input
                  className="range-input"
                  type="range"
                  min={0}
                  max={100}
                  value={zone.brightness}
                  onChange={(event) =>
                    updateZone(zoneId, { brightness: Number(event.target.value) })
                  }
                />
              </div>
            ) : null}
          </div>

          <button className="restore-button sync-zones-button" onClick={syncZones}>
            <Layers3 size={14} />
            SYNC LIGHTING ZONES
          </button>

          <div className="lighting-summary">
            <span>Current effect</span>
            <strong>{effectLabel(zone.effect)}</strong>
          </div>
        </div>
      </FeaturePanel>

      <div className="lighting-canvas">
        <div
          className="lighting-ambient"
          style={{
            background: `radial-gradient(circle at 50% 43%, ${colorHex}2e 0%, transparent 58%)`,
          }}
        />
        <div className="lighting-stage">
          <MouseLayoutArt
            layout={config.settings.mouse_layout}
            finish={config.settings.mouse_finish}
            primary={primary}
            logo={logo}
          />
        </div>
        <div className="lighting-caption">
          <span className="live-dot" />
          Live preview
          <span className="lighting-caption-zone">
            {zones.find((entry) => entry.id === zoneId)?.label ?? "Zone"} ·{" "}
            {effectLabel(zone.effect)}
          </span>
        </div>
      </div>
    </>
  );
}
