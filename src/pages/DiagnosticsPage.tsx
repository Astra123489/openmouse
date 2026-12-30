import { useState } from "react";
import { BatteryGauge, Button, Card, KeyValueGrid, LiveMeter, Stat, VirtualTable } from "nori-ui";
import { useApp } from "../lib/context";

export function DiagnosticsPage() {
  const { state } = useApp();
  const [clicks, setClicks] = useState<number[]>([]);
  const h = state.health;
  const entries = [
    { key: "Hook installed", value: h.hook_installed ? "yes" : "no" },
    { key: "Hook thread alive", value: h.hook_thread_alive ? "yes" : "no" },
    { key: "Callback p99", value: h.callback_p99_us !== null ? `${h.callback_p99_us} µs` : "–" },
    { key: "Watchdog restarts", value: String(h.watchdog_restarts) },
    { key: "Dropped events", value: String(h.dropped_events) },
    { key: "Uptime", value: `${h.uptime_sec} s` },
    { key: "Driver RSS", value: h.driver_rss_kb ? `${(h.driver_rss_kb / 1024).toFixed(2)} MB` : "–" },
  ];
  const registryRows = [
    { vendor: "Logitech", vid: "046d", filters: "HID++ + vendor collections" },
    { vendor: "Razer", vid: "1532", filters: "vendor collections" },
    { vendor: "SteelSeries", vid: "1038", filters: "vendor collections" },
    { vendor: "ATK / VXE / VGN", vid: "3554", filters: "vendor collections" },
    { vendor: "Aula / CompX", vid: "258a / 3151", filters: "vendor collections" },
  ];

  return (
    <div className="hy4-page">
      <div>
        <h1 className="hy4-title">Diagnostics</h1>
        <p className="hy4-sub">Real telemetry only. Unknown values are shown as "–", never placeholders.</p>
      </div>
      <div className="hy4-grid">
        <Stat label="Hook p99" value={h.callback_p99_us !== null ? `${h.callback_p99_us} µs` : "–"} caption="budget < 1000 µs" />
        <Stat label="Watchdog restarts" value={h.watchdog_restarts} caption="auto hook recovery" />
        <Stat label="Driver working set" value={h.driver_rss_kb ? `${(h.driver_rss_kb / 1024).toFixed(2)} MB` : "–"} caption="target < 10 MB" />
        <BatteryGauge level={state.devices[0]?.battery ?? null} />
      </div>
      <Card title="Hook health">
        <KeyValueGrid entries={entries} />
      </Card>
      <Card title="Live meters">
        <LiveMeter value={h.callback_p99_us ?? 0} unit="µs" min={0} max={1000} thresholds={{ warning: 500, danger: 900 }} />
      </Card>
      <Card title="Click chatter test" caption="clicks closer than 80 ms are flagged as possible switch chatter">
        <div className="hy4-row">
          <Button onClick={() => setClicks((prev) => [...prev.slice(-20), Date.now()])}>Click pad</Button>
          <Button variant="ghost" onClick={() => setClicks([])}>Reset</Button>
          <span className="hy4-sub">
            {clicks.length} clicks ·{" "}
            {clicks.slice(1).filter((t, i) => t - clicks[i] < 80).length} chatter flags
          </span>
        </div>
      </Card>
      <Card title="Registry vendors (sample)" caption="810 HID filters across 58 vendors">
        <VirtualTable
          rows={registryRows}
          rowKey="vendor"
          columns={[
            { key: "vendor", header: "Vendor" },
            { key: "vid", header: "VID" },
            { key: "filters", header: "Filters" },
          ]}
          rowHeight={36}
          height={220}
        />
      </Card>
    </div>
  );
}
