import { useEffect } from "react";
import { Layers3 } from "lucide-react";
import { Button, ColorPicker, Slider, Tabs } from "nori-ui";
import { FeaturePanel } from "../../components/FeaturePanel";
import { DeviceMouseArt } from "../../components/DeviceMouseArt";
import { Select } from "../../components/Select";
import { effectLabel, hexToRgb, rgbToHex } from "../../lib/actions";
import { deviceArtFor } from "../../lib/deviceArt";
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
  const art = deviceArtFor(device);

  return (
    <>
      <FeaturePanel title="LIGHTSYNC">
        <div className="simple-panel lighting-panel">
          <Tabs
            aria-label="Lighting zone"
            value={zoneId}
            onValueChange={(id) => selectZone(id)}
            items={zones.map((entry) => ({ value: entry.id, label: entry.label.toUpperCase() }))}
          />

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
                <ColorPicker
                  value={colorHex}
                  onChange={(hex) => updateZone(zoneId, { color: hexToRgb(hex) })}
                />
              </div>
            ) : zone.effect === "color_cycle" ? (
              <div className="field-group">
                <span className="panel-section-label">COLOR</span>
                <div className="color-cycle-preview" />
              </div>
            ) : null}

            {showRate ? (
              <div className="field-group">
                <Slider
                  label="EFFECT RATE"
                  showValue
                  formatValue={(value) => `${value}ms`}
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
                <Slider
                  label="EFFECT BRIGHTNESS"
                  showValue
                  formatValue={(value) => `${value}%`}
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

          <Button
            variant="secondary"
            size="sm"
            fullWidth
            leftIcon={<Layers3 size={14} />}
            onClick={syncZones}
          >
            SYNC LIGHTING ZONES
          </Button>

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
          <DeviceMouseArt
            device={device}
            art={art}
            primary={profile.lighting.zones.primary}
            logo={profile.lighting.zones.logo}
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
