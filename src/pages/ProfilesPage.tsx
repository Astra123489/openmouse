import { AppProfileBinding, Button, Card, MomentaryToggle, ProfileSwitcher } from "nori-ui";
import { useApp } from "../lib/context";

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function ProfilesPage() {
  const { state, config, setActiveProfile, setLocked, profileLocked, updateConfig, notify } = useApp();
  const profiles = (arr(obj(config).profiles) as Array<Record<string, unknown>>).map((p) => ({
    id: String(p.id ?? ""),
    name: String(p.name ?? p.id ?? ""),
    description: typeof p.description === "string" ? p.description : undefined,
  }));
  const apps = (arr(obj(config).applications) as Array<Record<string, unknown>>).map((a) => ({
    id: String(a.id ?? ""),
    name: String(a.name ?? a.process ?? ""),
    process: String(a.process ?? ""),
    activeProfileId: String(a.active_profile_id ?? ""),
  }));
  const deviceId = state.devices[0]?.id ?? "desktop";

  const exportConfig = () => {
    if (!config) return;
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hy4flash-config.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const importConfig = async (file: File) => {
    const parsed = JSON.parse(await file.text()) as unknown;
    await updateConfig(parsed);
  };

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Profiles</h1>
        <p className="hy4-sub">Automatic per-game switching driven by the resident Rust driver, never by a WebView timer.</p>
      </div>
      <Card title="Active profile">
        <ProfileSwitcher
          profiles={profiles}
          activeId={state.active_profile_id ?? undefined}
          locked={profileLocked}
          onSelect={(id) => void setActiveProfile(deviceId, id)}
          onLock={(locked) => void setLocked(locked)}
          bindings={apps.map((a) => ({ app: a.name, profileId: a.activeProfileId }))}
        />
      </Card>
      <Card title="Lock profile switching" caption="hold or toggle">
        <MomentaryToggle
          active={profileLocked}
          mode="toggle"
          onChange={(locked) => void setLocked(locked)}
          label="Lock active profile"
        />
      </Card>
      <Card title="Import / export">
        <div className="hy4-row">
          <Button variant="secondary" onClick={exportConfig}>Export config JSON</Button>
          <label className="nori-button">
            Import config JSON
            <input
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importConfig(file).catch(() => notify("Invalid config file", "danger"));
              }}
            />
          </label>
        </div>
      </Card>
      <Card title="Application bindings">
        <AppProfileBinding
          apps={apps.map((a) => ({ ...a, profileId: a.activeProfileId }))}
          profiles={profiles.map((p) => ({ id: p.id, name: p.name }))}
          onBind={(_appId, profileId) => {
            if (profileId) void setActiveProfile(deviceId, profileId);
          }}
        />
      </Card>
    </div>
  );
}
