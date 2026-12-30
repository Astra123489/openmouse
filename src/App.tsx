import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Badge,
  CommandPalette,
  Modal,
  useToast,
  type CommandItem,
} from "nori-ui";
import {
  ArrowLeftIcon,
  CableIcon,
  CloseIcon,
  CrosshairIcon,
  LockIcon,
  MaximizeIcon,
  MinimizeIcon,
  MousePointerIcon,
  SettingsIcon,
  SunIcon,
  WheelIcon,
} from "./components/Icons";
import { ProfileSwitcher } from "./components/ProfileSwitcher";
import { AppContext, type AppModel } from "./lib/context";
import {
  driverRequest,
  driverRunning,
  fetchConfig,
  fetchState,
  launchDriver,
  saveConfig,
  type DriverState,
} from "./lib/driver";
import { DevicesHome } from "./pages/DevicesPage";
import { DeviceSettingsPage } from "./pages/DeviceSettingsPage";
import { MacrosPage } from "./pages/MacrosPage";
import { ProfilesPage } from "./pages/ProfilesPage";
import { WheelPage } from "./pages/WheelPage";
import { ScriptsPage } from "./pages/ScriptsPage";
import { DiagnosticsPage } from "./pages/DiagnosticsPage";
import { SettingsPage } from "./pages/SettingsPage";

type TopRoute = "devices" | "profiles" | "scripts";
type DeviceTab = "dpi" | "assignments" | "lighting" | "wheel" | "settings" | "macros";
type SettingsTab = "settings" | "diagnostics";

const DEVICE_TABS: Array<{ tab: DeviceTab; label: string; icon: typeof CrosshairIcon }> = [
  { tab: "dpi", label: "Sensitivity (DPI)", icon: CrosshairIcon },
  { tab: "assignments", label: "Assignments", icon: MousePointerIcon },
  { tab: "lighting", label: "Lighting", icon: SunIcon },
  { tab: "wheel", label: "Macro Wheel", icon: WheelIcon },
];

const PANEL_COPY: Record<DeviceTab, { title: string; tabs: string[]; description: string; links: string[] }> = {
  dpi: {
    title: "Sensitivity",
    tabs: ["DPI", "POLLING", "SENSOR"],
    description: "Choose DPI stages, polling rate and sensor tuning for the active profile.",
    links: ["DPI stages", "Polling & sensor", "Sensor tuning"],
  },
  assignments: {
    title: "Assignments",
    tabs: ["BUTTONS", "MACROS", "ACTIONS"],
    description: "Click a detected button to assign an action. Button layout comes from the detected mouse.",
    links: ["Button assignments", "Edit macros"],
  },
  lighting: {
    title: "Lighting",
    tabs: ["EFFECT", "ZONES"],
    description: "Configure lighting effects for supported devices. Unsupported effects stay read-only.",
    links: ["Lighting effect"],
  },
  wheel: {
    title: "Macro Wheel",
    tabs: ["SEGMENTS", "OVERLAY"],
    description: "Hold the wheel activation button to open the focusless radial menu.",
    links: ["Wheel segments", "Overlay preview"],
  },
  settings: {
    title: "Device Settings",
    tabs: ["IDENTITY", "HARDWARE"],
    description: "Auto-detected device identity, capabilities and hardware read commands.",
    links: ["Device identity", "Hardware queries"],
  },
  macros: {
    title: "Macros",
    tabs: ["STEPS", "SAVE"],
    description: "Record steps and save repeatable sequences to the active configuration.",
    links: ["Macro steps", "Save macro"],
  },
};

const EMPTY_STATE: DriverState = {
  devices: [],
  active_profile_id: null,
  health: {
    hook_installed: false,
    hook_thread_alive: false,
    callback_p99_us: null,
    callback_max_us: null,
    dropped_events: 0,
    watchdog_restarts: 0,
    uptime_sec: 0,
    driver_rss_kb: null,
    last_hook_lost_at: null,
  },
};

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function App() {
  const { toast } = useToast();
  const [topRoute, setTopRoute] = useState<TopRoute>("devices");
  const [deviceOpen, setDeviceOpen] = useState(false);
  const [deviceTab, setDeviceTab] = useState<DeviceTab>("assignments");
  const [state, setState] = useState<DriverState>(EMPTY_STATE);
  const [config, setConfig] = useState<Record<string, unknown> | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [profileLocked, setProfileLocked] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("settings");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const notify = useCallback(
    (message: string, tone: "accent" | "info" | "warning" | "danger" = "info") => {
      toast({ title: message, tone });
    },
    [toast],
  );

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setState(next);
      setConfig(await fetchConfig());
      setSelectedDeviceId((current) => current ?? next.devices[0]?.id ?? null);
    } catch {
      // Driver may be restarting; keep last known state.
    }
  }, []);

  useEffect(() => {
    void (async () => {
      if (!(await driverRunning())) {
        try {
          await launchDriver();
          notify("Resident driver started", "accent");
        } catch {
          notify("Driver is not running yet", "warning");
        }
      }
      await refresh();
    })();
    const timer = window.setInterval(() => void refresh(), 1000);
    return () => window.clearInterval(timer);
  }, [refresh, notify]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const updateConfig = useCallback(
    async (next: unknown) => {
      const result = await saveConfig(next);
      if (result) setState(result);
      setConfig(await fetchConfig());
      notify("Configuration saved to driver", "accent");
    },
    [notify],
  );

  const setActiveProfile = useCallback(
    async (deviceId: string, profileId: string) => {
      await driverRequest({ type: "select_profile", device_id: deviceId, profile_id: profileId });
      await refresh();
      notify("Profile switched", "accent");
    },
    [refresh, notify],
  );

  const setLocked = useCallback(
    async (locked: boolean) => {
      setProfileLocked(locked);
      await driverRequest({ type: "set_profile_locked", locked });
      notify(locked ? "Profile locked" : "Profile unlocked", "info");
    },
    [notify],
  );

  const deviceCommand = useCallback(
    async (deviceId: string, command: string, value: unknown = {}) => {
      return driverRequest({ type: "device_command", device_id: deviceId, command, value });
    },
    [],
  );

  const model = useMemo<AppModel>(
    () => ({
      state,
      config,
      selectedDeviceId,
      setSelectedDeviceId,
      profileLocked,
      refresh,
      updateConfig,
      setActiveProfile,
      setLocked,
      deviceCommand,
      notify,
    }),
    [
      state,
      config,
      selectedDeviceId,
      profileLocked,
      refresh,
      updateConfig,
      setActiveProfile,
      setLocked,
      deviceCommand,
      notify,
    ],
  );

  const profiles = (arr(obj(config).profiles) as Array<Record<string, unknown>>).map((p) => ({
    id: String(p.id ?? ""),
    name: String(p.name ?? p.id ?? ""),
  }));
  const activeDevice = state.devices.find((d) => d.id === selectedDeviceId) ?? state.devices[0];

  const goHome = () => {
    setTopRoute("devices");
    setDeviceOpen(false);
  };
  const openDevice = (tab: DeviceTab = "assignments") => {
    setTopRoute("devices");
    setDeviceOpen(true);
    setDeviceTab(tab);
  };

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: "devices", label: "Devices", group: "Navigate", onSelect: goHome },
      { id: "profiles", label: "Profiles", group: "Navigate", onSelect: () => { setTopRoute("profiles"); setDeviceOpen(false); } },
      { id: "scripts", label: "Scripts", group: "Navigate", onSelect: () => { setTopRoute("scripts"); setDeviceOpen(false); } },
      ...DEVICE_TABS.map((item) => ({
        id: `device-${item.tab}`,
        label: item.label,
        group: "Selected device",
        onSelect: () => openDevice(item.tab),
      })),
      { id: "settings", label: "Settings & diagnostics", group: "Application", onSelect: () => setSettingsOpen(true) },
    ],
    [],
  );

  const health = state.health;
  const panel = PANEL_COPY[deviceTab];

  return (
    <AppContext.Provider value={model}>
      <div className="uh-app nori-root">
        <div className="uh-window-controls" data-tauri-drag-region>
          <button
            className="uh-window-control"
            aria-label="Minimize"
            onClick={() => void getCurrentWindow().minimize()}
          >
            <MinimizeIcon />
          </button>
          <button
            className="uh-window-control"
            aria-label="Maximize"
            onClick={() => void getCurrentWindow().toggleMaximize()}
          >
            <MaximizeIcon />
          </button>
          <button
            className="uh-window-control is-close"
            aria-label="Close"
            onClick={() => void getCurrentWindow().close()}
          >
            <CloseIcon />
          </button>
        </div>

        {!deviceOpen && (
          <header className="uh-top-nav" data-tauri-drag-region>
            <div className="uh-top-nav-left">
              <button className="uh-brand" onClick={goHome} aria-label="HY 4.1 Flash home">
                <span className="uh-brand-mark"><span className="uh-brand-diamond" /></span>
                <span className="uh-brand-wordmark">HY 4.1 FLASH</span>
              </button>
              <nav className="uh-primary-nav" aria-label="Primary">
                <button
                  className={`uh-nav-item${topRoute === "devices" ? " active" : ""}`}
                  onClick={goHome}
                >
                  Devices
                </button>
                <button
                  className={`uh-nav-item${topRoute === "profiles" ? " active" : ""}`}
                  onClick={() => { setTopRoute("profiles"); setDeviceOpen(false); }}
                >
                  Profiles
                </button>
                <button
                  className={`uh-nav-item${topRoute === "scripts" ? " active" : ""}`}
                  onClick={() => { setTopRoute("scripts"); setDeviceOpen(false); }}
                >
                  Scripts
                </button>
              </nav>
            </div>
            <div className="uh-top-nav-right">
              <ProfileSwitcher
                profiles={profiles}
                activeId={state.active_profile_id}
                locked={profileLocked}
                onChange={(id) => void setActiveProfile(selectedDeviceId ?? "", id)}
              />
              {profiles.length === 0 ? (
                <Badge tone={health.hook_installed ? "accent" : "danger"}>
                  {health.hook_installed ? "Hook active" : "Driver offline"}
                </Badge>
              ) : null}
              <button
                className="uh-icon-button"
                aria-label="Settings"
                title="Settings & diagnostics"
                onClick={() => setSettingsOpen(true)}
              >
                <SettingsIcon />
              </button>
            </div>
          </header>
        )}

        <div className="uh-route-view" key={`${topRoute}-${deviceOpen ? deviceTab : "list"}`}>
          {topRoute === "devices" && !deviceOpen && (
            <DevicesHome onOpenDevice={openDevice} />
          )}

          {topRoute === "devices" && deviceOpen && activeDevice && (
            <div className="uh-device-page">
              <header className="uh-device-header" data-tauri-drag-region>
                <div className="uh-device-header-left">
                  <button className="uh-back-button" aria-label="Back to devices" onClick={goHome}>
                    <ArrowLeftIcon />
                  </button>
                  <h1 className="uh-device-title">{activeDevice.name}</h1>
                </div>
                <div className="uh-device-header-right">
                  <ProfileSwitcher
                    profiles={profiles}
                    activeId={state.active_profile_id}
                    locked={profileLocked}
                    onChange={(id) => void setActiveProfile(activeDevice.id, id)}
                  />
                </div>
              </header>

              <aside className="uh-device-rail" aria-label="Device settings navigation">
                <div className="uh-device-rail-main">
                  {DEVICE_TABS.map(({ tab, label, icon: Icon }) => (
                    <button
                      key={tab}
                      className={`uh-rail-button${deviceTab === tab ? " active" : ""}`}
                      aria-label={label}
                      data-tooltip={label}
                      onClick={() => setDeviceTab(tab)}
                    >
                      <Icon />
                    </button>
                  ))}
                </div>
                <button
                  className={`uh-rail-button${deviceTab === "settings" ? " active" : ""}`}
                  aria-label="Device Settings"
                  data-tooltip="Device Settings"
                  onClick={() => setDeviceTab("settings")}
                >
                  <SettingsIcon size={22} />
                </button>
              </aside>

              <div className="uh-device-content">
                <aside className="uh-feature-panel">
                  <div className="uh-feature-panel-header">
                    <h2>{panel.title}</h2>
                    <button
                      className={`uh-panel-lock${profileLocked ? " locked" : ""}`}
                      aria-label={profileLocked ? "Unlock profile" : "Lock profile"}
                      title={profileLocked ? "Unlock profile" : "Lock profile"}
                      onClick={() => void setLocked(!profileLocked)}
                    >
                      <LockIcon />
                    </button>
                  </div>
                  <div className="uh-feature-panel-body">
                    <div className="uh-panel-tabs">
                      {panel.tabs.map((tab, i) => (
                        <button
                          key={tab}
                          className={`uh-panel-tab${i === 0 ? " active" : ""}`}
                          onClick={() => {
                            if (tab === "MACROS") setDeviceTab("macros");
                            else if (tab === "BUTTONS" || tab === "ACTIONS") setDeviceTab("assignments");
                            else if (tab === "ZONES" || tab === "OVERLAY" || tab === "SAVE") setDeviceTab(deviceTab);
                            else if (tab === "POLLING" || tab === "SENSOR") setDeviceTab("dpi");
                            else if (tab === "HARDWARE") setDeviceTab("settings");
                          }}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                    <p className="uh-panel-description">{panel.description}</p>
                    <div className="uh-panel-section-label">On this page</div>
                    {panel.links.map((link) => (
                      <button
                        key={link}
                        className="uh-panel-link"
                        onClick={() => {
                          if (link === "Edit macros") setDeviceTab("macros");
                          else if (link === "Button assignments") setDeviceTab("assignments");
                          else if (link === "Wheel segments" || link === "Overlay preview") setDeviceTab("wheel");
                          else if (link === "Device identity" || link === "Hardware queries") setDeviceTab("settings");
                          else setDeviceTab("dpi");
                        }}
                      >
                        {link}
                      </button>
                    ))}
                    {deviceTab === "macros" ? (
                      <button className="uh-panel-link" onClick={() => setDeviceTab("assignments")}>
                        Back to assignments
                      </button>
                    ) : null}
                  </div>
                  <div className="uh-test-input">
                    <div className="uh-panel-section-label" style={{ marginTop: 0 }}>TEST INPUT</div>
                    <div className="uh-test-input-body">
                      <CableIcon />
                      <span>{activeDevice.vendor} · {activeDevice.connection}</span>
                    </div>
                    <div className="uh-test-input-caption">Auto-detected via HID. No manual picker.</div>
                  </div>
                </aside>

                <main className="uh-device-stage">
                  {deviceTab === "macros" ? <MacrosPage /> : null}
                  {deviceTab === "wheel" ? <WheelPage /> : null}
                  {(deviceTab === "dpi" || deviceTab === "assignments" || deviceTab === "lighting" || deviceTab === "settings") && (
                    <DeviceSettingsPage section={deviceTab} />
                  )}
                </main>
              </div>
            </div>
          )}

          {topRoute === "profiles" && (
            <div className="uh-page-frame">
              <main className="uh-standard-main">
                <div className="uh-page-heading">
                  <div>
                    <h1>Profiles</h1>
                    <p>Per-app and game profile bindings, lock and import/export.</p>
                  </div>
                </div>
                <div className="uh-standard-content"><ProfilesPage /></div>
              </main>
            </div>
          )}

          {topRoute === "scripts" && (
            <div className="uh-page-frame">
              <main className="uh-standard-main">
                <div className="uh-page-heading">
                  <div>
                    <h1>Scripts</h1>
                    <p>Optional on-demand Python scripts. No bundled runtime.</p>
                  </div>
                </div>
                <div className="uh-standard-content"><ScriptsPage /></div>
              </main>
            </div>
          )}
        </div>

        <Modal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          title="Settings"
          description="HY 4.1 Flash · native driver + on-demand config window"
          size="lg"
        >
          <div className="uh-settings-tabs">
            <button
              className={`uh-settings-tab${settingsTab === "settings" ? " active" : ""}`}
              onClick={() => setSettingsTab("settings")}
            >
              Settings
            </button>
            <button
              className={`uh-settings-tab${settingsTab === "diagnostics" ? " active" : ""}`}
              onClick={() => setSettingsTab("diagnostics")}
            >
              Diagnostics
            </button>
          </div>
          <div className="uh-settings-modal-body">
            {settingsTab === "settings" ? <SettingsPage /> : <DiagnosticsPage />}
          </div>
        </Modal>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={commands} />
      </div>
    </AppContext.Provider>
  );
}
