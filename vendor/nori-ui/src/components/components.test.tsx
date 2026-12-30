import { useState } from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Button,
  Switch,
  SegmentedControl,
  Input,
  DropdownMenu,
  Modal,
  Tabs,
  Checkbox,
} from '../index';

afterEach(cleanup);

describe('Button', () => {
  it('fires onClick and applies variant class', async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" onClick={onClick}>Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).toHaveClass('nori-button--primary');
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Nope</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Nope' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Switch', () => {
  it('toggles via role=switch and row label click fires only once', async () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return <Switch label="Overlay mode" hint="Draw over Resolve" checked={on} onChange={setOn} />;
    }
    render(<Demo />);
    const sw = screen.getByRole('switch', { name: 'Overlay mode' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByText('Overlay mode'));
    expect(sw).toHaveAttribute('aria-checked', 'false');
  });
});

describe('SegmentedControl', () => {
  it('selects on click and supports arrow keys', async () => {
    function Demo() {
      const [v, setV] = useState('a');
      return (
        <SegmentedControl
          aria-label="Mode"
          value={v}
          onChange={setV}
          options={[
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta' },
          ]}
        />
      );
    }
    render(<Demo />);
    const alpha = screen.getByRole('radio', { name: 'Alpha' });
    const beta = screen.getByRole('radio', { name: 'Beta' });
    expect(alpha).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(beta);
    expect(beta).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard('{ArrowLeft}');
    expect(alpha).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Input', () => {
  it('sets aria-invalid when error is passed and wires label', () => {
    render(<Input label="Profile name" error="Required" />);
    const input = screen.getByLabelText('Profile name');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});

describe('DropdownMenu', () => {
  it('opens, invokes item callback and closes on Escape', async () => {
    const onPick = vi.fn();
    render(
      <DropdownMenu
        trigger={<Button>Open menu</Button>}
        items={[
          { label: 'Rename', shortcut: 'F2', onSelect: onPick },
          { type: 'separator' },
          { label: 'Delete', danger: true },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: /Rename/ }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('Modal', () => {
  it('renders dialog on open and closes on Escape', async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open={false} onClose={onClose} title="Delete preset" />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    rerender(<Modal open onClose={onClose} title="Delete preset" />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Tabs & Checkbox', () => {
  it('switches tab and toggles checkbox', async () => {
    function Demo() {
      const [tab, setTab] = useState('general');
      const [checked, setChecked] = useState(false);
      return (
        <>
          <Tabs
            aria-label="Settings"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'general', label: 'General' },
              { value: 'keys', label: 'Hotkeys' },
            ]}
          />
          <Checkbox label="Auto-save" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        </>
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('tab', { name: 'Hotkeys' }));
    expect(screen.getByRole('tab', { name: 'Hotkeys' })).toHaveAttribute('aria-selected', 'true');
    const cb = screen.getByRole('checkbox', { name: 'Auto-save' });
    await userEvent.click(cb);
    expect(cb).toBeChecked();
  });
});
