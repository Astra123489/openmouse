import { useMemo, useState } from 'react';
import {
  ActionPicker,
  AppProfileBinding,
  BatteryGauge,
  ButtonMapGrid,
  CapabilityBadge,
  CodeEditor,
  DetectorStatus,
  DeviceTile,
  DpiStageEditor,
  HookHealthIndicator,
  KeyValueGrid,
  LightingEffectEditor,
  LiveMeter,
  LogConsole,
  MacroStepList,
  MomentaryToggle,
  MouseButtonRecorder,
  PollingRateSelector,
  ProfileSwitcher,
  SettingsRow,
  Switch,
  TrayMenuDescriptor,
  VirtualTable,
  WheelMenuEditor,
  buildTrayMenuDescriptor,
  summarizeAction,
  type Action,
  type BindableApp,
  type ButtonMapEntry,
  type DetectedDevice,
  type DpiStage,
  type LightingConfig,
  type LogEntry,
  type MacroStep,
  type TableColumn,
  type WheelSegment,
} from '../src';

const DEVICES: DetectedDevice[] = [
  {
    id: 'gpx',
    name: 'Logitech G Pro X Superlight',
    vendor: 'Logitech',
    vid: '046d',
    pid: 'c52b',
    connection: '2.4g',
    battery: 72,
    charging: false,
    activeProfile: 'Valorant',
    dpi: 1600,
    pollingHz: 1000,
    support: 'verified',
  },
  {
    id: 'vxe',
    name: 'VXE R1 Pro',
    vendor: 'VXE',
    vid: '373b',
    pid: '1086',
    connection: 'usb',
    activeProfile: null,
    dpi: 3200,
    pollingHz: 4000,
    support: 'experimental',
  },
  {
    id: 'generic',
    name: 'USB Optical Mouse',
    vendor: 'Generic',
    vid: '1bcf',
    pid: '0005',
    connection: 'usb',
    support: 'unsupported',
  },
];

const INITIAL_BUTTONS: ButtonMapEntry[] = [
  { id: 'lmb', label: 'LMB', group: 'Primary', assigned: { category: 'mouse', label: 'Left', value: 'Left' }, supported: true },
  { id: 'rmb', label: 'RMB', group: 'Primary', assigned: { category: 'mouse', label: 'Right', value: 'Right' }, supported: true },
  { id: 'mmb', label: 'MMB', group: 'Primary', assigned: { category: 'wheel', label: 'Wheel Up', value: 'WheelUp' }, supported: true },
  { id: 'back', label: 'Back', group: 'Side', assigned: { category: 'combo', label: 'Ctrl+C', value: 'Ctrl+C' }, supported: true },
  { id: 'fwd', label: 'Forward', group: 'Side', assigned: { category: 'macro', label: 'Rapid fire', value: 'm1' }, supported: true },
  { id: 'dpi', label: 'DPI', group: 'Top', assigned: { category: 'system', label: 'Show Desktop', value: 'ShowDesktop' }, supported: true },
  { id: 'wheel', label: 'Wheel', group: 'Wheel', assigned: null, supported: true, locked: true },
];

const INITIAL_STAGES: DpiStage[] = [
  { index: 1, dpi: 800, color: '#6da34d', enabled: true },
  { index: 2, dpi: 1600, color: '#8fd0cf', enabled: true },
  { index: 3, dpi: 3200, color: '#d8a14a', enabled: true },
];

const INITIAL_STEPS: MacroStep[] = [
  { id: 's1', kind: 'key-down', payload: 'Ctrl', delayMs: 0 },
  { id: 's2', kind: 'delay', payload: 120, delayMs: 0 },
  { id: 's3', kind: 'text', payload: 'gg wp', delayMs: 40 },
  { id: 's4', kind: 'key-up', payload: 'Ctrl', delayMs: 0 },
];

const INITIAL_SEGMENTS: WheelSegment[] = [
  { id: 'seg-1', label: 'Copy', action: { category: 'combo', label: 'Ctrl+C', value: 'Ctrl+C' }, color: '#6da34d' },
  { id: 'seg-2', label: 'Paste', action: { category: 'combo', label: 'Ctrl+V', value: 'Ctrl+V' }, color: '#8fd0cf' },
  { id: 'seg-3', label: 'Rapid fire', action: { category: 'macro', label: 'Rapid fire', value: 'm1' }, color: '#d8a14a' },
  { id: 'seg-4', label: 'Mute', action: { category: 'media', label: 'Mute', value: 'Mute' }, color: '#d98fd0' },
];

const SCRIPT_SAMPLE = `# Rapid fire macro — HY 4.1 Flash
import time

def rapid_fire(button, times=5, gap_ms=45):
    for _ in range(times):
        button.click()
        time.sleep(gap_ms / 1000)

if __name__ == "__main__":
    rapid_fire(BUTTON_BACK, times=5)
`;

const REGISTRY_COLUMNS: TableColumn<{ id: string; name: string; vendor: string; support: string; hz: number }>[] = [
  { key: 'name', header: 'Device', render: (row) => row.name },
  { key: 'vendor', header: 'Vendor' },
  { key: 'support', header: 'Support', render: (row) => <CapabilityBadge state={row.support as 'verified' | 'experimental' | 'read-only' | 'unsupported'} /> },
  { key: 'hz', header: 'Polling', align: 'right', render: (row) => `${row.hz} Hz` },
];

const VENDORS = ['Logitech', 'Razer', 'SteelSeries', 'VXE', 'Glorious', 'Zowie', 'Pulsar', 'Lamzu'];

export function DeviceLabSection() {
  const [selectedId, setSelectedId] = useState('gpx');
  const [layer, setLayer] = useState(false);
  const [buttons, setButtons] = useState<ButtonMapEntry[]>(INITIAL_BUTTONS);
  const [stages, setStages] = useState<DpiStage[]>(INITIAL_STAGES);
  const [activeStage, setActiveStage] = useState(2);
  const [steps, setSteps] = useState<MacroStep[]>(INITIAL_STEPS);
  const [segments, setSegments] = useState<WheelSegment[]>(INITIAL_SEGMENTS);
  const [lighting, setLighting] = useState<LightingConfig>({
    effect: 'breathing',
    color: '#6da34d',
    brightness: 78,
    speed: 45,
    direction: 'left',
    zones: [
      { id: 'left', label: 'Left zone', color: '#6da34d', enabled: true },
      { id: 'logo', label: 'Logo', color: '#8fd0cf', enabled: true },
    ],
  });
  const [profileId, setProfileId] = useState('p1');
  const [locked, setLocked] = useState(false);
  const [apps, setApps] = useState<BindableApp[]>([
    { id: 'a1', name: 'Valorant', process: 'VALORANT-Win64-Shipping.exe', profileId: 'p1' },
    { id: 'a2', name: 'Visual Studio Code', process: 'Code.exe', profileId: 'p2' },
    { id: 'a3', name: 'Notepad', process: 'notepad.exe', profileId: null },
  ]);
  const [mouseBind, setMouseBind] = useState('Back');
  const [gshift, setGshift] = useState(false);
  const [code, setCode] = useState(SCRIPT_SAMPLE);
  const [running, setRunning] = useState(false);
  const [scriptLogs, setScriptLogs] = useState<LogEntry[]>([
    { text: 'Script runtime ready (Python 3.12 embedded)', level: 'info', timestamp: '20:41:02' },
  ]);
  const [trayPaused, setTrayPaused] = useState(false);
  const [trayProfile, setTrayProfile] = useState('p1');

  const profiles = useMemo(
    () => [
      { id: 'p1', name: 'Valorant', description: 'Low DPI · rapid fire on Back' },
      { id: 'p2', name: 'Work', description: 'High DPI · copy/paste wheel' },
      { id: 'p3', name: 'Locked preset', locked: true },
    ],
    [],
  );

  const registry = useMemo(
    () =>
      Array.from({ length: 420 }, (_, index) => ({
        id: `dev-${index}`,
        name: `OpenMouse Device ${String(index + 1).padStart(3, '0')}`,
        vendor: VENDORS[index % VENDORS.length],
        support: (['verified', 'verified', 'experimental', 'read-only', 'unsupported'] as const)[index % 5],
        hz: [125, 250, 500, 1000, 2000, 4000, 8000][index % 7],
      })),
    [],
  );

  const trayItems = useMemo(
    () =>
      buildTrayMenuDescriptor({
        paused: trayPaused,
        profiles: [
          { id: 'p1', name: 'Valorant' },
          { id: 'p2', name: 'Work' },
        ],
        activeProfileId: trayProfile,
      }),
    [trayPaused, trayProfile],
  );

  return (
    <section id="device-lab" className="sc-section">
      <div className="sc-section__head">
        <h2>Device lab — HY 4.1 Flash kit</h2>
        <p>
          The 25 components from the HY 4.1 Flash gap analysis: auto-detected device cards, button maps,
          DPI stages, macro timelines, focusless overlays, telemetry and a virtualised registry. No drag-and-drop,
          no mouse artwork — buttons and keyboards only.
        </p>
      </div>

      <div className="sc-grid-2" style={{ marginBottom: 14 }}>
        <div className="sc-stack">
          {DEVICES.map((device) => (
            <DeviceTile
              key={device.id}
              device={device}
              selected={selectedId === device.id}
              onSelect={(d) => setSelectedId(d.id)}
              onOpen={() => undefined}
              onReconnect={() => undefined}
              onForget={() => undefined}
              onDiagnose={() => undefined}
            />
          ))}
        </div>
        <div className="sc-stack">
          <DetectorStatus state="connected" deviceCount={2} lastScanAt="20:41:07" onRetry={() => undefined} />
          <DetectorStatus state="scanning" />
          <DetectorStatus state="no-device" onRetry={() => undefined} />
          <DetectorStatus state="unsupported" onEnableAccess={() => undefined} onRetry={() => undefined} />
          <DetectorStatus state="error" message="USB access denied by the OS" onRetry={() => undefined} />

          <div className="sc-row">
            <CapabilityBadge state="verified" />
            <CapabilityBadge state="experimental" reason="Mapped from a sibling model" source="OpenMouse registry" />
            <CapabilityBadge state="read-only" reason="Settings cannot be written back" />
            <CapabilityBadge state="unsupported" reason="No driver profile yet" />
          </div>

          <HookHealthIndicator
            health={{
              hookInstalled: true,
              watchdogRestarts: 1,
              callbackP99Us: 128,
              droppedEvents: 0,
              uptimeSec: 8045,
              driverRssKb: 43520,
            }}
            onDiagnose={() => undefined}
          />
          <HookHealthIndicator health={{ hookInstalled: false, lastHookLostAt: '20:12:00' }} />

          <div className="sc-grid-2">
            <BatteryGauge level={72} charging={false} samples={[78, 77, 76, 75, 74, 73, 72]} estimateMinutes={315} />
            <BatteryGauge level={null} />
          </div>

          <div className="sc-grid-3">
            <LiveMeter label="Callback p99" value={140} unit="µs" max={500} thresholds={{ warning: 100, danger: 250 }} history={[90, 110, 130, 140, 120, 140]} />
            <LiveMeter label="Polling" value={1000} unit="Hz" max={8000} history={[1000, 1000, 1000, 1000]} />
            <LiveMeter label="Driver RAM" value={null} unit="MB" />
          </div>
        </div>
      </div>

      <div className="sc-grid-2" style={{ marginBottom: 14 }}>
        <ButtonMapGrid
          buttons={buttons}
          shiftLayer={layer}
          selectedId="back"
          onChangeLayer={setLayer}
          onReset={() => setButtons(INITIAL_BUTTONS)}
          renderEditor={(button, close) => (
            <ActionPicker
              value={
                button.assigned
                  ? { category: button.assigned.category, value: button.assigned.value ?? button.assigned.label, label: button.assigned.label }
                  : null
              }
              macros={[{ id: 'm1', label: 'Rapid fire', meta: '4 steps' }]}
              scripts={[{ id: 'sc1', label: 'rapid_fire.py', meta: 'Python' }]}
              profiles={profiles.map((p) => ({ id: p.id, label: p.name }))}
              unsupported={layer ? { macro: 'Macros cannot run on the Shift layer.' } : undefined}
              onChange={(action: Action | null) => {
                setButtons((prev) =>
                  prev.map((b) => (b.id === button.id ? { ...b, assigned: summarizeAction(action) } : b)),
                );
                close();
              }}
            />
          )}
        />
        <div className="sc-stack">
          <DpiStageEditor
            stages={stages}
            activeIndex={activeStage}
            min={100}
            max={26000}
            step={50}
            capabilities={{ maxStages: 5, colors: true }}
            onChange={setStages}
            onActivate={setActiveStage}
          />
          <PollingRateSelector
            supportedHz={[125, 250, 500, 1000, 2000, 4000]}
            value={1000}
            onChange={() => undefined}
          />
          <PollingRateSelector supportedHz={[]} value={null} onChange={() => undefined} />
        </div>
      </div>

      <div className="sc-grid-2" style={{ marginBottom: 14 }}>
        <MacroStepList
          steps={steps}
          activeStepId="s2"
          onChange={setSteps}
          onReorder={setSteps}
          onRecord={() => undefined}
          onPlay={() => undefined}
          onStop={() => undefined}
        />
        <WheelMenuEditor
          segments={segments}
          onChange={setSegments}
          picker={{
            macros: [{ id: 'm1', label: 'Rapid fire', meta: '4 steps' }],
            scripts: [{ id: 'sc1', label: 'rapid_fire.py', meta: 'Python' }],
            profiles: profiles.map((p) => ({ id: p.id, label: p.name })),
          }}
        />
      </div>

      <div className="sc-grid-2" style={{ marginBottom: 14 }}>
        <LightingEffectEditor
          effect={lighting.effect}
          color={lighting.color}
          brightness={lighting.brightness}
          speed={lighting.speed}
          direction={lighting.direction}
          zones={lighting.zones}
          capabilities={{
            effects: ['static', 'breathing', 'rainbow', 'wave', 'reactive', 'off'],
            supportsDirection: true,
            supportsPerZone: true,
          }}
          onChange={setLighting}
        />
        <div className="sc-stack">
          <ProfileSwitcher
            profiles={profiles}
            activeId={profileId}
            locked={locked}
            bindings={[
              { app: 'VALORANT-Win64-Shipping.exe', profileId: 'p1' },
              { app: 'Code.exe', profileId: 'p2' },
            ]}
            onSelect={setProfileId}
            onLock={setLocked}
            onCreate={() => undefined}
            onManage={() => undefined}
            onDuplicate={() => undefined}
            onDelete={() => undefined}
          />
          <AppProfileBinding
            apps={apps}
            profiles={profiles.map((p) => ({ id: p.id, name: p.name }))}
            onBind={(appId, profileIdNext) =>
              setApps((prev) => prev.map((a) => (a.id === appId ? { ...a, profileId: profileIdNext } : a)))
            }
          />
        </div>
      </div>

      <div className="sc-grid-2" style={{ marginBottom: 14 }}>
        <div className="sc-block">
          <SettingsRow
            title="Mouse button binding"
            description="Capture a physical mouse button, wheel direction or chord."
            capability={<CapabilityBadge state="verified" />}
            control={<MouseButtonRecorder value={mouseBind} onCapture={setMouseBind} allowClear={false} />}
          />
          <SettingsRow
            title="G-Shift layer"
            description="Hold keeps the shift layer active while pressed; toggle flips it per click."
            control={<MomentaryToggle active={gshift} mode="toggle" onChange={setGshift} />}
          />
          <SettingsRow
            title="Shift layer"
            description="Hold-style momentary toggle."
            control={<MomentaryToggle active={gshift} mode="hold" onChange={setGshift} />}
          />
          <SettingsRow
            title="Polling rate boost"
            description="Not available on this device."
            disabled
            capability={<CapabilityBadge state="unsupported" reason="Fixed 1000 Hz polling" />}
            control={<Switch checked={false} onChange={() => undefined} aria-label="Polling rate boost" disabled />}
          />
        </div>
        <div className="sc-stack">
          <CodeEditor
            value={code}
            language="python"
            title="rapid_fire.py"
            height={230}
            running={running}
            onChange={setCode}
            onRun={() => {
              setRunning(true);
              setScriptLogs((prev) => [...prev, { text: 'Running rapid_fire.py…', level: 'info', timestamp: new Date().toTimeString().slice(0, 8) }]);
            }}
            onStop={() => {
              setRunning(false);
              setScriptLogs((prev) => [...prev, { text: 'Script stopped by user', level: 'warn', timestamp: new Date().toTimeString().slice(0, 8) }]);
            }}
          />
          <LogConsole title="Script output" entries={scriptLogs} height={110} onClear={() => setScriptLogs([])} />
        </div>
      </div>

      <div className="sc-grid-2" style={{ marginBottom: 14 }}>
        <VirtualTable
          rows={registry}
          columns={REGISTRY_COLUMNS}
          rowKey="id"
          height={280}
          rowHeight={36}
          aria-label="OpenMouse registry"
        />
        <div className="sc-stack">
          <KeyValueGrid
            copyable
            monospace
            columns={2}
            aria-label="HID descriptor"
            entries={[
              { key: 'Vendor', value: '046D' },
              { key: 'Product', value: 'C52B' },
              { key: 'Report ID', value: '05' },
              { key: 'Report size', value: '20 bytes' },
              { key: 'Raw report', value: '05 01 09 02 A1 01 85 01 09 01 A1 00 05 09 19 01 29 05' },
            ]}
          />
          <TrayMenuDescriptor
            items={trayItems}
            onSelect={(id) => {
              if (id === 'pause-hook') setTrayPaused((p) => !p);
              else if (id.startsWith('profile:')) setTrayProfile(id.slice('profile:'.length));
            }}
          />
        </div>
      </div>
    </section>
  );
}
