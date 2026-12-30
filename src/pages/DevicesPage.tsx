import { Badge, Button, Card, DetectorStatus, DeviceTile, EmptyState, HookHealthIndicator, Stat } from "nori-ui";
import { useApp } from "../lib/context";

export function DevicesPage() {
  const { state, selectedDeviceId, setSelectedDeviceId, refresh, notify } = useApp();
  const devices = state.devices;

  const tiles = devices.map((device) => ({
    id: device.id,
    name: device.name,
    vendor: device.vendor,
    vid: device.vid.toString(16).padStart(4, "0"),
    pid: device.pid.toString(16).padStart(4, "0"),
    connection: device.connection === "bluetooth" ? "bt" : device.connection === "receiver_2_4g" ? "2.4g" : "usb",
    battery: device.battery,
    activeProfile: state.active_profile_id,
    pollingHz: null,
    support: device.support === "read_only" ? "read-only" : device.support,
  })) satisfies Parameters<typeof DeviceTile>[0]["device"][];

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Detected devices</h1>
        <p className="hy4-sub">Auto-detected over HID. No manual device picker, no drag-and-drop layout, no artwork selection.</p>
      </div>

      <DetectorStatus
        state={devices.length ? "connected" : "no-device"}
        message={devices.length ? undefined : "No supported mouse detected. Plug in a mouse or wireless receiver."}
        deviceCount={devices.length}
        lastScanAt={new Date()}
        onRetry={() => void refresh()}
      />

      <div className="hy4-grid">
        <Stat label="Vendor entries" value="58" caption="from @openmouse/protocol 0.95.0" />
        <Stat label="HID filters" value="810" caption="auto-detection registry" />
        <Stat label="Driver RAM" value={state.health.driver_rss_kb ? `${(state.health.driver_rss_kb / 1024).toFixed(1)} MB` : "–"} caption="resident process" />
        <Stat label="Uptime" value={`${state.health.uptime_sec}s`} caption="native driver" />
      </div>

      <Card title="Connected mice">
        {tiles.length ? (
          <div className="hy4-grid">
            {tiles.map((tile, index) => (
              <DeviceTile
                key={tile.id}
                device={tile}
                selected={devices[index].id === selectedDeviceId}
                onSelect={() => setSelectedDeviceId(devices[index].id)}
                onOpen={() => {
                  setSelectedDeviceId(devices[index].id);
                  notify(`Selected ${devices[index].name}`, "info");
                }}
                onDiagnose={() => notify(`VID ${tile.vid}:PID ${tile.pid}`, "info")}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No device connected"
            description="Supported mice are detected automatically on startup and on hotplug."
          />
        )}
      </Card>

      <HookHealthIndicator
        health={{
          hookInstalled: state.health.hook_installed,
          watchdogRestarts: state.health.watchdog_restarts,
          droppedEvents: state.health.dropped_events,
          uptimeSec: state.health.uptime_sec,
          driverRssKb: state.health.driver_rss_kb,
          lastHookLostAt: state.health.last_hook_lost_at,
        }}
        onDiagnose={() => void refresh()}
      />

      <Card title="Detection contract" caption="what changed from the old build">
        <div className="hy4-row">
          <Badge tone="accent">Auto-detection</Badge>
          <Badge tone="accent">Focusless overlay</Badge>
          <Badge>No drag-and-drop</Badge>
          <Badge>No mouse illustrations</Badge>
          <Button variant="secondary" size="sm" onClick={() => void refresh()}>
            Rescan HID
          </Button>
        </div>
      </Card>
    </div>
  );
}
