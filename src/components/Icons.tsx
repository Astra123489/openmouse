interface IconProps {
  size?: number;
  strokeWidth?: number;
}

const base = (size: number, strokeWidth: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function ArrowLeftIcon({ size = 22, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}
export function CrosshairIcon({ size = 22, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}
export function MousePointerIcon({ size = 22, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <path d="M5 3l14 8-6 1.5L10 19 5 3z" />
    </svg>
  );
}
export function SunIcon({ size = 22, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}
export function WheelIcon({ size = 22, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v9M12 12l7.8 4.5M12 12l-7.8 4.5" />
    </svg>
  );
}
export function SettingsIcon({ size = 18, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
export function MouseIcon({ size = 32, strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <rect x="6" y="2" width="12" height="20" rx="6" />
      <path d="M12 2v8M6 9h12" />
    </svg>
  );
}
export function MinimizeIcon({ size = 14, strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  );
}
export function MaximizeIcon({ size = 13, strokeWidth = 1.6 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="1" />
    </svg>
  );
}
export function CloseIcon({ size = 14, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
export function BrandMarkIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 1.5 22.5 12 12 22.5 1.5 12 12 1.5Z" stroke="var(--uh-accent)" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3.2" fill="var(--uh-accent)" />
      <path d="M12 5.5v3.3M12 15.2v3.3M5.5 12h3.3M15.2 12h3.3" stroke="var(--uh-accent)" strokeWidth="1.4" />
    </svg>
  );
}
export function MonitorIcon({ size = 14, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}
export function ChevronDownIcon({ size = 12, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
export function LockIcon({ size = 14, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
export function CableIcon({ size = 13, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size, strokeWidth)} aria-hidden="true">
      <path d="M8 3v5M16 3v5M8 8a4 4 0 0 0 8 0" />
      <rect x="6" y="13" width="12" height="8" rx="2" />
    </svg>
  );
}

