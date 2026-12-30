import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  CommandPalette,
  Sidebar,
  StatusBar,
  StatusDot,
  TitleBar,
  useToast,
  type CommandItem,
  type SidebarItem,
} from "nori-ui";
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
import { DevicesPage } from "./pages/DevicesPage";
import { DeviceSettingsPage } from "./pages/DeviceSettingsPage";
import { MacrosPage } from "./pages/MacrosPage";
import { ProfilesPage } from "./pages/ProfilesPage";
import { WheelPage } from "./pages/WheelPage";
import { ScriptsPage } from "./pages/ScriptsPage";
import { DiagnosticsPage } from "./pages/DiagnosticsPage";
import { SettingsPage } from "./pages/SettingsPage";

const NAV: SidebarItem[] = [
  { value: "devices", label: "Devices", section: "Hardware" },
  { value: "settings-device", label: "DPI & buttons", section: "Hardware" },
  { value: "macros", label: "Macros", section: "Control" },
  { value: "profiles", label: "Profiles", section: "Control" },
  { value: "wheel", label: "Radial wheel", section: "Control" },
  { value: "scripts", label: "Scripts", section: "Advanced" },
  { value: "diagnostics", label: "Diagnostics", section: "Advanced" },
  { value: "settings", label: "Settings", section: "Advanced" },
];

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

export function App() {
  const { toast } = useToast();
  const [page, setPage] = useState("devices");
  const [state, setState] = useState<DriverState>(EMPTY_STATE);
  const [config, setConfig] = useState<Record<string, unknown> | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [profileLocked, setProfileLocked] = useState(false);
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
      const response = await driverRequest({
        type: "device_command",
        device_id: deviceId,
        command,
        value,
      });
      return response;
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

  const commands = useMemo<CommandItem[]>(
    () =>
      NAV.map((item) => ({
        id: item.value,
        label: String(item.label),
        group: item.section,
        onSelect: () => setPage(item.value),
      })),
    [],
  );

  const health = state.health;
  return (
    <AppContext.Provider value={model}>
      <div className="hy4-shell nori-root">
        <TitleBar
          title="HY 4.1 Flash"
          version="4.1.0"
          right={<Badge tone={health.hook_installed ? "accent" : "danger"}>{health.hook_installed ? "Hook active" : "Driver offline"}</Badge>}
        />
        <div className="hy4-body">
          <Sidebar
            items={NAV}
            value={page}
            onValueChange={setPage}
            header={<strong>HY 4.1 Flash</strong>}
            footer={<span className="hy4-sub">Destroy-on-close UI · native driver</span>}
          />
          <main className="hy4-main">
            {page === "devices" && <DevicesPage />}
            {page === "settings-device" && <DeviceSettingsPage />}
            {page === "macros" && <MacrosPage />}
            {page === "profiles" && <ProfilesPage />}
            {page === "wheel" && <WheelPage />}
            {page === "scripts" && <ScriptsPage />}
            {page === "diagnostics" && <DiagnosticsPage />}
            {page === "settings" && <SettingsPage />}
          </main>
        </div>
        <StatusBar
          left={
            <span className="hy4-row">
              <StatusDot tone={health.hook_installed ? "accent" : "danger"} />
              {health.hook_installed ? "Driver connected" : "Driver offline"}
              <span className="hy4-sub">
                {health.callback_p99_us !== null ? `hook p99 ${health.callback_p99_us} µs` : "no hook samples"}
              </span>
            </span>
          }
          right={
            <span className="hy4-row">
              <span className="hy4-sub">
                {health.driver_rss_kb !== null ? `${(health.driver_rss_kb / 1024).toFixed(1)} MB` : "–"}
              </span>
              <Button size="sm" variant="ghost" onClick={() => void refresh()}>
                Refresh
              </Button>
            </span>
          }
        />
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={commands} />
      </div>
    </AppContext.Provider>
  );
}
