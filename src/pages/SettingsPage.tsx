import { Alert, Card, SettingsRow, StatusDot } from "nori-ui";
import { useApp } from "../lib/context";

export function SettingsPage() {
  const { state, refresh } = useApp();
  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Settings</h1>
        <p className="hy4-sub">HY 4.1 Flash · destroy-on-close config window</p>
      </div>
      <Alert tone="success" title="Strict destroy-on-close">
        This window is destroyed when closed. WebView2 is not resident during gameplay; the native Rust driver owns the tray, hooks and HID detection at ~3–8 MB.
      </Alert>
      <Card title="Runtime">
        <SettingsRow
          title="Resident driver"
          description="Named pipe \\.\pipe\hy4flash"
          control={<span className="hy4-row"><StatusDot tone={state.health.hook_installed ? "accent" : "danger"} />{state.health.hook_installed ? "Connected" : "Offline"}</span>}
        />
        <SettingsRow
          title="Registry"
          description="Generated from @openmouse/protocol 0.95.0"
          control="810 filters / 58 vendors"
        />
        <SettingsRow
          title="Telemetry"
          description="No PostHog, no analytics, no account"
          control="Off"
        />
      </Card>
      <Card title="Maintenance">
        <button className="nori-button" onClick={() => void refresh()}>Refresh state</button>
      </Card>
    </div>
  );
}
