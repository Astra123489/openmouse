import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { annularPath, splitWheelLabel, wheelPoint } from "../lib/wheelRender";
import type { WheelOverlayView } from "../lib/types";
import "../styles/wheel-overlay.css";

function OverlayLabel({
  label,
  radius,
  centerDeg,
  size,
  active,
  muted,
}: {
  label: string;
  radius: number;
  centerDeg: number;
  size: number;
  active: boolean;
  muted?: boolean;
}) {
  const at = wheelPoint(radius, centerDeg);
  const lines = splitWheelLabel(label);
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor="middle"
      className={`wheel-overlay-label${active ? " active" : ""}${muted ? " muted" : ""}`}
      fontSize={size}
    >
      {lines.map((line, index) => (
        <tspan
          key={index}
          x={at.x}
          dy={index === 0 ? (lines.length === 1 ? 0 : -size * 0.55) : size * 1.15}
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}

function labelFor(kind: "empty" | "command" | "category", label: string): string {
  if (label.trim()) return label;
  if (kind === "category") return "Category";
  if (kind === "command") return "Command";
  return "Empty";
}

export function WheelOverlay() {
  const [view, setView] = useState<WheelOverlayView | null>(null);

  useEffect(() => {
    document.documentElement.classList.add("wheel-overlay-root");
    document.body.classList.add("wheel-overlay-body");
    let alive = true;
    const unlistenView = listen<WheelOverlayView>("wheel-view", (event) => {
      if (alive) setView(event.payload);
    });
    const unlistenClose = listen("wheel-close", () => {
      if (alive) setView(null);
    });
    return () => {
      alive = false;
      void unlistenView.then((unlisten) => unlisten());
      void unlistenClose.then((unlisten) => unlisten());
      document.documentElement.classList.remove("wheel-overlay-root");
      document.body.classList.remove("wheel-overlay-body");
    };
  }, []);

  if (!view) return null;

  const centerX = view.center.x - view.monitor.x;
  const centerY = view.center.y - view.monitor.y;
  const scale = view.scale || 1;
  const activeWing =
    view.selectedWing !== null ? view.fan[view.selectedWing] : undefined;
  const marker = activeWing
    ? wheelPoint(view.fanOuterRadius + 14 * scale, activeWing.centerDeg)
    : null;

  return (
    <div className="wheel-overlay" aria-hidden="true">
      <svg
        viewBox={`0 0 ${view.monitor.width} ${view.monitor.height}`}
        preserveAspectRatio="none"
      >
        <defs>
          <radialGradient id="overlay-hub" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#323943" />
            <stop offset="100%" stopColor="#151a20" />
          </radialGradient>
          <linearGradient id="overlay-selected" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#0f5c86" />
            <stop offset="100%" stopColor="#1b9bd0" />
          </linearGradient>
        </defs>
        <g transform={`translate(${centerX} ${centerY})`}>
          {view.fan.map((wing) => {
            const active = view.selectedWing === wing.index;
            return (
              <g key={`fan-${wing.index}`}>
                <path
                  d={annularPath(
                    view.fanInnerRadius,
                    view.fanOuterRadius,
                    wing.startDeg,
                    wing.endDeg,
                  )}
                  className={`wheel-overlay-wing${active ? " active" : ""}`}
                  strokeWidth={Math.max(1, scale)}
                />
                <OverlayLabel
                  label={labelFor("command", wing.label)}
                  radius={(view.fanInnerRadius + view.fanOuterRadius) / 2}
                  centerDeg={wing.centerDeg}
                  size={11 * scale}
                  active={active}
                  muted
                />
              </g>
            );
          })}

          {view.slices.map((slice) => {
            const active = view.selectedSlice === slice.index;
            const empty = slice.kind === "empty";
            return (
              <g key={`slice-${slice.index}`}>
                <path
                  d={annularPath(
                    view.coreRadius,
                    view.innerRadius,
                    slice.startDeg,
                    slice.endDeg,
                  )}
                  className={`wheel-overlay-slice${active ? " selected" : ""}${empty ? " empty" : ""}`}
                  strokeWidth={Math.max(1, (active ? 1.8 : 1) * scale)}
                />
                <OverlayLabel
                  label={labelFor(slice.kind, slice.label)}
                  radius={(view.coreRadius + view.innerRadius) / 2}
                  centerDeg={slice.centerDeg}
                  size={12 * scale}
                  active={active}
                />
              </g>
            );
          })}

          {activeWing && marker ? (
            <g
              transform={`translate(${marker.x} ${marker.y}) rotate(${activeWing.centerDeg + 90})`}
            >
              <path
                d={`M ${-9 * scale} ${-6 * scale} L ${9 * scale} ${-6 * scale} L 0 ${6 * scale} Z`}
                fill="#6fe0ff"
                filter="drop-shadow(0 0 6px #38bdf8cc)"
              />
            </g>
          ) : null}

          <circle
            r={view.coreRadius}
            fill="url(#overlay-hub)"
            stroke="#ffffff45"
            strokeWidth={Math.max(1, scale)}
          />
          <circle
            r={view.coreRadius - 7 * scale}
            fill="none"
            stroke="#ffffff1f"
            strokeWidth={Math.max(1, scale)}
          />
          <text
            className="wheel-overlay-hub-title"
            y={-2 * scale}
            textAnchor="middle"
            fontSize={15 * scale}
          >
            KESTREL
          </text>
          <text
            className="wheel-overlay-hub-caption"
            y={15 * scale}
            textAnchor="middle"
            fontSize={7 * scale}
          >
            MACRO WHEEL
          </text>
        </g>
      </svg>
    </div>
  );
}
