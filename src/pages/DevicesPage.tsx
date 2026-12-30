import { CableIcon, MousePointerIcon } from "../components/Icons";
import { useApp } from "../lib/context";

interface DevicesHomeProps {
  onOpenDevice: (tab?: "dpi" | "assignments" | "lighting" | "wheel" | "settings") => void;
}

export function DevicesHome({ onOpenDevice }: DevicesHomeProps) {
  const { state } = useApp();
  const devices = state.devices;

  return (
    <div className="uh-page-frame">
      <main className="uh-home-main">
        {devices.length ? (
          <div className="uh-device-collection">
            {devices.map((device) => {
              const connection =
                device.connection === "bluetooth" ? "Bluetooth" : device.connection === "receiver_2_4g" ? "2.4 GHz" : "USB";
              return (
                <div className="uh-device-card" key={device.id}>
                  <button className="uh-device-card-open" onClick={() => onOpenDevice("assignments")}>
                    <span className="uh-device-card-top">
                      <span className="uh-device-card-name">{device.name}</span>
                      <span className="uh-device-card-connection">
                        <CableIcon />
                        {connection}
                      </span>
                    </span>
                    <span className="uh-device-card-stage">
                      <span className="uh-device-card-glow" />
                      <span className="uh-device-card-ring">
                        <MousePointerIcon size={44} strokeWidth={1.3} />
                      </span>
                    </span>
                    <span className="uh-device-card-footer">
                      <span className="uh-device-card-vendor">{device.vendor}</span>
                      <span className="uh-device-card-model">
                        Auto-detected · {device.buttons.length} buttons
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="uh-empty-home">
            <MousePointerIcon size={28} strokeWidth={1.6} />
            <h2>No mouse detected</h2>
            <p>Connect a mouse to get started.</p>
          </div>
        )}
      </main>
    </div>
  );
}
