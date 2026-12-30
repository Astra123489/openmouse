import { useEffect, useState } from "react";
import { Cable, Info, Keyboard, RefreshCw, RotateCcw, X } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { Toggle } from "./Toggle";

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

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onMouseDown={() => setOpen(false)}>
      <div
        className="app-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-settings-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <div className="panel-eyebrow">APPLICATION</div>
            <h2 id="app-settings-title">Settings</h2>
          </div>
          <button className="icon-button" aria-label="Close settings" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </header>

        <div className="modal-body">
          <section className="settings-section">
            <div className="panel-eyebrow">STARTUP & BEHAVIOUR</div>
            <div className="setting-row">
              <div>
                <div className="setting-title">Start with Windows</div>
                <div className="setting-caption">Launch the HY 4.1 Flash driver when you sign in.</div>
              </div>
              <Toggle
                checked={config.settings.start_with_windows}
                label="Start with Windows"
                onChange={(value) => updateSettings({ start_with_windows: value })}
              />
            </div>
            <div className="setting-row">
              <div>
                <div className="setting-title">Start minimized</div>
                <div className="setting-caption">
                  Start in the tray when launched by Windows at sign-in.
                </div>
              </div>
              <Toggle
                checked={config.settings.start_minimized}
                label="Start minimized"
                onChange={(value) => updateSettings({ start_minimized: value })}
              />
            </div>
            <div className="setting-row">
              <div>
                <div className="setting-title">Config window</div>
                <div className="setting-caption">
                  Closing this window destroys it completely to free memory. The resident
                  driver keeps your bindings active.
                </div>
              </div>
              <span className="version-chip live-chip">
                <Cable size={11} />
                ON DEMAND
              </span>
            </div>
          </section>

          <section className="settings-section">
            <div className="panel-eyebrow">HARDWARE</div>
            <div className="bridge-status">
              <span
                className={`status-dot ${hardwareConnected ? "connected" : hardwareError ? "error" : "preview"}`}
              />
              <div>
                <div className="setting-title">
                  {hardwareConnected ? "Hardware connected" : "Preview mode"}
                </div>
                <div className="setting-caption">
                  {hardwareConnected
                    ? `${snapshot.devices[0]?.name ?? "Mouse"} · auto-detected by the resident driver over HID++`
                    : hardwareError ?? "Open the desktop app to connect to the mouse."}
                </div>
              </div>
              {hardwareConnected ? (
                <span className="version-chip live-chip">
                  <Cable size={11} />
                  HID++ LIVE
                </span>
              ) : (
                <button className="secondary-button compact-button" onClick={() => void reconnectHardware()}>
                  <RefreshCw size={12} />
                  Reconnect
                </button>
              )}
            </div>
            <div className="bridge-meta">
              <span>{snapshot.devices.length} device detected</span>
              <span>{config.profiles.length} profile{config.profiles.length === 1 ? "" : "s"}</span>
              <span>{config.macros.length} macro{config.macros.length === 1 ? "" : "s"}</span>
            </div>
          </section>

          <section className="settings-section">
            <div className="panel-eyebrow">INPUT SAFETY</div>
            <div className="safety-note">
              <Keyboard size={16} />
              <div>
                <strong>Emergency suspend</strong>
                <p>
                  Press <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>Q</kbd> at any
                  time to pause all remapping. Press it again to resume. Held keys are released
                  when remapping is paused.
                </p>
              </div>
            </div>
            <div className="safety-note">
              <Info size={16} />
              <div>
                <strong>Running in the background</strong>
                <p>
                  The resident driver owns the hooks, tray icon and device state. Closing this
                  window destroys it completely so it uses no memory while closed; reopen it
                  from the tray to edit again.
                </p>
              </div>
            </div>
          </section>

          <section className="settings-section settings-section-last">
            <div className="panel-eyebrow">LOCAL DATA</div>
            <div className="reset-row">
              <div>
                <div className="setting-title">Reset configuration</div>
                <div className="setting-caption">
                  Delete local profiles, macros, and lighting settings on this computer.
                </div>
              </div>
              <button
                className={`danger-button${confirmReset ? " confirming" : ""}`}
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  void resetLocalData();
                }}
              >
                <RotateCcw size={13} />
                {confirmReset ? "Click again to reset" : "Reset local data"}
              </button>
            </div>
          </section>

          <div className="about-note">
            <Info size={14} />
            <span>HY 4.1 Flash {snapshot.agent_version} · Universal mouse configuration for Windows</span>
          </div>
        </div>
      </div>
    </div>
  );
}
