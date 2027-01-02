interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <span className={`brand-mark${compact ? " brand-mark-compact" : ""}`}>
      <img src="/kestrel-logo.png" alt="" />
      {!compact && <span className="brand-wordmark">KESTREL</span>}
    </span>
  );
}
