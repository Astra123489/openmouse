import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { IconButton, Modal, Select, SelectMenu, SplitPane } from '../index';

const componentsCss = readFileSync(`${process.cwd()}/src/styles/components.css`, 'utf8');
const layoutCss = readFileSync(`${process.cwd()}/src/styles/layout.css`, 'utf8');

afterEach(() => {
  cleanup();
});

function ruleBody(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!m) throw new Error(`CSS rule not found: ${selector}`);
  return m[1];
}

describe('IconButton danger hover (#3 pick)', () => {
  it('uses maroon face, warm pink icon and matching dark-red ring + ledge instead of the 22% wash', () => {
    const body = ruleBody(componentsCss, '.nori-icon-button--danger:hover:not(:disabled)');
    expect(body).toContain('background: #3d2123');
    expect(body).toContain('color: #f2a3a8');
    expect(body).toContain('box-shadow: 0 0 0 1.5px #7a4145, 0 2px 0 #6a373b');
    expect(body).not.toContain('22%');

    const activeBody = ruleBody(componentsCss, '.nori-icon-button--danger:active:not(:disabled)');
    expect(activeBody).toContain('background: #3d2123');
  });

  it('still renders the danger IconButton variant class', () => {
    const { container } = render(
      <IconButton variant="danger" aria-label="Delete row">x</IconButton>,
    );
    expect(container.querySelector('button')?.className).toContain('nori-icon-button--danger');
  });
});

describe('Select custom dropdown (#2 pick)', () => {
  it('renders a raised button trigger, not an OS-popup select trigger, and shows the selected row tint + check', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select label="Template" name="tpl" defaultValue="tauri" onChange={onChange}>
        <option value="react">React + TypeScript</option>
        <option value="tauri">Tauri desktop</option>
        <option value="node">Node CLI</option>
      </Select>,
    );

    const trigger = screen.getByRole('button', { name: 'Template' });
    expect(trigger.className).toContain('nori-select');
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('Tauri desktop');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    const listbox = screen.getByRole('listbox');
    // Portaled directly to document.body so a Modal's overflow never clips it.
    expect(listbox.parentElement).toBe(document.body);

    const selected = screen.getByRole('option', { name: /Tauri desktop/ });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(selected.className).toContain('nori-select-option--selected');
    expect(selected.querySelector('.nori-select-option__check')).not.toBeNull();

    await user.click(screen.getByRole('option', { name: 'React + TypeScript' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.value).toBe('react');
    expect(trigger).toHaveTextContent('React + TypeScript');
    expect(screen.queryByRole('listbox')).toBeNull();

    // Native hidden select carries the form value under `name`.
    const native = document.querySelector('select[name="tpl"]') as HTMLSelectElement;
    expect(native.value).toBe('react');
  });

  it('supports controlled value and keyboard Arrow/Enter selection', async () => {
    function Demo() {
      const [v, setV] = useState('a');
      return (
        <Select label="Channel" value={v} onChange={(e) => setV(e.target.value)}>
          <option value="a">Stable</option>
          <option value="b">Beta</option>
          <option value="c" disabled>Canary (disabled)</option>
          <option value="d">Nightly</option>
        </Select>
      );
    }
    render(<Demo />);
    const trigger = screen.getByRole('button', { name: 'Channel' });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    // Starts on selected index 0 (Stable); ArrowDown moves to 1 (Beta); another ArrowDown skips disabled Canary to 3 (Nightly).
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(trigger).toHaveTextContent('Nightly');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('flips its portaled menu above the trigger when there is not enough space below', async () => {
    const user = userEvent.setup();
    render(
      <Select label="Edge" defaultValue="one">
        <option value="one">One</option>
        <option value="two">Two</option>
      </Select>,
    );
    const trigger = screen.getByRole('button', { name: 'Edge' });
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      x: 20, y: 730, left: 20, right: 220, top: 730, bottom: 764, width: 200, height: 34, toJSON: () => ({}),
    } as DOMRect);

    const proto = HTMLElement.prototype;
    const origOffsetHeight = Object.getOwnPropertyDescriptor(proto, 'offsetHeight')!;
    Object.defineProperty(proto, 'offsetHeight', { configurable: true, get() { return 240; } });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true, writable: true });

    try {
      await user.click(trigger);
      const listbox = screen.getByRole('listbox');
      expect(listbox).toHaveAttribute('data-placement', 'top');
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origOffsetHeight);
      Object.defineProperty(window, 'innerHeight', { value: 768, configurable: true, writable: true });
    }
  });
});

describe('Dropdowns inside Modal', () => {
  it('Select inside Modal updates value, closes its menu on Escape without closing the Modal, and stays unclipped', async () => {
    const user = userEvent.setup();
    const onModalClose = vi.fn();
    render(
      <Modal open onClose={onModalClose} title="Create a new project">
        <Select label="Template" defaultValue="react">
          <option value="react">React + TypeScript</option>
          <option value="tauri">Tauri desktop</option>
        </Select>
      </Modal>,
    );

    const trigger = screen.getByRole('button', { name: 'Template' });
    await user.click(trigger);
    const menu = screen.getByRole('listbox');
    expect(menu.parentElement).toBe(document.body);
    // Menu is outside .nori-dialog in the DOM tree.
    expect(menu.closest('.nori-dialog')).toBeNull();

    await user.click(screen.getByRole('option', { name: 'Tauri desktop' }));
    expect(onModalClose).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent('Tauri desktop');

    await user.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    // Pin both Escape mechanisms independently: propagation to document bubble must stop,
    // and the event must be marked defaultPrevented for consumers that check defaultPrevented.
    const bubbleSpy = vi.fn();
    document.addEventListener('keydown', bubbleSpy);
    let sawDefaultPrevented: boolean | null = null;
    const captureObserver = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') sawDefaultPrevented = e.defaultPrevented;
    };
    window.addEventListener('keydown', captureObserver, true);
    try {
      await user.keyboard('{Escape}');
    } finally {
      document.removeEventListener('keydown', bubbleSpy);
      window.removeEventListener('keydown', captureObserver, true);
    }
    expect(bubbleSpy).not.toHaveBeenCalled();
    expect(sawDefaultPrevented).toBe(true);

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onModalClose).not.toHaveBeenCalled();

    // A second Escape, with no dropdown open, closes the Modal normally.
    await user.keyboard('{Escape}');
    expect(onModalClose).toHaveBeenCalledTimes(1);
  });

  it('portaled SelectMenu works inside Modal and Escape closes only the menu', async () => {
    const user = userEvent.setup();
    const onModalClose = vi.fn();
    function Demo() {
      const [val, setVal] = useState('dark');
      return (
        <Modal open onClose={onModalClose} title="Theme">
          <SelectMenu
            label="Theme"
            aria-label="Theme"
            value={val}
            onChange={setVal}
            options={[
              { value: 'dark', label: 'Dark matte' },
              { value: 'nord', label: 'Nord frost' },
            ]}
          />
        </Modal>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Theme' }));
    const menu = screen.getByRole('listbox');
    expect(menu.parentElement).toBe(document.body);

    // Pointerdown inside the portaled menu must not be treated as an outside click.
    await user.click(screen.getByRole('option', { name: /Nord frost/ }));
    expect(screen.getByRole('button', { name: 'Theme' })).toHaveTextContent('Nord frost');
    expect(onModalClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Theme' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onModalClose).not.toHaveBeenCalled();
  });
});

describe('SplitPane handle (#7 pick, hover-only visibility)', () => {
  it('keeps groove and knob hidden at rest and reveals them only on hover, focus or active drag', () => {
    const gripBase = ruleBody(layoutCss, '.nori-split__grip');
    expect(gripBase).toMatch(/opacity:\s*0\s*;/);

    const grooveBase = ruleBody(layoutCss, '.nori-split__divider::after');
    expect(grooveBase).toMatch(/opacity:\s*0\s*;/);

    const hoverReveal = ruleBody(layoutCss, [
      '.nori-split__divider:hover .nori-split__grip',
      '.nori-split__divider:focus-visible .nori-split__grip',
      '.nori-split__divider--active .nori-split__grip',
    ].join(',\n'));
    expect(hoverReveal).toMatch(/opacity:\s*1\s*;/);

    const verticalGrip = ruleBody(layoutCss, '.nori-split--vertical .nori-split__grip');
    expect(verticalGrip).toMatch(/width:\s*22px/);
    expect(verticalGrip).toMatch(/height:\s*4px/);
  });

  it('renders the grip element and marks divider --active during drag so the handle stays visible while dragging', () => {
    const { container } = render(
      <SplitPane first={<div>L</div>} second={<div>R</div>} />,
    );
    const divider = screen.getByRole('separator', { name: 'Resize panes' });
    expect(divider.querySelector('.nori-split__grip')).not.toBeNull();
    expect(divider).not.toHaveClass('nori-split__divider--active');

    fireEvent.pointerDown(divider, { clientX: 100, clientY: 50 });
    expect(divider).toHaveClass('nori-split__divider--active');
    fireEvent.pointerUp(window);
    expect(divider).not.toHaveClass('nori-split__divider--active');
    expect(container.querySelector('.nori-split--horizontal')).not.toBeNull();
  });
});
