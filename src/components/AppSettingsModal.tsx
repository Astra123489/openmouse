import { useState } from "react";
import { Cable, Info, MousePointerClick, RefreshCw, RotateCcw } from "lucide-react";
import { Alert, Badge, Button, Modal, SegmentedControl, SettingsRow, StatusDot } from "nori-ui";
import { startRebindMode } from "../lib/backend";
import type { UiSkin } from "../lib/types";
import { useAppStore } from "../store/useAppStore";
import { Toggle } from "./Toggle";

const SKIN_OPTIONS = [
  { value: "unihub" as const, label: "UniHub classic" },
  { value: "nori" as const, label: "Nori native" },
];

export function AppSettingsModal() {
  const open = useAppStore((state) => state.appSettingsOpen);
  const setOpen = useAppStore((state) => state.setAppSettingsOpen);
  const config = useAppStore((state) => state.config);
  const snapshot = useAppStore((state) => state.snapshot);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const resetLocalData = useAppStore((state) => state.resetLocalData);
  const hardwareConnected = useAppStore((state) => state.hardwareConnected);
  const hardwareError = useAppStore((state) => state.hardwareError);
  const reconnectHardware = useAppStore((state) => state.reconnectHardware);
  const [confirmReset, setConfirmReset] = useState(false);

  const close = () => {
    setConfirmReset(false);
    setOpen(false);
  };

  const profileCount = config.profiles.length;
  const macroCount = config.macros.length;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Settings"
      description="Application preferences, hardware status and appearance."
      size="lg"
    >
      <section className="settings-modal-section">
        <div className="settings-modal-eyebrow">APPEARANCE</div>
        <SettingsRow
          title="Interface skin"
          description="UniHub classic keeps the dark/cyan Inter look. Nori native uses matte dark surfaces, leaf-green accents, Nunito and squircle corners."
          control={
            <SegmentedControl<UiSkin>
              aria-label="Interface skin"
              size="sm"
              value={config.settings.ui_skin === "nori" ? "nori" : "unihub"}
              onChange={(skin) => updateSettings({ ui_skin: skin })}
              options={SKIN_OPTIONS}
            />
          }
        />
      </section>

      <section className="settings-modal-section">
        <div className="settings-modal-eyebrow">STARTUP &amp; BEHAVIOUR</div>
        <SettingsRow
          title="Start with Windows"
          description="Launch the HY 4.1 Flash driver when you sign in."
          control={
            <Toggle
              checked={config.settings.start_with_windows}
              label="Start with Windows"
              onChange={(value) => updateSettings({ start_with_windows: value })}
            />
          }
        />
        <SettingsRow
          title="Start minimized"
          description="Start in the tray when launched by Windows at sign-in."
          control={
            <Toggle
              checked={config.settings.start_minimized}
              label="Start minimized"
              onChange={(value) => updateSettings({ start_minimized: value })}
            />
          }
        />
        <SettingsRow
          title="Config window"
          description="Closing this window destroys it completely to free memory. The resident driver keeps your bindings active."
          control={
            <Badge tone="neutral">
              <Cable size={11} />
              ON DEMAND
            </Badge>
          }
        />
      </section>

      <section className="settings-modal-section">
        <div className="settings-modal-eyebrow">HARDWARE</div>
        <SettingsRow
          title={hardwareConnected ? "Hardware connected" : "Preview mode"}
          description={
            hardwareConnected
              ? `${snapshot.devices[0]?.name ?? "Mouse"} · auto-detected by the resident driver over HID++`
              : hardwareError ?? "Open the desktop app to connect to the mouse."
          }
          icon={
            <StatusDot
              tone={hardwareConnected ? "accent" : hardwareError ? "danger" : "warning"}
              size={8}
              pulse={hardwareConnected}
            />
          }
          capability={
            <span className="settings-modal-note">
              {snapshot.devices.length} device detected · {profileCount} profile
              {profileCount === 1 ? "" : "s"} · {macroCount} macro{macroCount === 1 ? "" : "s"}
            </span>
          }
          control={
            hardwareConnected ? (
              <Badge tone="accent">
                <Cable size={11} />
                HID++ LIVE
              </Badge>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw size={12} />}
                onClick={() => void reconnectHardware()}
              >
                Reconnect
              </Button>
            )
          }
        />
      </section>

      <section className="settings-modal-section">
        <div className="settings-modal-eyebrow">INPUT SAFETY</div>
        <div className="settings-modal-stack">
          <Alert tone="info" title="Emergency suspend">
            Press <kbd className="settings-modal-kbd">Ctrl</kbd> +{" "}
            <kbd className="settings-modal-kbd">Alt</kbd> +{" "}
            <kbd className="settings-modal-kbd">Shift</kbd> +{" "}
            <kbd className="settings-modal-kbd">Q</kbd> at any time to pause all remapping. Press
            it again to resume. Held keys are released when remapping is paused.
          </Alert>
          <SettingsRow
            title="Rebind mode (30 seconds)"
            description="Pass raw mouse buttons through so a game's key binder sees Middle Mouse instead of the keys we inject. Press Ctrl+Alt+Shift+R or click here, then bind your button in the game. Press again to exit early."
            control={
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<MousePointerClick size={13} />}
                onClick={() => {
                  void startRebindMode().catch(() => {
                    useAppStore
                      .getState()
                      .notify("Rebind mode requires the resident driver", "error");
                  });
                  useAppStore
                    .getState()
                    .notify("Raw mouse buttons active for 30 s — bind your button now");
                }}
              >
                Start
              </Button>
            }
          />
          <Alert tone="neutral" title="Running in the background">
            The resident driver owns the hooks, tray icon and device state. Closing this window
            destroys it completely so it uses no memory while closed; reopen it from the tray to
            edit again.
          </Alert>
        </div>
      </section>

      <section className="settings-modal-section">
        <div className="settings-modal-eyebrow">LOCAL DATA</div>
        <SettingsRow
          title="Reset configuration"
          description="Delete local profiles, macros, and lighting settings on this computer."
          control={
            <Button
              variant={confirmReset ? "danger" : "secondary"}
              size="sm"
              leftIcon={<RotateCcw size={13} />}
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                void resetLocalData();
              }}
            >
              {confirmReset ? "Click again to reset" : "Reset local data"}
            </Button>
          }
        />
      </section>

      <div className="settings-modal-about">
        <Info size={14} />
        <span>HY 4.1 Flash {snapshot.agent_version} · Universal mouse configuration for Windows</span>
      </div>
    </Modal>
  );
}
