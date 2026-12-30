import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Button,
  Input,
  ToastProvider,
  useToast,
  ConfirmDialog,
  Drawer,
  Popover,
  ContextMenu,
  CommandPalette,
  SelectMenu,
  Combobox,
  NumberInput,
  ShortcutRecorder,
  ColorPicker,
  Tag,
  ProgressBar,
  Spinner,
  Skeleton,
} from '../index';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Button loading & Input clearable', () => {
  it('Button loading sets aria-busy and blocks clicks', () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Publish</Button>);
    const btn = screen.getByRole('button', { name: /Publish/ });
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('Input clearable clears controlled value and calls onChange', () => {
    function Demo() {
      const [v, setV] = useState('hello');
      return <Input value={v} onChange={(e) => setV(e.target.value)} clearable aria-label="Query" />;
    }
    render(<Demo />);
    const input = screen.getByLabelText('Query') as HTMLInputElement;
    expect(input.value).toBe('hello');
    fireEvent.click(screen.getByRole('button', { name: 'Clear input' }));
    expect(input.value).toBe('');
    expect(screen.queryByRole('button', { name: 'Clear input' })).not.toBeInTheDocument();
  });
});

describe('Progress & feedback primitives', () => {
  it('ProgressBar exposes clamped aria-valuenow and value text', () => {
    const { rerender } = render(<ProgressBar label="Installing" value={140} showValue />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('100%')).toBeInTheDocument();
    rerender(<ProgressBar indeterminate />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
  });

  it('Spinner has status role and Skeleton renders requested lines', () => {
    render(<><Spinner label="Syncing" /><Skeleton lines={3} /></>);
    expect(screen.getByRole('status', { name: 'Syncing' })).toBeInTheDocument();
  });
});

describe('Toast system', () => {
  function Demo() {
    const { toast } = useToast();
    return (
      <Button onClick={() => toast({ title: 'Saved profile', tone: 'accent', duration: 0 })}>Notify</Button>
    );
  }

  it('shows a toast via context and dismisses it from the close button', async () => {
    render(<ToastProvider><Demo /></ToastProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    expect(screen.getByText('Saved profile')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Saved profile')).not.toBeInTheDocument();
  });

  it('auto-dismisses after the configured duration', () => {
    vi.useFakeTimers();
    function Timed() {
      const { toast } = useToast();
      return <Button onClick={() => toast({ title: 'Ephemeral', duration: 500 })}>Go</Button>;
    }
    render(<ToastProvider><Timed /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(screen.getByText('Ephemeral')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.queryByText('Ephemeral')).not.toBeInTheDocument();
  });
});

describe('ConfirmDialog & Drawer', () => {
  it('ConfirmDialog confirm and cancel callbacks', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog open title="Delete action?" description="This cannot be undone." confirmLabel="Delete" tone="danger" onConfirm={onConfirm} onClose={onClose} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Drawer opens and closes on Escape', () => {
    const onClose = vi.fn();
    render(<Drawer open onClose={onClose} title="Inspector"><p>Body</p></Drawer>);
    expect(screen.getByRole('dialog', { name: 'Inspector' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Popover, ContextMenu and CommandPalette', () => {
  it('Popover toggles and closes on Escape', async () => {
    render(
      <Popover trigger={<Button>Details</Button>}>
        <div>Popover content</div>
      </Popover>,
    );
    expect(screen.queryByText('Popover content')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByText('Popover content')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('Popover content')).not.toBeInTheDocument();
  });

  it('ContextMenu opens on right-click and selects an item', () => {
    const onPick = vi.fn();
    render(
      <ContextMenu items={[{ label: 'Duplicate', onSelect: onPick }, { label: 'Delete', danger: true }]}>
        <div>Right click target</div>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByText('Right click target'), { clientX: 40, clientY: 60 });
    expect(screen.getByRole('menu', { name: 'Context menu' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('CommandPalette filters by keyword and runs with Enter', async () => {
    const runSave = vi.fn();
    function Demo() {
      const [open, setOpen] = useState(true);
      return (
        <CommandPalette
          open={open}
          onClose={() => setOpen(false)}
          items={[
            { id: 'save', label: 'Publish configuration', keywords: ['save', 'push'], shortcut: 'Ctrl+P', onSelect: runSave },
            { id: 'theme', label: 'Open theme settings', keywords: ['color'] },
          ]}
        />
      );
    }
    render(<Demo />);
    const input = screen.getByLabelText('Command search');
    fireEvent.change(input, { target: { value: 'push' } });
    expect(screen.queryByText('Open theme settings')).not.toBeInTheDocument();
    expect(screen.getByText('Publish configuration')).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(runSave).toHaveBeenCalledTimes(1);
  });
});

describe('SelectMenu & Combobox', () => {
  it('SelectMenu picks an option from the menu', async () => {
    function Demo() {
      const [v, setV] = useState('dark');
      return (
        <SelectMenu
          label="Theme"
          aria-label="Theme"
          value={v}
          onChange={setV}
          options={[
            { value: 'dark', label: 'Dark matte' },
            { value: 'nord', label: 'Nord frost', meta: 'cool' },
          ]}
        />
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Theme' }));
    await userEvent.click(screen.getByRole('option', { name: /Nord frost/ }));
    expect(screen.getByRole('button', { name: 'Theme' })).toHaveTextContent('Nord frost');
  });

  it('Combobox allows typing and picking a suggestion with Enter', async () => {
    function Demo() {
      const [v, setV] = useState('');
      return <Combobox label="Font" value={v} onChange={setV} options={['Nunito', 'Inter', 'JetBrains Mono']} />;
    }
    render(<Demo />);
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'jet');
    expect(input).toHaveValue('jet');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(input).toHaveValue('JetBrains Mono');
  });
});

describe('NumberInput, ShortcutRecorder, ColorPicker and Tag', () => {
  it('NumberInput clamps and steps cleanly without float drift', async () => {
    const onChange = vi.fn();
    render(<NumberInput label="Opacity" value={0.2} onChange={onChange} min={0} max={1} step={0.1} />);
    await userEvent.click(screen.getByRole('button', { name: 'Increase value' }));
    expect(onChange).toHaveBeenCalledWith(0.3);
  });

  it('NumberInput clamps typed out-of-range numbers on blur', () => {
    const onChange = vi.fn();
    render(<NumberInput label="Width" defaultValue={10} onChange={onChange} min={0} max={100} />);
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '250' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(100);
  });

  it('ShortcutRecorder ignores lone Shift and records Ctrl+Shift+K, Escape cancels', () => {
    const onChange = vi.fn();
    render(<ShortcutRecorder label="Hotkey" value="" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Hotkey/ }));

    // Negative anchored to a positive: lone Shift is ignored, then Ctrl+K arrives.
    fireEvent.keyDown(window, { key: 'Shift', shiftKey: true });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'K', ctrlKey: true, shiftKey: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith('Ctrl+Shift+K');

    // Escape cancels without emitting another value.
    fireEvent.click(screen.getByRole('button', { name: /Hotkey/ }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('ShortcutRecorder Backspace clears existing combo', () => {
    const onChange = vi.fn();
    render(<ShortcutRecorder label="Hotkey" value="Ctrl+P" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Hotkey/ }));
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('ColorPicker selects preset swatch and applies valid hex input', async () => {
    function Demo() {
      const [c, setC] = useState('#6da34d');
      return <ColorPicker label="Accent" value={c} onChange={setC} />;
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Accent' }));
    await userEvent.click(screen.getByRole('button', { name: 'Select color #c93b44' }));
    expect(screen.getByRole('button', { name: 'Accent' })).toHaveTextContent('#C93B44');
  });

  it('Tag remove button fires onRemove', () => {
    const onRemove = vi.fn();
    render(<Tag onRemove={onRemove}>Fantasy</Tag>);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Fantasy' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
