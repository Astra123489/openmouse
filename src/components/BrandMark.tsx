interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <span className={`brand-mark${compact ? " brand-mark-compact" : ""}`}>
      <img src="/unihub.svg" alt="" />
      {!compact && <span className="brand-wordmark">UNIHUB</span>}
    </span>
  );
}
