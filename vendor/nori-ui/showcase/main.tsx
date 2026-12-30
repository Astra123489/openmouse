import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Accordion,
  Alert,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  Chip,
  ColorPicker,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  ContextMenu,
  Drawer,
  DropdownMenu,
  EmptyState,
  FileDropzone,
  IconButton,
  Input,
  KeyCombo,
  Keycap,
  LogConsole,
  Modal,
  NumberInput,
  Pagination,
  Panel,
  Popover,
  ProgressBar,
  ScrollArea,
  SegmentedControl,
  Select,
  SelectMenu,
  Separator,
  ShortcutRecorder,
  Sidebar,
  Skeleton,
  Slider,
  Spinner,
  SplitPane,
  Stat,
  StatusBar,
  StatusDot,
  Stepper,
  Switch,
  Table,
  Tabs,
  Tag,
  Textarea,
  TitleBar,
  ToastProvider,
  Toolbar,
  Tooltip,
  useToast,
} from '../src';
import type { LogEntry } from '../src';
import { DeviceLabSection } from './DeviceLabSection';
import './showcase.css';

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" />
    </svg>
  );
}

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <section id={id} className="sc-section">
      <div className="sc-section__head">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}

function App() {
  const [mode, setMode] = useState('edit');
  const [filters, setFilters] = useState<string[]>(['all']);
  const [switchA, setSwitchA] = useState(true);
  const [switchB, setSwitchB] = useState(false);
  const [checked, setChecked] = useState(true);
  const [volume, setVolume] = useState(64);
  const [tab, setTab] = useState('general');
  const [modalOpen, setModalOpen] = useState(false);
  const [demoName, setDemoName] = useState('Studio Wheel');
  const [framework, setFramework] = useState('tauri');
  const { toast: pushToast } = useToast();

  const notify = (msg: string) => {
    pushToast({ title: msg, tone: 'accent' });
  };

  const [selectVal, setSelectVal] = useState('studio');
  const [fontVal, setFontVal] = useState('Nunito');
  const [dpi, setDpi] = useState(1600);
  const [hotkey, setHotkey] = useState('Ctrl+Alt+W');
  const [accentColor, setAccentColor] = useState('#6da34d');
  const [tags, setTags] = useState(['Fantasy', 'Sci-Fi', 'Mystery']);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [sideNav, setSideNav] = useState('overview');
  const [tableSel, setTableSel] = useState('alpha');
  const [runPage, setRunPage] = useState(3);
  const [wizStep, setWizStep] = useState(1);
  const [logs, setLogs] = useState<LogEntry[]>([
    { text: 'Bridge listening on 127.0.0.1:5067', level: 'info', timestamp: '15:42:01' },
    { text: 'DaVinci Resolve 19.1 detected — page: edit', level: 'success', timestamp: '15:42:03' },
    { text: 'Slow UI Automation query (182 ms)', level: 'warn', timestamp: '15:42:09' },
  ]);

  const toggleFilter = (key: string, next: boolean) => {
    if (key === 'all') {
      setFilters(next ? ['all'] : []);
      return;
    }
    const withoutAll = filters.filter((f) => f !== 'all');
    if (next) setFilters([...withoutAll, key]);
    else {
      const remaining = withoutAll.filter((f) => f !== key);
      setFilters(remaining.length ? remaining : ['all']);
    }
  };

  const surfaceTokens = [
    ['--nori-bg', '#080908'],
    ['--nori-surface', '#0c0e0d'],
    ['--nori-panel', '#111312'],
    ['--nori-card', '#151816'],
    ['--nori-popover', '#1a1d1a'],
    ['--nori-raised', '#1f221f'],
    ['--nori-raised-hover', '#2a2e2a'],
    ['--nori-track', '#222622'],
  ];

  const accentTokens = [
    ['--nori-accent', '#6da34d'],
    ['--nori-accent-hover', '#578c32'],
    ['--nori-accent-deep', '#3f6c11'],
    ['--nori-accent-soft', '#99bf82'],
    ['--nori-accent-tint', '#25361d'],
    ['--nori-danger', '#c93b44'],
    ['--nori-danger-dark', '#9a2b32'],
    ['--nori-gold', '#d8a14a'],
    ['--nori-info', '#8fd0cf'],
    ['--nori-purple', '#d98fd0'],
  ];

  const nav = [
    ['foundations', 'Foundations'],
    ['buttons', 'Buttons'],
    ['selection', 'Selection'],
    ['forms', 'Forms'],
    ['advanced-inputs', 'Advanced inputs'],
    ['surfaces', 'Surfaces & tabs'],
    ['overlays', 'Overlays & menus'],
    ['new-overlays', 'Drawers & palettes'],
    ['feedback', 'Feedback & progress'],
    ['navigation-steps', 'Navigation & steps'],
    ['data-display', 'Data, tables & logs'],
    ['app-chrome', 'Desktop app chrome'],
    ['device-lab', 'Device lab (new)'],
  ] as const;

  return (
    <div className="nori-root sc-shell">
      <aside className="sc-rail">
        <div className="sc-brand">
          <span className="sc-brand__mark">N</span>
          <div>
            <div className="sc-brand__name">Nori UI</div>
            <div className="sc-brand__meta">v0.4.0 · 80 components</div>
          </div>
        </div>
        <nav className="sc-nav" aria-label="Sections">
          {nav.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="sc-nav__link">
              {label}
            </a>
          ))}
        </nav>
        <div className="sc-rail__foot">
          <Badge tone="accent">80 components · dark matte</Badge>
          <p>React + TypeScript + plain CSS custom properties. No Tailwind required.</p>
        </div>
      </aside>

      <main className="sc-main">
        <header className="sc-hero">
          <div>
            <h1>Matte, tactile, leaf green.</h1>
            <p>
              Your design system extracted from Macro Wheel&apos;s Duolingo dark skin — Freebuff&apos;s neutral dark ramp,
              squircle corners, ring + ledge controls and Nunito typography — packaged for every future project.
            </p>
          </div>
          <div className="sc-hero__actions">
            <DropdownMenu
              trigger={<Button rightIcon={<span>▾</span>}>Add preset</Button>}
              items={[
                { type: 'label', label: 'Create' },
                { label: 'Blank preset', shortcut: 'N', onSelect: () => notify('Created blank preset') },
                { label: 'Duplicate current', shortcut: 'Ctrl+D', onSelect: () => notify('Duplicated preset') },
                { type: 'separator' },
                { label: 'Delete preset', danger: true, onSelect: () => notify('Deleted preset') },
              ]}
            />
            <Button variant="primary" leftIcon={<PlusIcon />} onClick={() => setModalOpen(true)}>
              New project
            </Button>
          </div>
        </header>

        <Section id="foundations" title="Foundations" description="Surface ramp, semantic accents, ring + ledge elevation and Nunito type scale.">
          <div className="sc-block">
            <h3>Surfaces — lowest to highest</h3>
            <div className="sc-swatches">
              {surfaceTokens.map(([token, hex]) => (
                <div key={token} className="sc-swatch">
                  <div className="sc-swatch__chip" style={{ background: hex, border: '1px solid #252925' }} />
                  <code>{token.replace('--nori-', '')}</code>
                  <span>{hex}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="sc-block">
            <h3>Accents</h3>
            <div className="sc-swatches">
              {accentTokens.map(([token, hex]) => (
                <div key={token} className="sc-swatch">
                  <div className="sc-swatch__chip" style={{ background: hex }} />
                  <code>{token.replace('--nori-', '')}</code>
                  <span>{hex}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="sc-grid-2">
            <div className="sc-block">
              <h3>Elevation recipe</h3>
              <p className="sc-note">
                Raised controls mix 20% white into their fill for a 1.5px outer ring + 3px drop. Pressing translates
                the face down 3px and collapses the drop, keeping the ring. Solid accents skip the ring and wear a
                darker ledge of their own hue.
              </p>
              <div className="sc-row sc-row--end">
                <Button size="lg">Neutral raised</Button>
                <Button size="lg" variant="primary">Leaf primary</Button>
                <Button size="lg" variant="danger">Destructive</Button>
              </div>
            </div>
            <div className="sc-block">
              <h3>Typography</h3>
              <div className="sc-type-scale">
                <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.015em', color: '#fff' }}>Headline — 28 / 700</div>
                <div style={{ fontSize: 21, fontWeight: 650, color: 'var(--nori-text-strong)' }}>Title large — 21 / 650</div>
                <div style={{ fontSize: 16, fontWeight: 650 }}>Section heading — 16 / 650</div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--nori-text-label)' }}>Body strong — 13.5 / 600</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--nori-text-secondary)' }}>
                  Body regular — 13 / 500, for comfortable reading in dark tools.
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section id="buttons" title="Buttons & Icon buttons" description="Four intents, three sizes, plus ghost actions for toolbars and rails.">
          <div className="sc-block">
            <div className="sc-row">
              <Button variant="primary" leftIcon={<PlusIcon />}>Primary</Button>
              <Button>Secondary</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="primary" disabled>Disabled</Button>
            </div>
            <div className="sc-row" style={{ marginTop: 14 }}>
              <Button size="sm" variant="primary">Small primary</Button>
              <Button size="sm">Small</Button>
              <Button size="lg" variant="primary">Large primary</Button>
              <Button size="lg">Large</Button>
            </div>
            <div className="sc-row" style={{ marginTop: 14 }}>
              <IconButton aria-label="Settings"><SettingsIcon /></IconButton>
              <Tooltip content="Settings (Ctrl+,)">
                <IconButton aria-label="Settings with tooltip"><SettingsIcon /></IconButton>
              </Tooltip>
              <IconButton aria-label="Ghost settings" variant="ghost"><SettingsIcon /></IconButton>
              <IconButton aria-label="Danger icon" variant="danger">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" />
                </svg>
              </IconButton>
              <IconButton aria-label="Large icon" size="lg"><PlusIcon /></IconButton>
            </div>
          </div>
        </Section>

        <Section id="selection" title="Segmented controls, tabs & chips" description="Freebuff's tab track with a sliding leaf pill, underline tabs and filter chips.">
          <div className="sc-block">
            <div className="sc-row">
              <SegmentedControl
                aria-label="Workspace mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'edit', label: 'Edit' },
                  { value: 'chat', label: 'Chat' },
                  { value: 'review', label: 'Review' },
                ]}
              />
              <SegmentedControl
                aria-label="Theme preview"
                value="dark"
                onChange={() => {}}
                options={[
                  { value: 'light', label: 'Light', disabled: true },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </div>
            <div className="sc-row" style={{ marginTop: 16 }}>
              <Chip selected={filters.includes('all')} onSelect={(n) => toggleFilter('all', n)} count={27}>All</Chip>
              <Chip selected={filters.includes('built-in')} onSelect={(n) => toggleFilter('built-in', n)} count={18}>Built-in</Chip>
              <Chip selected={filters.includes('custom')} onSelect={(n) => toggleFilter('custom', n)} count={9}>Custom</Chip>
              <Chip selected={filters.includes('starred')} onSelect={(n) => toggleFilter('starred', n)}>Starred</Chip>
            </div>
            <div style={{ marginTop: 20 }}>
              <Tabs
                aria-label="Inspector tabs"
                value={tab}
                onValueChange={setTab}
                items={[
                  { value: 'general', label: 'General' },
                  { value: 'actions', label: 'Actions' },
                  { value: 'hotkeys', label: 'Hotkeys' },
                ]}
              />
              <p className="sc-note" style={{ marginTop: 10 }}>Active tab: <code>{tab}</code></p>
            </div>
          </div>
        </Section>

        <Section id="forms" title="Forms" description="Inputs with hairline matte borders, #71776e focus edge, toggles and squarish slider knobs.">
          <div className="sc-grid-2">
            <div className="sc-block sc-stack">
              <Input label="Project name" placeholder="e.g. Macro Wheel" defaultValue={demoName} onChange={(e) => setDemoName(e.target.value)} hint="Visible in the titlebar and window switcher." />
              <Input label="Search actions" placeholder="Filter actions…" leftIcon={<SearchIcon />} rightSlot={<Keycap tone="neutral">/</Keycap>} />
              <Input label="Hotkey combo" defaultValue="Ctrl+Shift+" error="Shortcut must end with a key (A–Z)." />
              <Select label="Runtime" value={framework} onChange={(e) => setFramework(e.target.value)}>
                <option value="tauri">Tauri v2 (Rust)</option>
                <option value="web">Browser / Vite</option>
                <option value="electron">Electron</option>
              </Select>
              <Textarea label="Notes" placeholder="Describe what this preset does…" />
            </div>
            <div className="sc-block sc-stack">
              <Switch label="Check for updates" hint="Query Gumroad once a day for a newer build." checked={switchA} onChange={setSwitchA} />
              <Switch label="Hardware acceleration" hint="Use the GPU compositor for the overlay window." checked={switchB} onChange={setSwitchB} />
              <Checkbox label="Start with DaVinci Resolve" hint="Launch the Menu silently in the system tray." checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              <Checkbox label="Disabled option" disabled />
              <Slider label="Menu radius" showValue value={volume} onChange={(e) => setVolume(Number(e.target.value))} formatValue={(v) => `${v}px`} />
              <Slider label="Opacity" showValue defaultValue={85} min={20} max={100} formatValue={(v) => `${v}%`} />
              <div className="sc-row">
                <span>Shortcut badges:</span>
                <Keycap>Ctrl</Keycap>
                <Keycap>K</Keycap>
                <Keycap tone="neutral">Esc</Keycap>
              </div>
            </div>
          </div>
        </Section>

        <Section id="advanced-inputs" title="Advanced inputs" description="The rich selects, shortcut recorder and colour picker you keep rebuilding in Macro Uni, NodeFlow and Implex.">
          <div className="sc-grid-2">
            <div className="sc-block sc-stack">
              <SelectMenu
                label="SelectMenu (rich + searchable)"
                aria-label="Workspace preset"
                value={selectVal}
                onChange={setSelectVal}
                searchable
                options={[
                  { value: 'studio', label: 'Studio Wheel', meta: '27 actions' },
                  { value: 'color', label: 'Color Grading', meta: '18 actions', badge: 'Active' },
                  { value: 'fusion', label: 'Fusion Nodes', meta: '12 actions' },
                  { value: 'audio', label: 'Fairlight Audio', meta: '9 actions' },
                ]}
              />
              <Combobox
                label="Combobox (free text + suggestions)"
                value={fontVal}
                onChange={setFontVal}
                options={['Nunito', 'Inter', 'JetBrains Mono', 'Archivo', 'Fredoka', 'Cascadia Code']}
              />
              <div className="sc-grid-2" style={{ gap: 12 }}>
                <NumberInput label="DPI level" value={dpi} onChange={setDpi} min={200} max={16000} step={100} suffix="DPI" />
                <NumberInput label="Split layout" value={volume} onChange={setVolume} min={0} max={100} step={5} suffix="%" layout="split" />
              </div>
              <ShortcutRecorder label="ShortcutRecorder" value={hotkey} onChange={setHotkey} />
              <Input label="Clearable Input" defaultValue="Resolve shortcut macro" clearable />
            </div>
            <div className="sc-block sc-stack">
              <ColorPicker label="ColorPicker" value={accentColor} onChange={setAccentColor} />
              <div>
                <div className="sc-field-label">Removable Tags</div>
                <div className="sc-row">
                  {tags.map((t) => (
                    <Tag key={t} tone="accent" onRemove={() => setTags((prev) => prev.filter((x) => x !== t))}>{t}</Tag>
                  ))}
                  <Tag tone="info">Comedy</Tag>
                  <Tag tone="purple">Archive</Tag>
                </div>
              </div>
              <Button variant="primary" loading>Installing packages…</Button>
            </div>
          </div>
        </Section>

        <Section id="surfaces" title="Surfaces" description="Cards and floating panels that frame content with 1px borders and 12–16px squircle corners.">
          <div className="sc-grid-3">
            <Card caption="ACTIVE PROFILE" title="Color Grading">Cuts, grades and node graph shortcuts on the secondary wheel.</Card>
            <Card caption="INTEGRATION" title="Bridge status" elevated>Resolve 19.1 detected · script bridge connected on port 5067.</Card>
            <Card caption="THEME" title="Duolingo Dark">Only one saturated fill in the shell — leaf green for action.</Card>
          </div>
          <div style={{ marginTop: 16 }}>
            <Panel
              title="Publish configuration"
              actions={<Badge tone="accent">Ready</Badge>}
              footer={
                <>
                  <Button variant="ghost">Cancel</Button>
                  <Button variant="primary" onClick={() => notify('Configuration published')}>Publish</Button>
                </>
              }
            >
              <p style={{ margin: 0, color: 'var(--nori-text-secondary)', fontSize: 13 }}>
                Panels keep a flat matte surface and separate regions with hairline dividers rather than drop shadows.
              </p>
            </Panel>
          </div>
        </Section>

        <Section id="overlays" title="Menus, tooltips & modals" description="Floating popovers use #1a1d1a panels; dialogs sit on a 72% scrim with a deep 24px shadow.">
          <div className="sc-row">
            <DropdownMenu
              trigger={<Button>Edit actions</Button>}
              items={[
                { label: 'Rename', shortcut: 'F2' },
                { label: 'Duplicate', shortcut: 'Ctrl+D' },
                { label: 'Move to folder…' },
                { type: 'separator' },
                { label: 'Remove', danger: true, shortcut: 'Del' },
              ]}
            />
            <DropdownMenu
              align="left"
              trigger={<Button variant="secondary">Format</Button>}
              items={[
                { label: 'JSON' },
                { label: 'YAML' },
                { label: 'Binary' },
              ]}
            />
            <Tooltip content="Opens in a new tab" placement="top">
              <Button variant="ghost">Hover for tooltip</Button>
            </Tooltip>
            <Button variant="primary" onClick={() => setModalOpen(true)}>Open modal</Button>
          </div>
        </Section>

        <Section id="new-overlays" title="Drawers, palettes & context menus" description="Overlays for settings drawers, right-click actions and Ctrl+K command launchers.">
          <div className="sc-row">
            <Button onClick={() => setDrawerOpen(true)}>Open drawer</Button>
            <Button onClick={() => setCmdkOpen(true)}>Command palette (Ctrl+K)</Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>Confirm delete</Button>
            <Popover trigger={<Button variant="ghost">Open popover</Button>} width={240}>
              <div className="sc-stack" style={{ gap: 8 }}>
                <strong style={{ fontSize: 12.5 }}>Quick appearance</strong>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--nori-text-muted)' }}>Popovers host small inline settings without opening a full dialog.</p>
              </div>
            </Popover>
          </div>
          <ContextMenu
            items={[
              { label: 'Open in editor', shortcut: 'Enter', onSelect: () => notify('Opened context item') },
              { label: 'Rename…', shortcut: 'F2' },
              { type: 'separator' },
              { label: 'Delete node', danger: true, onSelect: () => notify('Context delete triggered') },
            ]}
          >
            <div className="sc-context-zone">Right-click anywhere inside this zone</div>
          </ContextMenu>
        </Section>

        <Section id="feedback" title="Feedback, progress & loading" description="Badges, alerts, progress bars, spinners and skeletons for long-running bridge or install tasks.">
          <div className="sc-block" style={{ marginBottom: 16 }}>
            <div className="sc-grid-2">
              <div className="sc-stack">
                <ProgressBar label="Downloading package" value={68} showValue />
                <ProgressBar label="Bridge handshake" indeterminate size="sm" />
              </div>
              <div className="sc-stack">
                <div className="sc-row"><Spinner /> <span style={{ fontSize: 12, color: 'var(--nori-text-muted)' }}>Reading Resolve project…</span></div>
                <div className="sc-row" style={{ alignItems: 'flex-start' }}>
                  <Skeleton variant="circle" width={36} height={36} style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}><Skeleton lines={3} /></div>
                </div>
              </div>
            </div>
          </div>
          <div className="sc-block">
            <div className="sc-row">
              <Badge tone="neutral">Neutral</Badge>
              <Badge tone="accent">Built-in</Badge>
              <Badge tone="info">Info</Badge>
              <Badge tone="warning">Beta</Badge>
              <Badge tone="danger">Error</Badge>
              <Badge tone="purple">Custom</Badge>
            </div>
            <div className="sc-grid-2" style={{ marginTop: 16 }}>
              <Alert tone="success" title="Configuration published">The Menu picked up the new configuration within 120 ms.</Alert>
              <Alert tone="warning" title="Unsaved changes">Two actions on wheel two have no hotkey bound.</Alert>
              <Alert tone="info" title="Tip">Hold Shift while dragging a slice to duplicate its position.</Alert>
              <Alert tone="danger" title="Bridge disconnected">Resolve closed the script channel. Reconnect to resume control.</Alert>
            </div>
          </div>
        </Section>

        <Section id="navigation-steps" title="Navigation & steps" description="Steppers for onboarding wizards, breadcrumbs, pagination, accordions and labelled separators.">
          <div className="sc-block sc-stack">
            <Breadcrumb items={[{ label: 'Projects', onClick: () => notify('Breadcrumb: Projects') }, { label: 'Macro Wheel', onClick: () => notify('Breadcrumb: Macro Wheel') }, { label: 'Edit actions' }]} />
            <Stepper
              current={wizStep}
              onStepClick={setWizStep}
              steps={[
                { label: 'Connect Resolve', description: 'Bridge handshake' },
                { label: 'Choose actions', description: 'Library & scripts' },
                { label: 'Publish', description: 'Write configuration' },
              ]}
            />
            <Separator label="or pick a page" />
            <div className="sc-row" style={{ justifyContent: 'space-between' }}>
              <Pagination page={runPage} pageCount={14} onPageChange={setRunPage} />
              <KeyCombo keys="Ctrl+Shift+W" />
            </div>
            <Accordion
              defaultOpen={['a1']}
              items={[
                { value: 'a1', title: 'Page detection', subtitle: 'How Studio follows the active Resolve page', badge: <Badge tone="accent">Auto</Badge>, content: 'Studio reads the active page through UI Automation on Windows, falling back to colour and position heuristics when a tab cannot be identified.' },
                { value: 'a2', title: 'Keyboard shortcuts', content: 'Use the ShortcutRecorder above to bind a global combo to open the overlay.' },
                { value: 'a3', title: 'Advanced diagnostics', content: 'Bridge protocol v1 · three error codes mapped to user-facing notices.' },
              ]}
            />
          </div>
        </Section>

        <Section id="data-display" title="Data, tables & logs" description="Stat tiles, selectable tables, consoles, avatars, status dots, scroll areas and file dropzones.">
          <div className="sc-grid-3" style={{ marginBottom: 14 }}>
            <Stat label="Actions in library" value="27" delta="+3" caption="Built-in and custom macros" />
            <Stat label="Overlay latency" value="4.2 ms" delta="1.1 ms" caption="p95 open-to-first-paint" />
            <Stat label="Failed runs" value="1" delta="+1" deltaTone="danger" caption="Missing Python package" />
          </div>

          <div className="sc-grid-2" style={{ marginBottom: 14 }}>
            <Table
              rowKey="id"
              selectedKey={tableSel}
              onRowClick={(r) => setTableSel(r.id)}
              columns={[
                { key: 'name', header: 'Model run' },
                { key: 'score', header: 'Score', align: 'right' },
                { key: 'status', header: 'State', render: (r) => <Badge tone={r.status === 'Pass' ? 'accent' : 'warning'}>{r.status}</Badge> },
              ]}
              rows={[
                { id: 'alpha', name: 'GPT-5.2 — default', score: '96.4%', status: 'Pass' },
                { id: 'beta', name: 'Kimi K3 — low temp', score: '91.2%', status: 'Pass' },
                { id: 'gamma', name: 'DeepSeek R2 — draft', score: '78.0%', status: 'Warn' },
              ]}
            />
            <div className="sc-block sc-stack" style={{ justifyContent: 'center' }}>
              <div className="sc-row">
                <Avatar name="Astra Rahman" status="accent" />
                <Avatar name="Macro Wheel" size="lg" />
                <StatusDot tone="accent" pulse label="Live" />
                <StatusDot tone="warning" label="Degraded" />
                <StatusDot tone="danger" label="Offline" />
              </div>
              <ScrollArea maxHeight={96}>
                <div style={{ fontSize: 12.5, color: 'var(--nori-text-secondary)', lineHeight: 1.8, paddingRight: 8 }}>
                  <div><strong>ScrollArea:</strong> hover this box or scroll it to reveal the floating thumb.</div>
                  <div>Line 2 — the native scrollbar never takes a permanent layout gutter.</div>
                  <div>Line 3 — when the pointer leaves, the thumb fades away again.</div>
                  <div>Line 4 — extra scrollable content to make sure it overflows.</div>
                  <div>Line 5 — smooth and unobtrusive, like Macro Wheel Studio.</div>
                  <div>Line 6 — end of sample content.</div>
                </div>
              </ScrollArea>
            </div>
          </div>

          <div className="sc-grid-2" style={{ marginBottom: 14 }}>
            <div className="sc-stack">
              <div className="sc-row">
                <Button size="sm" onClick={() => setLogs((prev) => [...prev.slice(-40), { text: `Executed wheel action #${prev.length + 1} (ok)`, level: 'success', timestamp: new Date().toTimeString().slice(0, 8) }])}>Simulate log line</Button>
              </div>
              <LogConsole title="Bridge log" entries={logs} onClear={() => setLogs([])} height={148} />
            </div>
            <div className="sc-stack">
              <FileDropzone accept=".png,.jpg,.json" onFiles={(files) => notify(`Dropped ${files.length} file(s)`)} />
              {logs.length === 0 ? (
                <EmptyState size="sm" title="Console cleared" description="Run an action or simulate a log line to see output again." />
              ) : null}
            </div>
          </div>
        </Section>

        <Section id="app-chrome" title="Desktop app chrome (Tauri-ready)" description="TitleBar, Toolbar, Sidebar, SplitPane and StatusBar composed into a frameless desktop window layout.">
          <div className="sc-mock-window">
            <TitleBar
              title="Macro Studio"
              version="2.4.0"
              icon={<span className="sc-mini-mark">M</span>}
              onMinimize={() => notify('Window minimize requested')}
              onToggleMaximize={() => notify('Window maximize toggled')}
              onClose={() => notify('Window close requested')}
            />
            <Toolbar>
              <SegmentedControl aria-label="Mock mode" value="edit" onChange={() => {}} options={[{ value: 'edit', label: 'Studio' }, { value: 'guide', label: 'Guide' }]} />
              <Separator orientation="vertical" />
              <Button size="sm">Undo</Button>
              <Button size="sm" variant="primary">Publish</Button>
            </Toolbar>
            <div className="sc-mock-body">
              <SplitPane
                defaultSize={30}
                minSize={24}
                maxSize={45}
                first={
                  <Sidebar
                    aria-label="Mock app navigation"
                    value={sideNav}
                    onValueChange={setSideNav}
                    items={[
                      { value: 'overview', label: 'Overview', section: 'Workspace' },
                      { value: 'library', label: 'Library', badge: '27', section: 'Workspace' },
                      { value: 'bridge', label: 'Bridge', badge: '●', section: 'System' },
                    ]}
                  />
                }
                second={
                  <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10, height: '100%', justifyContent: 'center' }}>
                    <div style={{ fontSize: 14, fontWeight: 650, color: '#fff' }}>{sideNav === 'overview' ? 'Overview pane' : sideNav === 'library' ? 'Library pane' : 'Bridge pane'}</div>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--nori-text-muted)' }}>Hover the divider on the left to reveal its handle and drag (or focus it and press ← / →) to resize the panes.</p>
                  </div>
                }
              />
            </div>
            <StatusBar
              left={<><StatusDot tone="accent" size={7} /><span>Bridge connected · Edit page</span></>}
              right={<span>Last sync 2s ago</span>}
            />
          </div>
        </Section>

        <DeviceLabSection />

        <footer className="sc-footer">
          <span>Nori UI · extracted from Macro Wheel&apos;s Duolingo dark skin</span>
          <span>MIT · Nunito under the SIL Open Font License</span>
        </footer>
      </main>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create a new project"
        description="Starts a fresh workspace with the Nori dark theme already applied."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => { setModalOpen(false); notify('Project created'); }}>Create project</Button>
          </>
        }
      >
        <div className="sc-stack">
          <Input label="Project name" defaultValue="Untitled app" autoFocus />
          <Select label="Template" defaultValue="react">
            <option value="react">React + TypeScript</option>
            <option value="tauri">Tauri desktop</option>
          </Select>
          <Switch label="Use Nori tokens" checked={true} onChange={() => {}} />
        </div>
      </Modal>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Appearance settings"
        description="Slide-over settings drawer with focus and Escape handling."
        footer={<Button variant="primary" onClick={() => setDrawerOpen(false)}>Done</Button>}
      >
        <Switch label="Show labels" checked={true} onChange={() => {}} />
        <ShortcutRecorder label="Open drawer shortcut" value="Ctrl+D" onChange={() => {}} />
        <p style={{ margin: 0, color: 'var(--nori-text-muted)' }}>Drawer body content sits in a clean padded column.</p>
      </Drawer>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => { setConfirmOpen(false); notify('Action removed'); }}
        title="Delete this action?"
        description="The action will be removed from every wheel profile that uses it."
        confirmLabel="Delete"
        tone="danger"
      />

      <CommandPalette
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        items={[
          { id: 'c1', group: 'Actions', label: 'Publish configuration', shortcut: 'Ctrl+P', onSelect: () => notify('Published') },
          { id: 'c2', group: 'Actions', label: 'Add new action…', shortcut: 'Ctrl+N', onSelect: () => notify('Add action') },
          { id: 'c3', group: 'Navigation', label: 'Open Bridge settings', keywords: ['python', 'status'], onSelect: () => notify('Bridge settings') },
          { id: 'c4', group: 'Navigation', label: 'Open Colour Grading preset', keywords: ['wheel'], onSelect: () => notify('Preset opened') },
        ]}
      />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
