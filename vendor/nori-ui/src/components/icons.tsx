import type { SVGProps } from 'react';

type IconProps = { size?: number } & SVGProps<SVGSVGElement>;

function Base({ size = 14, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const CheckIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 8.3l3.2 3.2L13 4.5" />
  </Base>
);

export const ChevronDownIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 6l4 4 4-4" />
  </Base>
);

export const ChevronUpIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 10l4-4 4 4" />
  </Base>
);

export const ChevronLeftIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 4L6 8l4 4" />
  </Base>
);

export const ChevronRightIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 4l4 4-4 4" />
  </Base>
);

export const CloseIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Base>
);

export const PlusIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 3v10M3 8h10" />
  </Base>
);

export const MinusIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 8h9" />
  </Base>
);

export const SearchIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.4 10.4L14 14" />
  </Base>
);

export const CopyIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.6" />
    <path d="M10.5 5.5V3.8A1.3 1.3 0 009.2 2.5H3.8a1.3 1.3 0 00-1.3 1.3v5.4a1.3 1.3 0 001.3 1.3h1.7" />
  </Base>
);

export const TrashIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2.5 4.5h11M6 4.5V3h4v1.5M4.2 4.5l.6 8.5h6.4l.6-8.5" />
  </Base>
);

export const UploadIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 11V3M5 6l3-3 3 3M3 11.5v1A1.5 1.5 0 004.5 14h7a1.5 1.5 0 001.5-1.5v-1" />
  </Base>
);

export const InfoIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 7.2v4M8 4.8v.2" />
  </Base>
);

export const CheckCircleIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M5.4 8.2l1.8 1.8 3.5-3.6" />
  </Base>
);

export const WarningIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 2.4l5.8 10H2.2L8 2.4z" />
    <path d="M8 6.5v2.6M8 11v.2" />
  </Base>
);

export const AlertCircleIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 4.8v3.7M8 11.2v.2" />
  </Base>
);

export const GripIcon = (p: IconProps) => (
  <Base size={p?.size ?? 12} {...p} stroke="none" fill="currentColor">
    <circle cx="5" cy="3.5" r="1.1" />
    <circle cx="11" cy="3.5" r="1.1" />
    <circle cx="5" cy="8" r="1.1" />
    <circle cx="11" cy="8" r="1.1" />
    <circle cx="5" cy="12.5" r="1.1" />
    <circle cx="11" cy="12.5" r="1.1" />
  </Base>
);

export const SquareIcon = (p: IconProps) => (
  <Base {...p} strokeWidth="1.5">
    <rect x="3.5" y="3.5" width="9" height="9" rx="1.2" />
  </Base>
);

export const MinimizeIcon = (p: IconProps) => (
  <Base {...p} strokeWidth="1.5">
    <path d="M3.5 8h9" />
  </Base>
);

export const PlayIcon = (p: IconProps) => (
  <Base {...p} fill="currentColor" stroke="none">
    <path d="M5 3.4l7 4.6-7 4.6V3.4z" />
  </Base>
);

export const StopIcon = (p: IconProps) => (
  <Base {...p} fill="currentColor" stroke="none">
    <rect x="4" y="4" width="8" height="8" rx="1.4" />
  </Base>
);

export const RecordIcon = (p: IconProps) => (
  <Base {...p} fill="currentColor" stroke="none">
    <circle cx="8" cy="8" r="4.4" />
  </Base>
);

export const LockIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.2" y="7" width="9.6" height="6.5" rx="1.6" />
    <path d="M5.4 7V5.2a2.6 2.6 0 015.2 0V7" />
  </Base>
);

export const UnlockIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.2" y="7" width="9.6" height="6.5" rx="1.6" />
    <path d="M5.4 7V5.2a2.6 2.6 0 015-.9" />
  </Base>
);

export const MoreIcon = (p: IconProps) => (
  <Base {...p} fill="currentColor" stroke="none">
    <circle cx="3.5" cy="8" r="1.2" />
    <circle cx="8" cy="8" r="1.2" />
    <circle cx="12.5" cy="8" r="1.2" />
  </Base>
);

export const RefreshIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M13 8a5 5 0 11-1.5-3.6" />
    <path d="M13 2.8v2.6h-2.6" />
  </Base>
);
