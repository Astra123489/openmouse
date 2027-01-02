import { annularPath, round, splitWheelLabel, wheelPoint } from "../lib/wheelRender";
import type { Action, WheelSlice, WheelWing } from "../lib/types";

const CORE_RADIUS = 72;
const INNER_RADIUS = 200;
const FAN_INNER_RADIUS = 208;
const FAN_OUTER_RADIUS = 296;
const FAN_SLICE_DEG = 22.5;

function SliceLabel({
  label,
  radius,
  centerDeg,
  size,
  active,
}: {
  label: string;
  radius: number;
  centerDeg: number;
  size: number;
  active: boolean;
}) {
  const at = wheelPoint(radius, centerDeg);
  const lines = splitWheelLabel(label);
  return (
    <text
      x={round(at.x)}
      y={round(at.y)}
      className={`wheel-slice-label${active ? " active" : ""}`}
      textAnchor="middle"
      fontSize={size}
      pointerEvents="none"
    >
      {lines.map((line, index) => (
        <tspan
          key={index}
          x={round(at.x)}
          dy={index === 0 ? (lines.length === 1 ? 0 : -size * 0.55) : size * 1.15}
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}

export interface WheelPreviewProps {
  slices: WheelSlice[];
  selectedIndex: number;
  labelFor: (slice: WheelSlice) => string;
  actionLabelFor: (action: Action) => string;
  onSelect: (index: number) => void;
}

export function WheelPreview({
  slices,
  selectedIndex,
  labelFor,
  actionLabelFor,
  onSelect,
}: WheelPreviewProps) {
  const selected = slices[selectedIndex];
  const kind = selected?.kind;
  const commands: WheelWing[] = kind?.type === "category" ? kind.commands : [];
  const sliceSpan = 360 / Math.max(slices.length, 1);
  const firstStart = -90 - sliceSpan / 2;
  const anchor = firstStart + sliceSpan * selectedIndex + sliceSpan / 2;
  const fanSpan = commands.length * FAN_SLICE_DEG;
  const fanStart = anchor - fanSpan / 2;

  return (
    <svg
      className="wheel-preview"
      viewBox="-305 -305 610 610"
      role="img"
      aria-label="Macro Wheel preview"
    >
      <defs>
        <linearGradient id="wheel-active-grad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#6da34d" />
          <stop offset="100%" stopColor="#7cb35a" />
        </linearGradient>
        <linearGradient id="wheel-fan-grad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#6da34d" />
          <stop offset="100%" stopColor="#7cb35a" />
        </linearGradient>
      </defs>

      {commands.length > 0 &&
        commands.map((wing, index) => {
          const start = fanStart + index * FAN_SLICE_DEG;
          const center = start + FAN_SLICE_DEG / 2;
          const label = wing.label || actionLabelFor(wing.action);
          return (
            <g key={wing.id} className="wheel-fan-wing">
              <path d={annularPath(FAN_INNER_RADIUS, FAN_OUTER_RADIUS, start, start + FAN_SLICE_DEG)} />
              <SliceLabel
                label={label || "Empty"}
                radius={(FAN_INNER_RADIUS + FAN_OUTER_RADIUS) / 2}
                centerDeg={center}
                size={10}
                active={false}
              />
            </g>
          );
        })}

      {slices.map((slice, index) => {
        const start = firstStart + index * sliceSpan;
        const center = start + sliceSpan / 2;
        const active = index === selectedIndex;
        const empty = slice.kind.type === "empty";
        return (
          <g key={slice.id}>
            <path
              d={annularPath(CORE_RADIUS, INNER_RADIUS, start, start + sliceSpan)}
              className={`wheel-inner-slice${active ? " selected" : ""}${empty ? " empty" : ""}`}
              onClick={() => onSelect(index)}
              tabIndex={0}
              role="button"
              aria-label={`Slice ${index + 1}: ${labelFor(slice) || "Empty"}`}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(index);
                }
              }}
            />
            <SliceLabel
              label={
                empty
                  ? "Empty"
                  : labelFor(slice) ||
                    (slice.kind.type === "command" ? actionLabelFor(slice.kind.action) : "Category")
              }
              radius={(CORE_RADIUS + INNER_RADIUS) / 2}
              centerDeg={center}
              size={11}
              active={active}
            />
          </g>
        );
      })}

      {/* Duolingo hub: leaf-green ring with deep-green ledge around an inset disc */}
      <circle r={CORE_RADIUS} fill="#3f6c11" />
      <circle r={CORE_RADIUS - 3} fill="#6da34d" />
      <circle r={CORE_RADIUS - 7} fill="#0d0f0e" stroke="#3f6c11" strokeWidth={2} />
      <text className="wheel-hub-title" y={-2} textAnchor="middle">
        KESTREL
      </text>
      <text className="wheel-hub-caption" y={16} textAnchor="middle">
        MACRO WHEEL
      </text>
    </svg>
  );
}
