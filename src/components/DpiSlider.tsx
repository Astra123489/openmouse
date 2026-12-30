import type { CSSProperties } from "react";

interface DpiSliderProps {
  levels: number[];
  active: number;
  shift: number;
  min: number;
  max: number;
  step: number;
  onSelectLevel: (index: number) => void;
  onAddLevel: (dpi: number) => void;
}

const stops = [
  { dpi: 100, position: 0 },
  { dpi: 1000, position: 20 },
  { dpi: 2000, position: 33 },
  { dpi: 3000, position: 42 },
  { dpi: 4000, position: 50 },
  { dpi: 14800, position: 80 },
  { dpi: 25600, position: 100 },
];

function percentFromDpi(dpi: number): number {
  const clamped = Math.min(25600, Math.max(100, dpi));
  for (let index = 0; index < stops.length - 1; index += 1) {
    const current = stops[index];
    const next = stops[index + 1];
    if (clamped <= next.dpi) {
      const ratio = (clamped - current.dpi) / (next.dpi - current.dpi);
      return current.position + ratio * (next.position - current.position);
    }
  }
  return 100;
}

function dpiFromPercent(position: number): number {
  const clamped = Math.min(100, Math.max(0, position));
  for (let index = 0; index < stops.length - 1; index += 1) {
    const current = stops[index];
    const next = stops[index + 1];
    if (clamped <= next.position) {
      const ratio = (clamped - current.position) / (next.position - current.position);
      return Math.round((current.dpi + ratio * (next.dpi - current.dpi)) / 50) * 50;
    }
  }
  return 25600;
}

const ticks = (() => {
  const values = new Set<number>();
  for (let value = 100; value <= 1000; value += 100) values.add(value);
  for (let value = 1100; value <= 4000; value += 200) values.add(value);
  for (let value = 4500; value <= 14800; value += 500) values.add(value);
  for (let value = 15000; value <= 25600; value += 1000) values.add(value);
  return [...values];
})();

export function DpiSlider({
  levels,
  active,
  shift,
  min,
  max,
  step,
  onSelectLevel,
  onAddLevel,
}: DpiSliderProps) {
  const handleTrackClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".dpi-marker")) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - bounds.left) / bounds.width) * 100;
    const dpi = Math.min(max, Math.max(min, Math.round(dpiFromPercent(position) / step) * step));
    onAddLevel(dpi);
  };

  return (
    <div className="dpi-slider">
      <div className="dpi-legend">
        <span className="dpi-legend-diamond" />
        DPI SHIFT SPEED
      </div>
      <div className="dpi-instructions">
        <span>Click on the DPI speed number to change it manually.</span>
        <span>Click anywhere on the slider to create a new DPI speed.</span>
      </div>

      <div className="dpi-slider-area" onClick={handleTrackClick} role="presentation">
        <div className="dpi-labels">
          {levels.map((level, index) => (
            <button
              key={`${level}-${index}`}
              className={`dpi-level-label${index === active ? " active" : ""}`}
              style={{ left: `${percentFromDpi(level)}%` }}
              onClick={(event) => {
                event.stopPropagation();
                onSelectLevel(index);
              }}
              title={`DPI level ${index + 1}`}
            >
              {level}
            </button>
          ))}
        </div>

        <div className="dpi-track">
          {ticks.map((value) => (
            <span
              key={value}
              className="dpi-tick"
              style={{ left: `${percentFromDpi(value)}%` }}
            />
          ))}
          <span className="dpi-track-line" />

          {levels.map((level, index) => {
            const style = { left: `${percentFromDpi(level)}%` } as CSSProperties;
            const isActive = index === active;
            return (
              <button
                key={`${level}-${index}-marker`}
                className={`dpi-marker${isActive ? " active" : ""}`}
                style={style}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectLevel(index);
                }}
                aria-label={`DPI level ${index + 1}: ${level}`}
                title={`${level} DPI`}
              />
            );
          })}

          {levels[shift] !== undefined ? (
            <span
              className="dpi-shift-marker"
              style={{ left: `${percentFromDpi(levels[shift])}%` }}
              title={`DPI shift: ${levels[shift]} DPI`}
            />
          ) : null}
        </div>

        <div className="dpi-axis">
          {stops.map((stop) => (
            <span
              key={stop.dpi}
              className="dpi-axis-label"
              style={{ left: `${stop.position}%` }}
            >
              {stop.dpi}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
