import './styles/index.css';

export { Button, type ButtonProps, type ButtonVariant, type ButtonSize } from './components/Button';
export { IconButton, type IconButtonProps } from './components/IconButton';
export { SegmentedControl, type SegmentedControlProps, type SegmentedOption } from './components/SegmentedControl';
export { Input, Field, type InputProps, type FieldProps } from './components/Input';
export { Textarea, type TextareaProps } from './components/Textarea';
export { Select, type SelectProps } from './components/Select';
export { Checkbox, type CheckboxProps } from './components/Checkbox';
export { Switch, type SwitchProps } from './components/Switch';
export { Slider, type SliderProps } from './components/Slider';
export { Badge, Keycap, type BadgeProps, type BadgeTone, type KeycapProps } from './components/Badge';
export { Chip, type ChipProps } from './components/Chip';
export { Card, Panel, type CardProps, type PanelProps } from './components/Card';
export { Tabs, type TabsProps, type TabItem } from './components/Tabs';
export { DropdownMenu, type DropdownMenuProps, type DropdownEntry } from './components/DropdownMenu';
export { Modal, type ModalProps } from './components/Modal';
export { Alert, type AlertProps, type AlertTone } from './components/Alert';
export { Tooltip, type TooltipProps } from './components/Tooltip';
export { Spinner, type SpinnerProps } from './components/Spinner';
export { ProgressBar, type ProgressBarProps } from './components/ProgressBar';
export { Skeleton, type SkeletonProps } from './components/Skeleton';
export {
  Toast,
  ToastProvider,
  useToast,
  type ToastProps,
  type ToastTone,
  type ToastOptions,
  type ToastProviderProps,
} from './components/Toast';
export { ConfirmDialog, type ConfirmDialogProps } from './components/ConfirmDialog';
export { Drawer, type DrawerProps } from './components/Drawer';
export { Popover, type PopoverProps } from './components/Popover';
export { ContextMenu, type ContextMenuProps } from './components/ContextMenu';
export { CommandPalette, type CommandPaletteProps, type CommandItem } from './components/CommandPalette';
export { SelectMenu, type SelectMenuProps, type SelectMenuOption } from './components/SelectMenu';
export { Combobox, type ComboboxProps } from './components/Combobox';
export { NumberInput, type NumberInputProps } from './components/NumberInput';
export { ShortcutRecorder, comboFromKeyEvent, type ShortcutRecorderProps } from './components/ShortcutRecorder';
export { ColorPicker, NORI_SWATCH_PRESETS, type ColorPickerProps } from './components/ColorPicker';
export { Tag, type TagProps } from './components/Tag';
export { StatusDot, type StatusDotProps, type StatusTone } from './components/StatusDot';
export { Avatar, type AvatarProps } from './components/Avatar';
export { Table, type TableProps, type TableColumn } from './components/Table';
export { EmptyState, type EmptyStateProps } from './components/EmptyState';
export { LogConsole, type LogConsoleProps, type LogEntry, type LogLevel } from './components/LogConsole';
export { KeyCombo, type KeyComboProps } from './components/KeyCombo';
export { Stat, type StatProps } from './components/Stat';
export { ScrollArea, type ScrollAreaProps } from './components/ScrollArea';
export { Accordion, type AccordionProps, type AccordionEntry } from './components/Accordion';
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from './components/Breadcrumb';
export { Pagination, type PaginationProps } from './components/Pagination';
export { Stepper, type StepperProps, type StepItem } from './components/Stepper';
export { SplitPane, type SplitPaneProps } from './components/SplitPane';
export { Toolbar, type ToolbarProps } from './components/Toolbar';
export { StatusBar, type StatusBarProps } from './components/StatusBar';
export { TitleBar, type TitleBarProps } from './components/TitleBar';
export { Sidebar, type SidebarProps, type SidebarItem } from './components/Sidebar';
export { Separator, type SeparatorProps } from './components/Separator';
export { FileDropzone, type FileDropzoneProps } from './components/FileDropzone';

// --- Action model shared by ActionPicker, ButtonMapGrid and WheelMenuEditor -----------------------
export {
  ACTION_CATEGORIES,
  ACTION_CATEGORY_LABELS,
  ACTION_PRESETS,
  describeAction,
  humanizeActionValue,
  summarizeAction,
  type Action,
  type ActionCategory,
  type ActionSummary,
  type ActionPickerChoice,
  type ActionPickerOptions,
} from './components/actions';

// --- Batch 3: device configuration & diagnostics (HY 4.1 Flash gap list, P0) ---------------------
export { DeviceTile, type DeviceTileProps, type DetectedDevice, type DeviceConnection } from './components/DeviceTile';
export { DetectorStatus, type DetectorStatusProps, type DetectorState } from './components/DetectorStatus';
export { ButtonMapGrid, type ButtonMapGridProps, type ButtonMapEntry } from './components/ButtonMapGrid';
export { ActionPicker, type ActionPickerProps } from './components/ActionPicker';
export { DpiStageEditor, DPI_STAGE_COLORS, type DpiStage, type DpiStageCapabilities, type DpiStageEditorProps } from './components/DpiStageEditor';
export { MacroStepList, MACRO_STEP_KIND_LABELS, type MacroStep, type MacroStepKind, type MacroStepListProps } from './components/MacroStepList';
export { HookHealthIndicator, NORI_UNAVAILABLE, formatUptime, formatRss, type HookHealth, type HookHealthIndicatorProps } from './components/HookHealthIndicator';
export { OverlaySurface, type OverlaySurfaceProps } from './components/OverlaySurface';
export { ErrorBoundary, type ErrorBoundaryProps } from './components/ErrorBoundary';

// --- Batch 3: feature parity (P1) ----------------------------------------------------------------
export { WheelMenuEditor, WHEEL_SEGMENT_COLORS, type WheelSegment, type WheelMenuEditorProps } from './components/WheelMenuEditor';
export {
  LightingEffectEditor,
  LIGHTING_EFFECT_LABELS,
  LIGHTING_DIRECTION_LABELS,
  type LightingEffect,
  type LightingDirection,
  type LightingZone,
  type LightingCapabilities,
  type LightingConfig,
  type LightingEffectEditorProps,
} from './components/LightingEffectEditor';
export { ProfileSwitcher, type ProfileSummary, type ProfileBindingSummary, type ProfileSwitcherProps } from './components/ProfileSwitcher';
export { AppProfileBinding, type BindableApp, type BindingProfileOption, type AppProfileBindingProps } from './components/AppProfileBinding';
export { BatteryGauge, type BatteryGaugeProps } from './components/BatteryGauge';
export { CapabilityBadge, CAPABILITY_LABELS, type CapabilityBadgeProps, type CapabilityState } from './components/CapabilityBadge';
export { ReorderableList, type ReorderableListProps, type ReorderItemState } from './components/ReorderableList';
export { MouseButtonRecorder, type MouseButtonRecorderProps } from './components/MouseButtonRecorder';
export { SettingsRow, type SettingsRowProps } from './components/SettingsRow';
export { CodeEditor, type CodeEditorProps } from './components/CodeEditor';
export { PollingRateSelector, POLLING_RATES, type PollingRateSelectorProps } from './components/PollingRateSelector';

// --- Batch 3: robustness & scale (P2) ------------------------------------------------------------
export { VirtualTable, type VirtualTableProps } from './components/VirtualTable';
export { KeyValueGrid, type KeyValueGridProps, type KeyValueEntry } from './components/KeyValueGrid';
export { MomentaryToggle, type MomentaryToggleProps } from './components/MomentaryToggle';
export { LiveMeter, type LiveMeterProps, type LiveMeterThresholds } from './components/LiveMeter';
export {
  TrayMenuDescriptor,
  buildTrayMenuDescriptor,
  trayMenuToWin32,
  type TrayMenuDescriptorProps,
  type TrayMenuItem,
  type TrayMenuItemType,
  type TrayMenuState,
  type Win32TrayMenuItem,
} from './components/TrayMenuDescriptor';
