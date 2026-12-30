import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  KeyValueGrid,
  LiveMeter,
  MomentaryToggle,
  TrayMenuDescriptor,
  VirtualTable,
  buildTrayMenuDescriptor,
  trayMenuToWin32,
  type TableColumn,
} from '../index';
import * as Nori from '../index';

afterEach(cleanup);

describe('Component count contract (v0.4)', () => {
  it('exports the exact 80 component names documented in the README', () => {
    const names = [
      // Original 20
      'Button', 'IconButton', 'SegmentedControl', 'Input', 'Field', 'Textarea', 'Select', 'Checkbox',
      'Switch', 'Slider', 'Badge', 'Keycap', 'Chip', 'Card', 'Panel', 'Tabs', 'DropdownMenu', 'Modal', 'Alert', 'Tooltip',
      // Batch 1 (16)
      'Spinner', 'ProgressBar', 'Skeleton', 'Toast', 'ToastProvider', 'ConfirmDialog', 'Drawer', 'Popover',
      'ContextMenu', 'CommandPalette', 'SelectMenu', 'Combobox', 'NumberInput', 'ShortcutRecorder', 'ColorPicker', 'Tag',
      // Batch 2 (19)
      'StatusDot', 'Avatar', 'Table', 'EmptyState', 'LogConsole', 'KeyCombo', 'Stat', 'ScrollArea',
      'Accordion', 'Breadcrumb', 'Pagination', 'Stepper', 'SplitPane', 'Toolbar', 'StatusBar', 'TitleBar',
      'Sidebar', 'Separator', 'FileDropzone',
      // Batch 3 — P0 (9)
      'DeviceTile', 'DetectorStatus', 'ButtonMapGrid', 'ActionPicker', 'DpiStageEditor', 'MacroStepList',
      'HookHealthIndicator', 'OverlaySurface', 'ErrorBoundary',
      // Batch 3 — P1 (11)
      'WheelMenuEditor', 'LightingEffectEditor', 'ProfileSwitcher', 'AppProfileBinding', 'BatteryGauge',
      'CapabilityBadge', 'ReorderableList', 'MouseButtonRecorder', 'SettingsRow', 'CodeEditor', 'PollingRateSelector',
      // Batch 3 — P2 (5)
      'VirtualTable', 'KeyValueGrid', 'MomentaryToggle', 'LiveMeter', 'TrayMenuDescriptor',
    ];
    expect(names).toHaveLength(80);
    const exportsMap = Nori as unknown as Record<string, unknown>;
    for (const name of names) {
      expect(exportsMap[name], `missing component export ${name}`).toBeTruthy();
      expect(['function', 'object'].includes(typeof exportsMap[name]), `${name} is not a component type`).toBe(true);
    }
  });
});

describe('VirtualTable', () => {
  interface DeviceRow {
    id: string;
    name: string;
    vendor: string;
    hz: number;
  }
  const rows: DeviceRow[] = Array.from({ length: 500 }, (_, index) => ({
    id: `d-${index}`,
    name: `Device ${index}`,
    vendor: 'OpenMouse',
    hz: 1000,
  }));
  const columns: TableColumn<DeviceRow>[] = [
    { key: 'name', header: 'Device', render: (row) => row.name },
    { key: 'vendor', header: 'Vendor' },
    { key: 'hz', header: 'Polling', align: 'right', width: 90 },
  ];

  it('only mounts the visible window of a 500-row registry', () => {
    render(<VirtualTable rows={rows} columns={columns} rowKey="id" height={300} rowHeight={36} overscan={2} />);
    const table = screen.getByRole('table', { name: 'Virtual table' });
    expect(table).toHaveAttribute('aria-rowcount', '501');
    const renderedRows = screen.getAllByRole('row');
    // header + window (9 visible + 2 overscan)
    expect(renderedRows.length).toBeLessThan(16);
    expect(screen.getByText('Device 0')).toBeInTheDocument();
    expect(screen.queryByText('Device 499')).not.toBeInTheDocument();
  });

  it('scrolls to the end, selects rows and calls onRowClick', async () => {
    const onRowClick = vi.fn();
    render(
      <VirtualTable
        rows={rows}
        columns={columns}
        rowKey="id"
        height={300}
        rowHeight={36}
        overscan={2}
        selectedKey="d-2"
        onRowClick={onRowClick}
      />,
    );
    expect(screen.getByText('Device 2').closest('[role="row"]')).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByText('Device 1'));
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);

    const body = screen.getByTestId('nori-vtable-body');
    body.scrollTop = 36 * 490;
    fireEvent.scroll(body);
    expect(screen.getByText('Device 499')).toBeInTheDocument();
    expect(screen.queryByText('Device 0')).not.toBeInTheDocument();
  });

  it('renders the empty message when there are no rows', () => {
    render(<VirtualTable rows={[]} columns={columns} rowKey="id" emptyText="No devices in registry" />);
    expect(screen.getByText('No devices in registry')).toBeInTheDocument();
  });
});

describe('KeyValueGrid', () => {
  const entries = [
    { key: 'VID', value: '046D', copyable: true },
    { key: 'PID', value: 'C52B', copyable: true },
    { key: 'Report', value: '05 01 09 02', mono: true },
  ];

  it('renders entries, monospace values and copies to clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const { container } = render(<KeyValueGrid entries={entries} monospace />);
    expect(screen.getByText('Report').tagName).toBe('DT');
    expect(screen.getByText('05 01 09 02')).toHaveClass('nori-kvgrid__value--mono');
    expect(container.querySelector('[data-columns="1"]')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Copy VID' }));
    expect(writeText).toHaveBeenCalledWith('046D');
    expect(screen.getByRole('button', { name: 'Copied VID' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy Report' })).not.toBeInTheDocument();
  });

  it('supports two columns and the empty state', () => {
    const { rerender, container } = render(<KeyValueGrid entries={entries} columns={2} />);
    expect(container.querySelector('.nori-kvgrid--two')).toBeInTheDocument();
    rerender(<KeyValueGrid entries={[]} emptyText="No HID report captured" />);
    expect(screen.getByText('No HID report captured')).toBeInTheDocument();
  });
});

describe('MomentaryToggle', () => {
  it('hold mode is active only between press and release (pointer)', () => {
    const changes: boolean[] = [];
    function Demo() {
      const [active, setActive] = useState(false);
      return (
        <MomentaryToggle
          active={active}
          mode="hold"
          label="G-Shift"
          onChange={(next) => {
            changes.push(next);
            setActive(next);
          }}
        />
      );
    }
    render(<Demo />);
    const button = screen.getByRole('button', { name: /G-Shift/ });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Hold')).toBeInTheDocument();

    fireEvent.pointerDown(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button.closest('.nori-momentary')).toHaveAttribute('data-mode', 'hold');
    fireEvent.pointerUp(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(changes).toEqual([true, false]);
  });

  it('hold mode also works from the keyboard and releases on pointer leave', () => {
    const changes: boolean[] = [];
    function Demo() {
      const [active, setActive] = useState(false);
      return (
        <MomentaryToggle
          active={active}
          mode="hold"
          onChange={(next) => {
            changes.push(next);
            setActive(next);
          }}
        />
      );
    }
    render(<Demo />);
    const button = screen.getByRole('button', { name: /G-Shift/ });
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyUp(button, { key: 'Enter' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    fireEvent.pointerDown(button);
    fireEvent.pointerLeave(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(changes).toEqual([true, false, true, false]);
  });

  it('toggle mode flips on each click', async () => {
    function Demo() {
      const [active, setActive] = useState(false);
      return <MomentaryToggle active={active} mode="toggle" onChange={setActive} />;
    }
    render(<Demo />);
    const button = screen.getByRole('button', { name: /G-Shift/ });
    expect(screen.getByText('Toggle')).toBeInTheDocument();
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('LiveMeter', () => {
  it('colours by threshold, shows unit/precision and exposes a meter role', () => {
    const { container, rerender } = render(
      <LiveMeter label="Callback p99" value={140} unit="µs" min={0} max={500} thresholds={{ warning: 100, danger: 250 }} />,
    );
    expect(container.querySelector('.nori-livemeter')).toHaveAttribute('data-tone', 'warning');
    const meter = screen.getByRole('meter', { name: 'Callback p99' });
    expect(meter).toHaveAttribute('aria-valuenow', '140');
    expect(meter).toHaveAttribute('aria-valuetext', '140 µs');
    expect(screen.getByText('140')).toBeInTheDocument();
    expect(screen.getByText('µs')).toBeInTheDocument();

    rerender(<LiveMeter label="Callback p99" value={300} unit="µs" min={0} max={500} thresholds={{ warning: 100, danger: 250 }} />);
    expect(container.querySelector('.nori-livemeter')).toHaveAttribute('data-tone', 'danger');

    rerender(<LiveMeter label="Driver RAM" value={12.34} unit="MB" precision={1} max={200} />);
    expect(screen.getByText('12.3')).toBeInTheDocument();
    expect(container.querySelector('.nori-livemeter')).toHaveAttribute('data-tone', 'accent');
  });

  it('renders an en dash and unavailable state without telemetry, and a sparkline with history', () => {
    const { container, rerender } = render(<LiveMeter label="Polling" value={null} unit="Hz" />);
    expect(screen.getByText('–')).toBeInTheDocument();
    expect(container.querySelector('.nori-livemeter')).toHaveAttribute('data-tone', 'muted');
    expect(screen.getByRole('meter', { name: 'Polling' })).toHaveAttribute('aria-valuetext', 'Unavailable');
    expect(container.querySelector('.nori-sparkline')).toBeNull();

    rerender(<LiveMeter label="Polling" value={1000} unit="Hz" max={8000} history={[500, 1000, 1000]} />);
    expect(container.querySelector('.nori-sparkline')).not.toBeNull();
  });
});

describe('TrayMenuDescriptor', () => {
  it('builds the standard tray menu contract with state and converts it for Win32', () => {
    const items = buildTrayMenuDescriptor({
      paused: true,
      profiles: [
        { id: 'p1', name: 'Default' },
        { id: 'p2', name: 'Valorant' },
      ],
      activeProfileId: 'p1',
    });
    expect(items.map((item) => item.id)).toEqual(['open-settings', 'pause-hook', 'profiles', 'separator', 'exit']);
    expect(items[1]).toMatchObject({ type: 'checkbox', checked: true });
    expect(items[2].items?.map((item) => [item.id, item.checked])).toEqual([
      ['profile:p1', true],
      ['profile:p2', false],
    ]);

    const win32 = trayMenuToWin32(items);
    expect(win32[0]).toEqual({ id: 'open-settings', label: 'Open settings', kind: 'item', disabled: false });
    expect(win32[1]).toEqual({ id: 'pause-hook', label: 'Pause hook', kind: 'checkbox', checked: true, disabled: false });
    expect(win32[3]).toEqual({ id: 'separator', label: '', kind: 'separator' });
    expect(win32[2].items?.map((item) => item.kind)).toEqual(['checkbox', 'checkbox']);
    expect(win32[4].disabled).toBe(false);
  });

  it('falls back to a disabled placeholder when no profiles exist and renders a selectable preview', async () => {
    const empty = buildTrayMenuDescriptor();
    expect(empty[2].items).toEqual([{ id: 'profiles:none', label: 'No profiles', disabled: true }]);

    const onSelect = vi.fn();
    render(<TrayMenuDescriptor items={buildTrayMenuDescriptor({ paused: false })} onSelect={onSelect} />);
    const menu = screen.getByRole('menu', { name: 'Tray menu' });
    expect(within(menu).getByRole('menuitemcheckbox', { name: /Pause hook/ })).toHaveAttribute('aria-checked', 'false');
    expect(within(menu).getByText('Profiles')).toBeInTheDocument();
    await userEvent.click(within(menu).getByRole('menuitem', { name: /Open settings/ }));
    expect(onSelect).toHaveBeenCalledWith('open-settings', expect.objectContaining({ id: 'open-settings' }));
    await userEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /Pause hook/ }));
    expect(onSelect).toHaveBeenLastCalledWith('pause-hook', expect.objectContaining({ type: 'checkbox' }));
    await userEvent.click(within(menu).getByRole('menuitem', { name: /Exit/ }));
    expect(onSelect).toHaveBeenLastCalledWith('exit', expect.objectContaining({ danger: true }));
  });
});
