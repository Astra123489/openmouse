import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  ErrorBoundary,
  HookHealthIndicator,
  LightingEffectEditor,
  MacroStepList,
  MouseButtonRecorder,
  OverlaySurface,
  PollingRateSelector,
  ProfileSwitcher,
  ReorderableList,
  SettingsRow,
  WheelMenuEditor,
  type DetectedDevice,
  type LightingConfig,
  type LightingEffect,
  type MacroStep,
  type WheelSegment,
} from '../index';

afterEach(cleanup);

const mouse: DetectedDevice = {
  id: 'd1',
  name: 'Logitech G Pro X Superlight',
  vendor: 'Logitech',
  vid: '046d',
  pid: 'c52b',
  connection: '2.4g',
  battery: 72,
  charging: true,
  activeProfile: 'Valorant',
  dpi: 1600,
  pollingHz: 1000,
  support: 'verified',
};

describe('DeviceTile', () => {
  it('renders detected identity, monospace VID/PID and telemetry stats', () => {
    const { container } = render(<DeviceTile device={mouse} selected />);
    expect(screen.getByText('Logitech G Pro X Superlight')).toBeInTheDocument();
    expect(screen.getByText('VID 046D · PID C52B')).toHaveClass('nori-devicetile__ids');
    expect(screen.getByText('2.4 GHz')).toBeInTheDocument();
    expect(screen.getByText('72% · Charging')).toBeInTheDocument();
    expect(screen.getByText('Valorant')).toBeInTheDocument();
    expect(screen.getByText('1,600 DPI')).toBeInTheDocument();
    expect(screen.getByText('1,000 Hz')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select Logitech G Pro X Superlight' })).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('[draggable="true"]')).toBeNull();
  });

  it('fires select, open, reconnect and forget actions', async () => {
    const onSelect = vi.fn();
    const onOpen = vi.fn();
    const onForget = vi.fn();
    const onReconnect = vi.fn();
    render(<DeviceTile device={mouse} onSelect={onSelect} onOpen={onOpen} onForget={onForget} onReconnect={onReconnect} />);
    await userEvent.click(screen.getByRole('button', { name: `Select ${mouse.name}` }));
    expect(onSelect).toHaveBeenCalledWith(mouse);
    await userEvent.click(screen.getByRole('button', { name: 'Open device' }));
    expect(onOpen).toHaveBeenCalledWith(mouse);
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(onReconnect).toHaveBeenCalledWith(mouse);
    await userEvent.click(screen.getByRole('button', { name: `More actions for ${mouse.name}` }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Forget device' }));
    expect(onForget).toHaveBeenCalledWith(mouse);
  });

  it('explains unsupported devices and links to diagnostics instead of opening them', async () => {
    const onOpen = vi.fn();
    const onDiagnose = vi.fn();
    const unsupported: DetectedDevice = { ...mouse, support: 'unsupported', battery: null, dpi: null, pollingHz: null };
    render(<DeviceTile device={unsupported} onOpen={onOpen} onDiagnose={onDiagnose} />);
    expect(screen.getByText(/No driver profile matches this device/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open device' })).toBeDisabled();
    expect(screen.queryByText(/Charging/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Diagnostics' }));
    expect(onDiagnose).toHaveBeenCalledWith(unsupported);
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('DetectorStatus', () => {
  it('shows live scan, connected count, last scan time and retry without stealing focus', async () => {
    const onRetry = vi.fn();
    const { container, rerender } = render(<DetectorStatus state="scanning" />);
    expect(screen.getByText('Scanning for devices…')).toBeInTheDocument();
    expect(container.querySelector('.nori-detector')).toHaveAttribute('data-state', 'scanning');
    expect(container.querySelector('.nori-detector')).toHaveAttribute('aria-live', 'polite');
    expect(document.activeElement).toBe(document.body);

    rerender(<DetectorStatus state="connected" deviceCount={2} lastScanAt="20:41:07" onRetry={onRetry} />);
    expect(screen.getByText('2 devices connected')).toBeInTheDocument();
    expect(screen.getByText('Last scan 20:41:07')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Rescan' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('offers access enablement for unsupported devices and Retry for errors', async () => {
    const onEnableAccess = vi.fn();
    const onRetry = vi.fn();
    const { rerender } = render(<DetectorStatus state="unsupported" onEnableAccess={onEnableAccess} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Enable access' }));
    expect(onEnableAccess).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(<DetectorStatus state="error" message="USB access denied" onRetry={onRetry} />);
    expect(screen.getByText('USB access denied')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    rerender(<DetectorStatus state="no-device" />);
    expect(screen.getByText('No supported device detected')).toBeInTheDocument();
  });
});

describe('ActionPicker', () => {
  it('switches category and emits a preset action', async () => {
    const onChange = vi.fn();
    function Demo() {
      const [value, setValue] = useState<Parameters<typeof ActionPicker>[0]['value']>(null);
      return (
        <ActionPicker
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Action category' }));
    await userEvent.click(screen.getByRole('option', { name: /Mouse button/ }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    await userEvent.click(screen.getByRole('button', { name: 'Mouse button' }));
    await userEvent.click(screen.getByRole('option', { name: /^Back$/ }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'mouse', value: 'Back', label: 'Back' });
    expect(screen.getByText('Current')).toBeInTheDocument();
  });

  it('filters presets, macros and profiles through the search field', async () => {
    const onChange = vi.fn();
    render(
      <ActionPicker
        onChange={onChange}
        macros={[{ id: 'm1', label: 'Rapid fire', meta: '12 steps' }]}
      />,
    );
    await userEvent.type(screen.getByLabelText('Search actions'), 'play');
    const results = screen.getByRole('listbox', { name: 'Action search results' });
    await userEvent.click(within(results).getByRole('option', { name: /Play Pause/ }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'media', value: 'PlayPause', label: 'Play Pause' });

    await userEvent.type(screen.getByLabelText('Search actions'), 'rapid');
    await userEvent.click(within(screen.getByRole('listbox', { name: 'Action search results' })).getByRole('option', { name: /Rapid fire/ }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'macro', value: 'm1', label: 'Rapid fire' });
  });

  it('captures a key chord through ShortcutRecorder and previews it as keycaps', async () => {
    const onChange = vi.fn();
    render(<ActionPicker value={{ category: 'combo', value: 'Ctrl+C', label: 'Ctrl+C' }} onChange={onChange} />);
    expect(screen.getByText('Captured')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Key combo/ }));
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith({ category: 'combo', value: 'Ctrl+Shift+K', label: 'Ctrl+Shift+K' });
  });

  it('keeps unsupported categories visible, disabled and explained', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ActionPicker
        categories={['macro', 'mouse']}
        unsupported={{ macro: 'This device has no onboard macro memory.' }}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Action category' }));
    const options = screen.getAllByRole('option');
    expect(options[0]).toBeDisabled();
    expect(options[0]).toHaveTextContent('Unavailable');
    expect(options[0]).toHaveTextContent('This device has no onboard macro memory.');
    expect(options[1]).toBeEnabled();

    // With no usable category left, the picker explains why instead of showing a broken editor.
    rerender(
      <ActionPicker
        categories={['macro']}
        unsupported={{ macro: 'This device has no onboard macro memory.' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('note')).toHaveTextContent('This device has no onboard macro memory.');
  });
});

describe('ButtonMapGrid', () => {
  const buttons = [
    { id: 'lmb', label: 'LMB', group: 'Primary', assigned: { category: 'mouse' as const, label: 'Left', value: 'Left' }, supported: true },
    { id: 'rmb', label: 'RMB', group: 'Primary', assigned: { category: 'combo' as const, label: 'Ctrl+C', value: 'Ctrl+C' }, supported: true },
    { id: 'dpi', label: 'DPI', group: 'Top', assigned: null, supported: true },
    { id: 'side', label: 'Side', group: 'Side', assigned: null, supported: false },
    { id: 'lock', label: 'Wheel', group: 'Wheel', assigned: null, supported: true, locked: true },
  ];

  it('renders grouped cells without drag handles or mouse artwork and opens an editor popover', async () => {
    const onSelectButton = vi.fn();
    const { container } = render(
      <ButtonMapGrid
        buttons={buttons}
        onSelectButton={onSelectButton}
        renderEditor={(button, close) => (
          <div>
            <span>Editing {button.label}</span>
            <button type="button" onClick={close}>
              Done
            </button>
          </div>
        )}
      />,
    );
    expect(screen.getByText('Primary')).toBeInTheDocument();
    expect(container.querySelector('[draggable="true"]')).toBeNull();
    expect(container.querySelector('svg.nori-mouse, img')).toBeNull();

    const cell = screen.getByRole('button', { name: 'RMB: Ctrl+C' });
    await userEvent.click(cell);
    expect(onSelectButton).toHaveBeenCalledWith(buttons[1]);
    expect(screen.getByText('Editing RMB')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('Editing RMB')).not.toBeInTheDocument();
  });

  it('disables unsupported and locked cells with explanatory tooltips', () => {
    render(<ButtonMapGrid buttons={buttons} />);
    expect(screen.getByRole('button', { name: 'Side: Unassigned' })).toBeDisabled();
    expect(screen.getByText('Not supported by this device')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wheel: Unassigned' })).toBeDisabled();
    expect(screen.getByText('Locked by the active profile')).toBeInTheDocument();
  });

  it('moves focus with arrow keys and emits layer/reset callbacks', async () => {
    const onChangeLayer = vi.fn();
    const onReset = vi.fn();
    render(<ButtonMapGrid buttons={buttons} onChangeLayer={onChangeLayer} onReset={onReset} />);
    const first = screen.getByRole('button', { name: 'LMB: Left' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'RMB: Ctrl+C' }));
    // Two rows below is out of range (and the only cell there is disabled) — focus stays put.
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'RMB: Ctrl+C' }));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'DPI: Unassigned' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'LMB: Left' }));

    await userEvent.click(screen.getByRole('button', { name: 'Shift' }));
    expect(onChangeLayer).toHaveBeenCalledWith(true);
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

describe('DpiStageEditor', () => {
  const stages = [
    { index: 1, dpi: 800, enabled: true },
    { index: 2, dpi: 1600, color: '#8fd0cf', enabled: true },
    { index: 3, dpi: 3200, enabled: false },
  ];

  it('activates, reorders with buttons only and removes stages', async () => {
    const onChange = vi.fn();
    const onActivate = vi.fn();
    const { container } = render(
      <DpiStageEditor stages={stages} activeIndex={2} onChange={onChange} onActivate={onActivate} />,
    );
    expect(container.querySelector('[draggable="true"]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Activate stage 2' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Activate stage 3' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Activate stage 1' }));
    expect(onActivate).toHaveBeenCalledWith(1);

    await userEvent.click(screen.getByRole('button', { name: 'Move stage 1 down' }));
    expect(onChange.mock.calls[0][0].map((s: { index: number }) => s.index)).toEqual([2, 1, 3]);

    onChange.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Remove stage 3' }));
    expect(onChange.mock.calls[0][0]).toHaveLength(2);
  });

  it('adds stages with the next free DPI and respects the capability limit', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <DpiStageEditor stages={stages} capabilities={{ maxStages: 4 }} onChange={onChange} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add stage' }));
    const added = onChange.mock.calls[0][0];
    expect(added).toHaveLength(4);
    expect(added[3]).toMatchObject({ index: 4, dpi: 3250, enabled: true });

    onChange.mockClear();
    rerender(<DpiStageEditor stages={stages} capabilities={{ maxStages: 3 }} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Add stage' })).toBeDisabled();
    expect(screen.getByText('3 / 3 stages')).toBeInTheDocument();
  });

  it('snaps duplicate DPI values to a free neighbour and hides colours when unsupported', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<DpiStageEditor stages={stages} onChange={onChange} />);
    const spin = screen.getByRole('spinbutton', { name: 'Stage 2 DPI' });
    fireEvent.focus(spin);
    fireEvent.change(spin, { target: { value: '800' } });
    fireEvent.blur(spin);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][1].dpi).toBe(850);
    expect(screen.getByRole('status')).toHaveTextContent('Stage 2 moved to 850 DPI to avoid a duplicate of 800 DPI.');

    rerender(<DpiStageEditor stages={stages} capabilities={{ colors: false }} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Stage 1 colour' })).not.toBeInTheDocument();
    expect(screen.getByText(/per-stage colour not supported/)).toBeInTheDocument();
  });
});

describe('MacroStepList', () => {
  const steps: MacroStep[] = [
    { id: 's1', kind: 'key-down', payload: 'Ctrl', delayMs: 0 },
    { id: 's2', kind: 'delay', payload: 120, delayMs: 0 },
    { id: 's3', kind: 'text', payload: 'hello', delayMs: 40 },
  ];

  it('selects a step, edits its payload and highlights the active playback step', async () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    const { container } = render(
      <MacroStepList
        steps={steps}
        onChange={onChange}
        onSelect={onSelect}
        onPlay={vi.fn()}
        onStop={vi.fn()}
        activeStepId="s2"
        playing
      />,
    );
    expect(container.querySelector('[draggable="true"]')).toBeNull();
    const active = screen.getByRole('button', { name: /Step 2: Delay 120/ });
    expect(active).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();

    const step1 = screen.getByRole('button', { name: /Step 1: Key down Ctrl/ });
    await userEvent.click(step1);
    expect(onSelect).toHaveBeenCalledWith('s1');
    const keyInput = screen.getByLabelText('Key or combo');
    fireEvent.change(keyInput, { target: { value: 'Ctrl+Shift' } });
    expect(onChange).toHaveBeenLastCalledWith([
      { id: 's1', kind: 'key-down', payload: 'Ctrl+Shift', delayMs: 0 },
      steps[1],
      steps[2],
    ]);
  });

  it('reorders with the up/down buttons and Alt+Arrow keys and deletes steps', async () => {
    const onReorder = vi.fn();
    const onChange = vi.fn();
    render(<MacroStepList steps={steps} onReorder={onReorder} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Move step 1 down' }));
    expect(onReorder.mock.calls[0][0].map((s: MacroStep) => s.id)).toEqual(['s2', 's1', 's3']);

    const firstRow = screen.getAllByRole('listitem')[0];
    fireEvent.keyDown(firstRow, { key: 'ArrowDown', altKey: true });
    expect(onReorder).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(firstRow, { key: 'ArrowUp', altKey: true });
    expect(onReorder).toHaveBeenCalledTimes(2);

    await userEvent.click(screen.getByRole('button', { name: 'Delete step 3' }));
    expect(onChange.mock.calls[0][0].map((s: MacroStep) => s.id)).toEqual(['s1', 's2']);
  });

  it('records/plays through callbacks and hides editing affordances when read-only', async () => {
    const onRecord = vi.fn();
    const onPlay = vi.fn();
    const { rerender } = render(<MacroStepList steps={steps} onRecord={onRecord} onPlay={onPlay} />);
    await userEvent.click(screen.getByRole('button', { name: 'Record' }));
    expect(onRecord).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onPlay).toHaveBeenCalledTimes(1);

    rerender(<MacroStepList steps={steps} readOnly />);
    expect(screen.queryByRole('button', { name: 'Delete step 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move step 1 up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move step 1 down' })).toBeDisabled();
  });
});

describe('HookHealthIndicator', () => {
  it('renders real telemetry with units and healthy state', () => {
    render(
      <HookHealthIndicator
        health={{
          hookInstalled: true,
          watchdogRestarts: 1,
          callbackP99Us: 128,
          droppedEvents: 0,
          uptimeSec: 8045,
          driverRssKb: 43520,
        }}
      />,
    );
    expect(screen.getByText('Hook installed')).toBeInTheDocument();
    expect(screen.getByText('128 µs')).toBeInTheDocument();
    expect(screen.getByText('2h 14m 5s')).toBeInTheDocument();
    expect(screen.getByText('42.5 MB')).toBeInTheDocument();
    expect(screen.getByText('Watchdog restarts')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('never fabricates numbers — missing telemetry renders as en dashes with a tooltip', () => {
    const { container } = render(<HookHealthIndicator health={{ hookInstalled: true }} />);
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    const unavailable = container.querySelectorAll('[data-available="false"]');
    expect(unavailable).toHaveLength(5);
    for (const stat of Array.from(unavailable)) {
      expect(stat.querySelector('.nori-stat__value')?.textContent).toBe('–');
    }
    expect(screen.getAllByText('Not reported by the driver').length).toBeGreaterThan(0);
  });

  it('shows degraded and lost-hook alerts and calls onDiagnose', async () => {
    const onDiagnose = vi.fn();
    const { rerender } = render(
      <HookHealthIndicator
        health={{ hookInstalled: true, droppedEvents: 2, watchdogRestarts: 1, callbackP99Us: 900 }}
        onDiagnose={onDiagnose}
      />,
    );
    expect(screen.getByText('Degraded')).toBeInTheDocument();
    expect(screen.getByText(/2 dropped events · 1 watchdog restart/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Diagnose' }));
    expect(onDiagnose).toHaveBeenCalledTimes(1);

    rerender(<HookHealthIndicator health={{ hookInstalled: false, lastHookLostAt: '20:12:00' }} />);
    expect(screen.getByText('Hook lost')).toBeInTheDocument();
    expect(screen.getByText(/Input hook is not installed/)).toBeInTheDocument();
    expect(screen.getByText(/Hook was lost at 20:12:00/)).toBeInTheDocument();
  });
});

describe('OverlaySurface', () => {
  it('renders above everything without focusing, trapping or stealing Escape', () => {
    const onDismiss = vi.fn();
    render(
      <OverlaySurface open monitor={2} onDismiss={onDismiss}>
        <div>Radial wheel</div>
      </OverlaySurface>,
    );
    const surface = document.querySelector('.nori-overlay-surface') as HTMLElement;
    expect(surface).not.toBeNull();
    expect(surface).toHaveAttribute('data-monitor', '2');
    expect(surface).toHaveAttribute('data-focusable', 'false');
    expect(surface).toHaveAttribute('data-transparent', 'true');
    expect(surface).not.toHaveAttribute('aria-modal');
    expect(screen.getByText('Radial wheel')).toBeInTheDocument();

    const content = surface.querySelector('.nori-overlay-surface__content') as HTMLElement;
    expect(content).not.toHaveAttribute('tabindex');
    expect(document.activeElement).toBe(document.body);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('supports click-through and opt-in focus/Escape dismissal', () => {
    const onDismiss = vi.fn();
    render(
      <OverlaySurface open clickThrough transparent={false} focusable label="Wheel overlay" onDismiss={onDismiss}>
        <div>Wheel</div>
      </OverlaySurface>,
    );
    const surface = document.querySelector('.nori-overlay-surface') as HTMLElement;
    expect(surface).toHaveClass('nori-overlay-surface--click-through');
    expect(surface).toHaveAttribute('data-click-through', 'true');
    expect(surface).toHaveAttribute('data-transparent', 'false');
    const content = screen.getByRole('region', { name: 'Wheel overlay' });
    expect(content).toHaveAttribute('tabindex', '0');
    content.focus();
    fireEvent.keyDown(content, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders nothing while closed', () => {
    render(
      <OverlaySurface open={false}>
        <div>Hidden wheel</div>
      </OverlaySurface>,
    );
    expect(screen.queryByText('Hidden wheel')).not.toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  it('catches render errors, reports them and retries without remounting the parent', async () => {
    let shouldThrow = true;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onError = vi.fn();
    function Bomb() {
      if (shouldThrow) throw new Error('DPI stage exploded');
      return <div>Recovered content</div>;
    }
    render(
      <ErrorBoundary onError={onError}>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('DPI stage exploded');
    expect(onError).toHaveBeenCalledTimes(1);
    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('Recovered content')).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it('supports a custom fallback renderer', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Bomb(): never {
      throw new Error('boom');
    }
    render(
      <ErrorBoundary
        fallback={(error, reset) => (
          <button type="button" onClick={reset}>
            Custom: {error.message}
          </button>
        )}
      >
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('button', { name: 'Custom: boom' })).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});

describe('WheelMenuEditor', () => {
  const segments: WheelSegment[] = [
    { id: 's1', label: 'Copy', action: { category: 'combo', label: 'Ctrl+C', value: 'Ctrl+C' }, color: '#6da34d' },
    { id: 's2', label: 'Paste', action: null, color: '#8fd0cf' },
  ];

  it('shows a circular preview, reorders without drag and edits the selected segment', async () => {
    const onChange = vi.fn();
    const { container } = render(<WheelMenuEditor segments={segments} onChange={onChange} />);
    expect(container.querySelectorAll('.nori-wheel-editor__spoke')).toHaveLength(2);
    expect(container.querySelector('[draggable="true"]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Move Copy down' }));
    expect(onChange.mock.calls[0][0].map((s: WheelSegment) => s.id)).toEqual(['s2', 's1']);

    await userEvent.click(screen.getByRole('button', { name: 'Edit segment 2: Paste' }));
    const labelInput = screen.getByLabelText('Label');
    expect(labelInput).toHaveValue('Paste');
    fireEvent.change(labelInput, { target: { value: 'Quick paste' } });
    expect(onChange.mock.calls[1][0][1].label).toBe('Quick paste');
    expect(screen.getByRole('group', { name: 'Action picker' })).toBeInTheDocument();
  });

  it('adds and removes segments up to the maximum', async () => {
    const onChange = vi.fn();
    render(<WheelMenuEditor segments={segments} maxSegments={2} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Add segment' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Remove segment Copy' }));
    expect(onChange.mock.calls[0][0].map((s: WheelSegment) => s.id)).toEqual(['s2']);
  });
});

describe('LightingEffectEditor', () => {
  it('emits effect, speed, direction and per-zone changes', async () => {
    const onChange = vi.fn();
    const baseProps = () => ({
      color: '#6da34d',
      brightness: 70,
      speed: 40,
      zones: [
        { id: 'z1', label: 'Left zone', color: '#6da34d', enabled: true },
        { id: 'z2', label: 'Right zone', color: '#8fd0cf' },
      ],
      capabilities: {
        effects: ['static', 'breathing', 'wave', 'off'] as LightingEffect[],
        supportsDirection: true,
      },
      onChange,
    });
    const { rerender } = render(<LightingEffectEditor effect="breathing" {...baseProps()} />);
    const effectGroup = screen.getByRole('radiogroup', { name: 'Lighting effect' });
    await userEvent.click(within(effectGroup).getByRole('radio', { name: 'Wave' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ effect: 'wave' }));

    fireEvent.change(screen.getByLabelText('Brightness'), { target: { value: '35' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ brightness: 35 }));

    fireEvent.change(screen.getByLabelText('Speed'), { target: { value: '80' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ speed: 80 }));

    await userEvent.click(screen.getByRole('switch', { name: 'Left zone enabled' }));
    const last = onChange.mock.calls[onChange.mock.calls.length - 1][0] as LightingConfig;
    expect(last.zones[0].enabled).toBe(false);
    expect(screen.getByRole('button', { name: 'Right zone' })).toBeInTheDocument();

    // Wave enables the direction control.
    rerender(<LightingEffectEditor effect="wave" {...baseProps()} />);
    const directionGroup = screen.getByRole('radiogroup', { name: 'Lighting direction' });
    await userEvent.click(within(directionGroup).getByRole('radio', { name: 'Right' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ direction: 'right', effect: 'wave' }));
  });

  it('hides controls the device does not support and disables colour when off', () => {
    render(
      <LightingEffectEditor
        effect="off"
        capabilities={{ effects: ['static', 'off'], supportsBrightness: false, supportsSpeed: false }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText('Brightness')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Speed')).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Lighting direction' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Colour' })).toBeDisabled();
  });
});

describe('ProfileSwitcher', () => {
  const profiles = [
    { id: 'p1', name: 'Default', description: 'General use' },
    { id: 'p2', name: 'Valorant', description: 'Low DPI' },
    { id: 'p3', name: 'Work', locked: true },
  ];

  it('selects profiles, lists bound apps and exposes lock + menu actions', async () => {
    const onSelect = vi.fn();
    const onLock = vi.fn();
    const onCreate = vi.fn();
    const onDelete = vi.fn();
    render(
      <ProfileSwitcher
        profiles={profiles}
        activeId="p1"
        bindings={[
          { app: 'valorant.exe', profileId: 'p1' },
          { app: 'notepad.exe', profileId: 'p2' },
        ]}
        onSelect={onSelect}
        onLock={onLock}
        onCreate={onCreate}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByText('valorant.exe')).toBeInTheDocument();
    expect(screen.queryByText('notepad.exe')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Active profile' }));
    await userEvent.click(screen.getByRole('option', { name: /Valorant/ }));
    expect(onSelect).toHaveBeenCalledWith('p2');

    await userEvent.click(screen.getByRole('button', { name: 'Lock profile switching' }));
    expect(onLock).toHaveBeenCalledWith(true);

    await userEvent.click(screen.getByRole('button', { name: 'Profile actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'New profile' }));
    expect(onCreate).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Profile actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete active profile' }));
    expect(onDelete).toHaveBeenCalledWith('p1');
  });

  it('locks switching: only the active profile stays selectable and delete is disabled', async () => {
    render(
      <ProfileSwitcher profiles={profiles} activeId="p1" locked onSelect={vi.fn()} onLock={vi.fn()} onDelete={vi.fn()} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Active profile' }));
    expect(screen.getByRole('option', { name: /Default/ })).toBeEnabled();
    expect(screen.getByRole('option', { name: /Valorant/ })).toBeDisabled();
    expect(screen.getByRole('option', { name: /Work/ })).toBeDisabled();
    expect(screen.getAllByText('Locked').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Profile actions' }));
    expect(screen.getByRole('menuitem', { name: 'Delete active profile' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Unlock switching' })).toBeEnabled();
  });
});

describe('AppProfileBinding', () => {
  const apps = [
    { id: 'a1', name: 'Valorant', process: 'VALORANT-Win64-Shipping.exe', profileId: 'p1' },
    { id: 'a2', name: 'Notepad', process: 'notepad.exe', profileId: null },
  ];
  const profiles = [
    { id: 'p1', name: 'Default' },
    { id: 'p2', name: 'Work' },
  ];

  it('filters apps by process and binds/unbinds profiles by exact name', () => {
    const onBind = vi.fn();
    render(<AppProfileBinding apps={apps} profiles={profiles} onBind={onBind} />);
    const search = screen.getByLabelText('Find application');
    fireEvent.change(search, { target: { value: 'notepad' } });
    expect(screen.queryByText('Valorant')).not.toBeInTheDocument();
    expect(screen.getByText('Notepad')).toBeInTheDocument();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getByText('Valorant')).toBeInTheDocument();

    const valorantProfile = screen.getByLabelText('Profile for Valorant');
    expect(valorantProfile).toHaveValue('Default');
    fireEvent.change(valorantProfile, { target: { value: 'Work' } });
    expect(onBind).toHaveBeenCalledWith('a1', 'p2');

    onBind.mockClear();
    fireEvent.change(valorantProfile, { target: { value: 'Wo' } });
    expect(onBind).not.toHaveBeenCalled();
    fireEvent.change(valorantProfile, { target: { value: '' } });
    expect(onBind).toHaveBeenCalledWith('a1', null);
  });
});

describe('BatteryGauge', () => {
  it('shows level, charging estimate and sparkline history', () => {
    render(<BatteryGauge level={72} charging samples={[66, 68, 70, 72]} estimateMinutes={135} />);
    expect(screen.getByText('72%')).toBeInTheDocument();
    expect(screen.getByText('Charging')).toBeInTheDocument();
    expect(screen.getByText('≈ 2h 15m until full')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Battery history, 4 samples' })).toBeInTheDocument();
  });

  it('renders en dash and no history when telemetry is unavailable', () => {
    render(<BatteryGauge level={null} />);
    expect(screen.getByText('–')).toBeInTheDocument();
    expect(screen.getByText('Not reported by this device')).toBeInTheDocument();
    expect(screen.getByText('No history yet')).toBeInTheDocument();
  });
});

describe('CapabilityBadge', () => {
  it('maps states to labels/tones and shows reason + source in a tooltip', () => {
    const { container, rerender } = render(
      <CapabilityBadge state="experimental" reason="Borrowed profile from a sibling model" source="OpenMouse registry" />,
    );
    expect(screen.getByText('Experimental')).toBeInTheDocument();
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Borrowed profile from a sibling model');
    expect(tip).toHaveTextContent('Source: OpenMouse registry');
    expect(container.querySelector('[data-state="experimental"]')).toBeInTheDocument();

    rerender(<CapabilityBadge state="read-only" />);
    expect(screen.getByText('Read-only')).toBeInTheDocument();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    rerender(<CapabilityBadge state="unsupported" dotOnly />);
    expect(screen.queryByText('Unsupported')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Unsupported')).toBeInTheDocument();
  });
});

describe('ReorderableList', () => {
  const items = ['Alpha', 'Beta', 'Gamma'];

  it('reorders with buttons and Alt+Arrow keys, announces moves and disables edge buttons', async () => {
    const onReorder = vi.fn();
    render(
      <ReorderableList
        items={items}
        getLabel={(item) => item.toLowerCase()}
        onReorder={onReorder}
        renderItem={(item) => <span>{item}</span>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Move alpha up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move gamma down' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Move beta up' }));
    expect(onReorder).toHaveBeenLastCalledWith(['Beta', 'Alpha', 'Gamma'], { from: 1, to: 0 });
    expect(screen.getByRole('status')).toHaveTextContent('Moved beta to position 1 of 3');

    const rows = screen.getAllByRole('listitem');
    fireEvent.keyDown(rows[0], { key: 'ArrowDown', altKey: true });
    expect(onReorder).toHaveBeenLastCalledWith(['Beta', 'Alpha', 'Gamma'], { from: 0, to: 1 });
    fireEvent.keyDown(rows[2], { key: 'ArrowDown', altKey: true });
    expect(onReorder).toHaveBeenCalledTimes(2);
  });

  it('exposes no drag-and-drop affordances', () => {
    const { container } = render(
      <ReorderableList items={items} onReorder={vi.fn()} renderItem={(item) => <span>{item}</span>} />,
    );
    expect(container.querySelector('[draggable]')).toBeNull();
    expect(container.querySelector('.nori-reorder__handle')).toBeNull();
  });
});

describe('MouseButtonRecorder', () => {
  it('captures single buttons, chords and wheel directions, and cancels on Escape', async () => {
    const onCapture = vi.fn();
    const { rerender } = render(<MouseButtonRecorder value="" onCapture={onCapture} />);
    const trigger = screen.getByRole('button', { name: 'Record mouse button' });

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Press mouse button or wheel/)).toBeInTheDocument();
    fireEvent.mouseDown(window, { button: 3 });
    fireEvent.mouseUp(window, { button: 3 });
    expect(onCapture).toHaveBeenLastCalledWith('Back');
    expect(trigger).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(trigger);
    fireEvent.mouseDown(window, { button: 0 });
    fireEvent.mouseDown(window, { button: 2 });
    fireEvent.mouseUp(window, { button: 2 });
    fireEvent.mouseUp(window, { button: 0 });
    expect(onCapture).toHaveBeenLastCalledWith('Left+Right');

    await userEvent.click(trigger);
    fireEvent.wheel(window, { deltaY: -120 });
    expect(onCapture).toHaveBeenLastCalledWith('WheelUp');

    await userEvent.click(trigger);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-pressed', 'false');
    expect(onCapture).toHaveBeenCalledTimes(3);

    rerender(<MouseButtonRecorder value="Left+Right" onCapture={onCapture} />);
    expect(screen.getByText('Left')).toBeInTheDocument();
    expect(screen.getByText('Right')).toBeInTheDocument();
    expect(screen.getByText('Chord')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear mouse binding' }));
    expect(onCapture).toHaveBeenLastCalledWith('');
  });

  it('caps chords at maxButtons and supports a custom cancel key', async () => {
    const onCapture = vi.fn();
    render(<MouseButtonRecorder value="" onCapture={onCapture} maxButtons={1} cancelKey="q" />);
    const trigger = screen.getByRole('button', { name: 'Record mouse button' });
    await userEvent.click(trigger);
    fireEvent.mouseDown(window, { button: 0 });
    fireEvent.mouseDown(window, { button: 4 });
    fireEvent.mouseUp(window, { button: 4 });
    fireEvent.mouseUp(window, { button: 0 });
    expect(onCapture).toHaveBeenLastCalledWith('Left');

    await userEvent.click(trigger);
    fireEvent.keyDown(window, { key: 'q' });
    expect(trigger).toHaveAttribute('aria-pressed', 'false');
    expect(onCapture).toHaveBeenCalledTimes(1);
  });
});

describe('SettingsRow', () => {
  it('renders title, description, capability and control with label association', async () => {
    const onChange = vi.fn();
    function Demo() {
      const [on, setOn] = useState(false);
      return (
        <SettingsRow
          title="Pause hook"
          description="Temporarily stop intercepting input."
          capability={<CapabilityBadge state="verified" />}
          htmlFor="pause-hook"
          control={
            <button
              id="pause-hook"
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => {
                setOn(!on);
                onChange(!on);
              }}
            >
              toggle
            </button>
          }
        />
      );
    }
    render(<Demo />);
    expect(screen.getByText('Temporarily stop intercepting input.')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByLabelText('Pause hook')).toHaveAttribute('role', 'switch');
    await userEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('marks disabled rows for assistive tech', () => {
    const { container } = render(
      <SettingsRow title="RGB lighting" description="Not supported" disabled control={<button type="button">Edit</button>} />,
    );
    const row = container.querySelector('.nori-settingsrow') as HTMLElement;
    expect(row).toHaveAttribute('aria-disabled', 'true');
    expect(row).toHaveAttribute('data-disabled', 'true');
  });
});

describe('CodeEditor', () => {
  const python = 'def hello():\n    # greet\n    return "hi"';

  it('highlights Python tokens, numbers lines and reports edits', () => {
    const onChange = vi.fn();
    const { container } = render(<CodeEditor value={python} onChange={onChange} />);
    const pre = container.querySelector('.nori-code-editor__pre') as HTMLElement;
    expect(pre).toHaveAttribute('aria-hidden', 'true');
    const keywords = Array.from(container.querySelectorAll('.nori-code__tok--keyword')).map((el) => el.textContent);
    expect(keywords).toEqual(['def', 'return']);
    expect(container.querySelector('.nori-code__tok--comment')?.textContent).toBe('# greet');
    expect(container.querySelector('.nori-code__tok--string')?.textContent).toBe('"hi"');
    expect(container.querySelectorAll('.nori-code-editor__gutter span')).toHaveLength(3);

    const textarea = screen.getByRole('textbox', { name: 'Code editor' });
    expect(textarea).toHaveValue(python);
    fireEvent.change(textarea, { target: { value: 'print(1)' } });
    expect(onChange).toHaveBeenCalledWith('print(1)');
  });

  it('inserts two spaces on Tab, toggles Run/Stop and respects readOnly', async () => {
    const onChange = vi.fn();
    const onRun = vi.fn();
    const onStop = vi.fn();
    const { rerender } = render(<CodeEditor value="ab" onChange={onChange} onRun={onRun} onStop={onStop} />);
    const textarea = screen.getByRole('textbox', { name: 'Code editor' }) as HTMLTextAreaElement;
    textarea.setSelectionRange(1, 1);
    fireEvent.keyDown(textarea, { key: 'Tab' });
    expect(onChange).toHaveBeenCalledWith('a  b');

    await userEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(onRun).toHaveBeenCalledTimes(1);

    rerender(<CodeEditor value="ab" onChange={onChange} onRun={onRun} onStop={onStop} running />);
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(onStop).toHaveBeenCalledTimes(1);

    rerender(<CodeEditor value="ab" readOnly lineNumbers={false} />);
    expect(screen.getByRole('textbox', { name: 'Code editor' })).toHaveAttribute('readonly');
    expect(document.querySelector('.nori-code-editor__gutter')).toBeNull();
  });
});

describe('PollingRateSelector', () => {
  it('gates rates by capability and reports the selected rate', async () => {
    const onChange = vi.fn();
    render(<PollingRateSelector supportedHz={[125, 500, 1000]} value={1000} onChange={onChange} />);
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '125 Hz' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: '250 Hz' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '8000 Hz' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '1000 Hz' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('radio', { name: '500 Hz' }));
    expect(onChange).toHaveBeenCalledWith(500);
  });

  it('flags an unsupported current value and fixed-rate devices', () => {
    const { rerender } = render(<PollingRateSelector supportedHz={[125, 500]} value={4000} onChange={vi.fn()} />);
    expect(screen.getByText('Unsupported')).toBeInTheDocument();
    expect(screen.getByRole('tooltip')).toHaveTextContent('4000 Hz is not supported by this device.');

    rerender(<PollingRateSelector supportedHz={[]} value={null} onChange={vi.fn()} />);
    expect(screen.getByText('Polling rate is fixed by the device and cannot be changed.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1000 Hz' })).toBeDisabled();
    expect(screen.getByText('Unsupported')).toBeInTheDocument();
  });
});
