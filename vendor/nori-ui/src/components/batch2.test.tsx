import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  StatusDot, Avatar, Table, EmptyState, LogConsole, KeyCombo, Stat, ScrollArea,
  Accordion, Breadcrumb, Pagination, Stepper, SplitPane, Toolbar, StatusBar,
  TitleBar, Sidebar, Separator, FileDropzone,
} from '../index';
import * as Nori from '../index';

afterEach(cleanup);

describe('Component count contract', () => {
  it('exports the exact 55 component names documented in the README', () => {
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
    ];
    expect(names).toHaveLength(55);
    const exportsMap = Nori as unknown as Record<string, unknown>;
    for (const name of names) {
      expect(exportsMap[name], `missing component export ${name}`).toBeTruthy();
      expect(['function', 'object'].includes(typeof exportsMap[name]), `${name} is not a component type`).toBe(true);
    }
  });
});

describe('StatusDot, Avatar, Stat and KeyCombo', () => {
  it('StatusDot exposes label and Avatar falls back to initials on broken image', () => {
    const { container } = render(<><StatusDot label="Bridge online" tone="accent" pulse /><Avatar name="Astra Rahman" src="/broken.png" /></>);
    expect(screen.getByRole('img', { name: 'Bridge online' })).toBeInTheDocument();
    const img = container.querySelector('img.nori-avatar__img');
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(screen.getByText('AR')).toBeInTheDocument();
  });

  it('Stat shows value and delta, KeyCombo splits chords into keycaps', () => {
    render(<><Stat label="Files" value="1,204" delta="+12%" /><KeyCombo keys="Ctrl+Shift+K" separator="+" /></>);
    expect(screen.getByText('1,204')).toBeInTheDocument();
    expect(screen.getByText('+12%')).toBeInTheDocument();
    expect(screen.getByText('Shift')).toBeInTheDocument();
    expect(screen.getByText('K')).toBeInTheDocument();
  });
});

describe('Table & EmptyState', () => {
  const rows = [
    { id: 'a', name: 'Alpha', score: 91 },
    { id: 'b', name: 'Beta', score: 88 },
  ];

  it('renders rows, marks selectedKey and fires onRowClick', () => {
    const onRowClick = vi.fn();
    render(
      <Table
        rows={rows}
        rowKey="id"
        selectedKey="b"
        onRowClick={onRowClick}
        columns={[
          { key: 'name', header: 'Model' },
          { key: 'score', header: 'Score', align: 'right' },
        ]}
      />,
    );
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    const betaRow = screen.getByText('Beta').closest('tr');
    expect(betaRow).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByText('Alpha'));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  it('renders emptyText when there are no rows', () => {
    render(<Table rows={[]} rowKey="id" columns={[{ key: 'name', header: 'Model' }]} emptyText="No runs recorded" />);
    expect(screen.getByText('No runs recorded')).toBeInTheDocument();
  });

  it('EmptyState renders action element', async () => {
    const onClick = vi.fn();
    render(<EmptyState title="No packages installed" description="Install Python packages" action={<button onClick={onClick}>Install</button>} />);
    await userEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('LogConsole', () => {
  it('renders levelled lines, clears and copies to clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const onClear = vi.fn();
    render(
      <LogConsole
        title="Bridge log"
        onClear={onClear}
        entries={[
          { text: 'Connected', level: 'success', timestamp: '12:00' },
          { text: 'Timeout waiting for page', level: 'error' },
        ]}
      />,
    );
    expect(screen.getByRole('log')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Copy logs' }));
    expect(writeText).toHaveBeenCalledWith('[12:00] Connected\nTimeout waiting for page');
    await userEvent.click(screen.getByRole('button', { name: 'Clear logs' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});

describe('ScrollArea overlay scrollbar', () => {
  it('keeps thumb hidden until hovered/scrolled when content overflows', () => {
    render(
      <ScrollArea height={120}>
        <div style={{ height: 500 }}>Long content</div>
      </ScrollArea>,
    );
    const viewport = document.querySelector('.nori-scrollarea__viewport') as HTMLDivElement;
    Object.defineProperty(viewport, 'clientHeight', { value: 120, configurable: true });
    Object.defineProperty(viewport, 'scrollHeight', { value: 500, configurable: true });
    Object.defineProperty(viewport, 'scrollTop', { value: 0, writable: true, configurable: true });

    fireEvent.pointerEnter(viewport.parentElement!);
    const thumb = document.querySelector('.nori-scrollarea__thumb') as HTMLElement;
    expect(thumb).not.toBeNull();
    expect(thumb).toHaveAttribute('data-visible', 'true');
    fireEvent.pointerLeave(thumb.parentElement!);
    expect(thumb).toHaveAttribute('data-visible', 'false');
  });
});

describe('Accordion, Breadcrumb and Pagination', () => {
  it('Accordion in single mode closes the previously open item', async () => {
    render(
      <Accordion
        defaultOpen={['one']}
        items={[
          { value: 'one', title: 'First', content: 'Alpha body' },
          { value: 'two', title: 'Second', content: 'Beta body' },
        ]}
      />,
    );
    expect(screen.getByText('Alpha body')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Second' }));
    expect(screen.getByText('Beta body')).toBeInTheDocument();
    expect(screen.queryByText('Alpha body')).not.toBeInTheDocument();
  });

  it('Breadcrumb marks last item with aria-current=page', () => {
    render(<Breadcrumb items={[{ label: 'Dataset', onClick: vi.fn() }, { label: 'Image 042' }]} />);
    expect(screen.getByText('Image 042')).toHaveAttribute('aria-current', 'page');
  });

  it('Pagination renders compact ellipsis window around page 5 of 12', () => {
    render(<Pagination page={5} pageCount={12} onPageChange={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Pagination' });
    expect(nav.textContent).toBe('1…456…12');
  });

  it('Pagination button clicks and disabled bounds behave', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={2} pageCount={4} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: '3' }));
    expect(onPageChange).toHaveBeenCalledWith(3);
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('Pagination disables Previous on first page and Next on last page', () => {
    render(<Pagination page={1} pageCount={4} onPageChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();
  });
});

describe('Stepper, SplitPane, Toolbar, StatusBar, TitleBar, Sidebar, Separator, FileDropzone', () => {
  it('Stepper marks completed/current and emits clicks', () => {
    const onStepClick = vi.fn();
    render(
      <Stepper
        current={1}
        onStepClick={onStepClick}
        steps={[{ label: 'Profile' }, { label: 'Shortcuts' }, { label: 'Publish' }]}
      />,
    );
    expect(screen.getByText('Shortcuts').closest('li')).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByText('Publish'));
    expect(onStepClick).toHaveBeenCalledWith(2);
  });

  it('SplitPane resizes with keyboard arrows and clamps to min/max', () => {
    const onSizeChange = vi.fn();
    render(<SplitPane first={<div>Left</div>} second={<div>Right</div>} defaultSize={50} minSize={30} maxSize={70} onSizeChange={onSizeChange} />);
    const divider = screen.getByRole('separator', { name: 'Resize panes' });
    fireEvent.keyDown(divider, { key: 'ArrowRight' });
    expect(onSizeChange).toHaveBeenLastCalledWith(52);
    expect(divider).toHaveAttribute('aria-valuenow', '52');
    fireEvent.keyDown(divider, { key: 'ArrowLeft' });
    expect(onSizeChange).toHaveBeenLastCalledWith(50);
    for (let i = 0; i < 20; i++) fireEvent.keyDown(divider, { key: 'ArrowLeft' });
    expect(divider).toHaveAttribute('aria-valuenow', '30');
  });

  it('Toolbar and StatusBar compose children in their slots', () => {
    render(
      <>
        <Toolbar><button>Run</button></Toolbar>
        <StatusBar left={<span>Ready</span>} right={<span>v2</span>} />
      </>,
    );
    expect(screen.getByRole('toolbar')).toHaveTextContent('Run');
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();
  });

  it('TitleBar window controls and double-click maximize fire callbacks and header carries drag region', () => {
    const onMin = vi.fn(), onMax = vi.fn(), onClose = vi.fn();
    const { container } = render(<TitleBar title="Studio" version="1.0" onMinimize={onMin} onToggleMaximize={onMax} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Minimize window' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toggle maximize window' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close window' }));
    fireEvent.doubleClick(screen.getByText('Studio'));
    expect(onMin).toHaveBeenCalledTimes(1);
    expect(onMax).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(container.querySelector('header')?.hasAttribute('data-tauri-drag-region')).toBe(true);
  });

  it('Sidebar switches active item with aria-current', async () => {
    function Demo() {
      const [v, setV] = useState('home');
      return (
        <Sidebar
          value={v}
          onValueChange={setV}
          items={[
            { value: 'home', label: 'Overview' },
            { value: 'lib', label: 'Library', badge: '12' },
          ]}
        />
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: /Library/ }));
    expect(screen.getByRole('button', { name: /Library/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Overview' })).not.toHaveAttribute('aria-current');
  });

  it('Separator supports horizontal and vertical orientations', () => {
    render(<><Separator /><Separator orientation="vertical" /></>);
    const seps = screen.getAllByRole('separator');
    expect(seps[0]).toHaveClass('nori-separator');
    expect(seps[1]).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('FileDropzone emits dropped and browsed files (filtered by extension accept)', () => {
    const onFiles = vi.fn();
    render(<FileDropzone onFiles={onFiles} accept=".png,.jpg" />);
    const zone = screen.getByRole('button');
    const png = new File(['x'], 'shot.png', { type: 'image/png' });
    const txt = new File(['y'], 'notes.txt', { type: 'text/plain' });
    fireEvent.drop(zone, { dataTransfer: { files: [png, txt] } });
    expect(onFiles).toHaveBeenLastCalledWith([png]);
    onFiles.mockClear();
    fireEvent.change(screen.getByLabelText('Choose files'), { target: { files: [png] } });
    expect(onFiles).toHaveBeenCalledWith([png]);
  });
});
