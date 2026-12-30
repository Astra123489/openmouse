import type { CSSProperties } from "react";

interface DeviceGlyphProps {
  className?: string;
  accent?: string;
  label?: string;
}

/**
 * Neutral auto-detection marker. HY 4.1 Flash does not draw mouse artwork:
 * the detected device is represented by a sensor-style ring.
 */
export function DeviceGlyph({ className = "", accent = "#00b8fc", label }: DeviceGlyphProps) {
  const style = { "--glyph-accent": accent } as CSSProperties;
  return (
    <div className={`device-glyph ${className}`} style={style}>
      <svg viewBox="0 0 240 240" role="img" aria-label={label ?? "Auto-detected device"}>
        <circle cx="120" cy="120" r="106" className="device-glyph-ring" />
        <circle cx="120" cy="120" r="78" className="device-glyph-ring device-glyph-ring-inner" />
        <circle cx="120" cy="120" r="50" className="device-glyph-core" />
        <circle cx="120" cy="120" r="7" className="device-glyph-dot" />
        <g className="device-glyph-ticks">
          <line x1="120" y1="4" x2="120" y2="22" />
          <line x1="120" y1="218" x2="120" y2="236" />
          <line x1="4" y1="120" x2="22" y2="120" />
          <line x1="218" y1="120" x2="236" y2="120" />
        </g>
      </svg>
    </div>
  );
}
