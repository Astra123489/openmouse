import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Alert, Button, Checkbox, ColorPicker, NumberInput, Popover, Stepper } from '../index';

afterEach(cleanup);

describe('Alert rework', () => {
  it('renders tone icon and separates body content from title', () => {
    const { container } = render(<Alert tone="warning" title="Heads up">Two actions lack hotkeys.</Alert>);
    expect(container.querySelector('.nori-alert__icon svg')).not.toBeNull();
    expect(container.querySelector('.nori-alert__content')).toHaveTextContent('Two actions lack hotkeys.');
  });

  it('allows hiding icon with icon={null}', () => {
    const { container } = render(<Alert tone="info" icon={null}>Info</Alert>);
    expect(container.querySelector('.nori-alert__icon')).toBeNull();
  });
});

describe('Stepper rework', () => {
  it('renders dedicated rail half-lines with invisible outer ends and equal step columns', () => {
    const { container } = render(
      <Stepper current={1} steps={[{ label: 'Connect Resolve', description: 'Bridge' }, { label: 'Choose', description: 'Actions' }, { label: 'Publish', description: 'Write' }]} />,
    );
    const steps = container.querySelectorAll('li.nori-stepper__step');
    expect(steps).toHaveLength(3);
    const lines = container.querySelectorAll('.nori-stepper__line');
    expect(lines).toHaveLength(6); // two half-lines per column
    expect(lines[0]).toHaveAttribute('data-invisible', 'true');
    expect(lines[5]).toHaveAttribute('data-invisible', 'true');
  });
});

describe('Popover viewport collision', () => {
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', { value: originalInnerWidth, configurable: true, writable: true });
    Object.defineProperty(window, 'innerHeight', { value: originalInnerHeight, configurable: true, writable: true });
    vi.restoreAllMocks();
  });

  function mockGeometry(triggerRect: { left: number; right: number; top: number; bottom: number; width: number; height: number }, panelW = 300, panelH = 120) {
    Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('nori-popover-wrap')) return { ...triggerRect, x: triggerRect.left, y: triggerRect.top, toJSON: () => ({}) } as DOMRect;
      return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('nori-popover-panel') ? panelW : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('nori-popover-panel') ? panelH : 0;
    });
  }

  it('shifts a near-right-edge popover left so it stays inside the viewport', async () => {
    mockGeometry({ left: 710, right: 790, top: 100, bottom: 132, width: 80, height: 32 }, 300, 120);
    render(
      <Popover trigger={<Button>Edge trigger</Button>}>
        <div>Panel body</div>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Edge trigger' }));
    const panel = screen.getByRole('dialog');
    expect(panel).toHaveStyle({ left: '492px', top: '140px' });
    expect(panel).toHaveAttribute('data-placement', 'bottom');
  });

  it('flips above the trigger when there is not enough room below', async () => {
    mockGeometry({ left: 40, right: 120, top: 520, bottom: 552, width: 80, height: 32 }, 300, 120);
    render(
      <Popover trigger={<Button>Bottom trigger</Button>}>
        <div>Panel body</div>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Bottom trigger' }));
    const panel = screen.getByRole('dialog');
    expect(panel).toHaveAttribute('data-placement', 'top');
    expect(panel).toHaveStyle({ top: '392px', left: '40px' });
  });
});

describe('NumberInput split layout, Checkbox disabled label, ColorPicker label wiring', () => {
  it('NumberInput layout="split" renders outer minus/plus buttons that step values', async () => {
    const onChange = vi.fn();
    const { container } = render(<NumberInput label="Opacity" defaultValue={50} onChange={onChange} step={5} suffix="%" layout="split" />);
    expect(container.querySelectorAll('.nori-number__split-btn')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Increase value' }));
    expect(onChange).toHaveBeenCalledWith(55);
    await userEvent.click(screen.getByRole('button', { name: 'Decrease value' }));
    expect(onChange).toHaveBeenCalledWith(50);
  });

  it('Checkbox disabled marks wrapper so label dims with box', () => {
    render(<Checkbox label="Locked setting" disabled />);
    const label = screen.getByText('Locked setting').closest('label');
    expect(label).toHaveAttribute('data-disabled', 'true');
  });

  it('ColorPicker label htmlFor matches the trigger button id so getByLabelText and label click work', async () => {
    render(<ColorPicker label="Accent colour" value="#6da34d" onChange={() => {}} />);
    const btn = screen.getByLabelText('Accent colour');
    expect(btn.tagName).toBe('BUTTON');
    await userEvent.click(screen.getByText('Accent colour'));
    expect(screen.getByRole('button', { name: 'Select color #c93b44' })).toBeInTheDocument();
  });
});
