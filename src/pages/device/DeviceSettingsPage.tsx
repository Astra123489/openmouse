import { useState } from "react";
import { ArrowLeft, Info, RotateCcw, ScanSearch, ShieldCheck } from "lucide-react";
import { InputLabModal } from "../../components/InputLabModal";
import { OnboardSlotModal } from "../../components/OnboardSlotModal";
import { DeviceMouseArt } from "../../components/DeviceMouseArt";
import { Toggle } from "../../components/Toggle";
import { deviceArtFor } from "../../lib/deviceArt";
import { useAppStore } from "../../store/useAppStore";

export function DeviceSettingsPage() {
  const snapshot = useAppStore((state) => state.snapshot);
  const config = useAppStore((state) => state.config);
  const activeProfileId = useAppStore((state) => state.activeProfileId);
  const profileLocked = useAppStore((state) => state.profileLocked);
  const toggleProfileLock = useAppStore((state) => state.toggleProfileLock);
  const setDeviceTab = useAppStore((state) => state.setDeviceTab);
  const navigate = useAppStore((state) => state.navigate);
  const restoreDefaults = useAppStore((state) => state.restoreDeviceDefaults);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [inputLabOpen, setInputLabOpen] = useState(false);

  const device = snapshot.devices[0];
  const profile = config.profiles.find((entry) => entry.id === activeProfileId) ?? config.profiles[0];
  if (!device) return null;

  const capabilities = device.capabilities;
  const dpiRange = capabilities.dpi_range;

  return (
    <div className="settings-full">
      <button
        className="back-button settings-back"
        aria-label="Back to device"
        onClick={() => setDeviceTab("assignments")}
      >
        <ArrowLeft size={22} />
      </button>

      <div className="settings-firmware">
        <span className="panel-eyebrow">FIRMWARE VERSION</span>
        <strong>
          {device.name} : {device.firmware ?? "Unknown"}
        </strong>
        <span className="firmware-status">FIRMWARE IS UP TO DATE</span>
      </div>

      <div className="settings-hero-title">{device.name}</div>
      <div className="settings-hero">
        <DeviceMouseArt
          device={device}
          art={deviceArtFor(device)}
          primary={profile.lighting.zones.primary}
          logo={profile.lighting.zones.logo}
        />
      </div>

      <div className="settings-columns">
        <section className="settings-info-block">
          <div className="panel-eyebrow">DEVICE INFORMATION</div>
          <dl className="info-list">
            <div>
              <dt>Manufacturer</dt>
              <dd>{device.vendor}</dd>
            </div>
            <div>
              <dt>Connection</dt>
              <dd>{device.transport}</dd>
            </div>
            <div>
              <dt>USB identifier</dt>
              <dd>
                {device.vendor_id.toString(16).toUpperCase().padStart(4, "0")}:
                {device.product_id.toString(16).toUpperCase().padStart(4, "0")}
              </dd>
            </div>
            <div>
              <dt>Protocol</dt>
              <dd>{capabilities.hidpp ? "Logitech HID++ 2.0" : "Standard HID"}</dd>
            </div>
            <div>
              <dt>Buttons</dt>
              <dd>{device.controls.length} programmable controls</dd>
            </div>
            {dpiRange ? (
              <div>
                <dt>DPI range</dt>
                <dd>
                  {dpiRange.min}–{dpiRange.max} ({dpiRange.step} DPI steps)
                </dd>
              </div>
            ) : null}
            {capabilities.report_rates_hz.length ? (
              <div>
                <dt>Report rates</dt>
                <dd>{capabilities.report_rates_hz.join(" / ")} Hz</dd>
              </div>
            ) : null}
            {device.lighting_zones.length ? (
              <div>
                <dt>Lighting zones</dt>
                <dd>{device.lighting_zones.map((zone) => zone.label).join(", ")}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        <section className="settings-info-block">
          <div className="panel-eyebrow">PROFILE BEHAVIOUR</div>
          <div className="setting-row">
            <div>
              <div className="setting-title">Lock active profile</div>
              <div className="setting-caption">Stop applications from switching profiles.</div>
            </div>
            <Toggle checked={profileLocked} onChange={() => toggleProfileLock()} label="Lock active profile" />
          </div>
          <div className="setting-row">
            <div>
              <div className="setting-title">Active profile</div>
              <div className="setting-caption">{profile.name}</div>
            </div>
            <button className="secondary-button compact-button" onClick={() => navigate({ name: "profiles" })}>
              Manage
            </button>
          </div>
          <div className="setting-row">
            <div>
              <div className="setting-title">Assignments</div>
              <div className="setting-caption">
                {Object.keys(profile.assignments.default_layer).length} custom bindings
              </div>
            </div>
            <button className="secondary-button compact-button" onClick={() => setDeviceTab("assignments")}>
              Edit
            </button>
          </div>

          <div className="panel-eyebrow settings-sub-heading">RESET</div>
          <button className="secondary-button reset-device-button" onClick={restoreDefaults}>
            <RotateCcw size={14} />
            Restore DPI and report rate defaults
          </button>

          <div className="panel-eyebrow settings-sub-heading">ONBOARD MEMORY</div>
          <div className="setting-row">
            <div>
              <div className="setting-title">Save profile to mouse</div>
              <div className="setting-caption">
                Store {profile.name}'s button assignments in an onboard slot.
              </div>
            </div>
            <button
              className="secondary-button compact-button"
              onClick={() => setOnboardOpen(true)}
              disabled={!snapshot.devices.length}
            >
              Choose slot
            </button>
          </div>
          <div className="settings-note">
            <ShieldCheck size={13} />
            The selected slot is backed up before writing and verified afterwards. Firmware
            updates are not included.
          </div>

          <div className="panel-eyebrow settings-sub-heading">INPUT LAB</div>
          <div className="setting-row">
            <div>
              <div className="setting-title">Inspect HID inputs</div>
              <div className="setting-caption">
                Read-only inventory of what Windows and HID declare.
              </div>
            </div>
            <button
              className="secondary-button compact-button"
              onClick={() => setInputLabOpen(true)}
            >
              <ScanSearch size={13} />
              Inspect
            </button>
          </div>
          <div className="settings-note">
            <Info size={13} />
            Declared buttons above five are not remappable yet. This is the first step of
            the input-capability work.
          </div>
        </section>
      </div>

      <OnboardSlotModal
        open={onboardOpen}
        profile={profile}
        onClose={() => setOnboardOpen(false)}
      />
      <InputLabModal open={inputLabOpen} onClose={() => setInputLabOpen(false)} />
    </div>
  );
}
