import {
  useMemo,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
} from "react";
import { MouseLayoutArt } from "./MouseLayoutArt";
import {
  PHOTO_ART_HEIGHT,
  PHOTO_ART_WIDTH,
  artHotspots,
  type ArtHotspot,
  type DeviceArt,
} from "../lib/deviceArt";
import { layoutForControls } from "../lib/mouseAppearance";
import type { DeviceDescriptor, LightingZone } from "../lib/types";

interface DeviceMouseArtProps {
  device: DeviceDescriptor;
  art: DeviceArt | null;
  primary?: LightingZone;
  logo?: LightingZone;
  className?: string;
  interactive?: boolean;
  pending?: boolean;
  selectedId?: string | null;
  labels?: Record<string, string>;
  onSelect?: (controlId: string) => void;
  onDropControl?: (controlId: string) => void;
}

function truncated(label: string): string {
  return label.length > 22 ? `${label.slice(0, 21)}…` : label;
}

function accentColor(zone: LightingZone | undefined): string {
  if (!zone) return "#00b8fc";
  return `rgb(${zone.color[0]}, ${zone.color[1]}, ${zone.color[2]})`;
}

interface CalloutRow {
  controlId: string;
  text: string;
  x: number;
  y: number;
  textX: number;
  anchor: "start" | "end";
  width: number;
  line: string;
}

/** Spreads label rows so they never overlap while staying next to their
 * button. Entries keep their vertical order. */
function placeRows(spots: ArtHotspot[], labels: Record<string, string>, side: "left" | "right"): CalloutRow[] {
  const gap = 30;
  const top = 44;
  const bottom = PHOTO_ART_HEIGHT - 44;
  const entries = spots
    .filter((spot) => spot.side === side && truncated(labels[spot.controlId] ?? "").length > 0)
    .sort((left, right) => left.y - right.y)
    .map((spot) => ({ spot, text: truncated(labels[spot.controlId] ?? ""), y: spot.y }));
  if (entries.length === 0) return [];

  for (let index = 1; index < entries.length; index += 1) {
    entries[index].y = Math.max(entries[index].y, entries[index - 1].y + gap);
  }
  if (entries[entries.length - 1].y > bottom) {
    entries[entries.length - 1].y = bottom;
    for (let index = entries.length - 2; index >= 0; index -= 1) {
      entries[index].y = Math.min(entries[index].y, entries[index + 1].y - gap);
    }
  }
  if (entries[0].y < top) {
    const shift = top - entries[0].y;
    for (const entry of entries) entry.y = Math.min(bottom, entry.y + shift);
  }

  return entries.map(({ spot, text, y }) => {
    const width = Math.min(text.length, 22) * 8.6;
    const textX = side === "left" ? 14 : PHOTO_ART_WIDTH - 14;
    const edge = side === "left" ? textX + width + 4 : textX - width - 4;
    const elbow = side === "left" ? edge + 16 : edge - 16;
    return {
      controlId: spot.controlId,
      text,
      x: spot.x,
      y,
      textX,
      anchor: side === "left" ? "start" : "end",
      width,
      line: `${edge},${y - 4} ${elbow},${y - 4} ${spot.x},${spot.y}`,
    };
  });
}

function PhotoMouseArt({
  art,
  device,
  primary,
  className = "",
  interactive = false,
  pending = false,
  selectedId = null,
  labels = {},
  onSelect,
  onDropControl,
}: Omit<DeviceMouseArtProps, "art" | "logo"> & { art: DeviceArt }) {
  const accent = accentColor(primary);

  const controlIds = useMemo(
    () => device.controls.map((control) => control.id),
    [device.controls],
  );
  const spots = useMemo(() => artHotspots(art, controlIds), [art, controlIds]);
  const spotById = useMemo(() => {
    const map = new Map<string, ArtHotspot>();
    for (const spot of spots) map.set(spot.controlId, spot);
    return map;
  }, [spots]);
  const rows = useMemo(
    () => (interactive ? [...placeRows(spots, labels, "left"), ...placeRows(spots, labels, "right")] : []),
    [interactive, spots, labels],
  );

  const style = {
    "--ml-text": "#d6d8dc",
    "--ml-edge": "#ffffff",
    "--ml-stroke": "#050607",
    "--ml-accent": accent,
  } as CSSProperties;

  const handleDragOver = (event: ReactDragEvent<SVGSVGElement>) => {
    if (interactive) event.preventDefault();
  };

  return (
    <svg
      className={`mouse-layout-art mouse-photo-art ${interactive ? "is-interactive" : ""} ${className}`}
      viewBox={`0 0 ${PHOTO_ART_WIDTH} ${PHOTO_ART_HEIGHT}`}
      role={interactive ? "group" : "img"}
      aria-label={`${art.label} picture`}
      style={style}
      onDragOver={handleDragOver}
    >
      <image
        href={art.image}
        x={art.frame.x}
        y={art.frame.y}
        width={art.frame.width}
        height={art.frame.height}
        preserveAspectRatio="none"
        pointerEvents="none"
      />
      {interactive ? (
        <g className="mouse-layout-targets">
          {rows.map((row) => (
            <g
              key={`callout-${row.controlId}`}
              className="mouse-layout-callout"
              onClick={(event) => {
                event.stopPropagation();
                onSelect?.(row.controlId);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onDropControl?.(row.controlId);
              }}
            >
              <polyline
                points={row.line}
                fill="none"
                className="mouse-layout-callout-line"
                strokeWidth="1.1"
                pointerEvents="none"
              />
              <rect
                x={row.anchor === "start" ? row.textX - 4 : row.textX - row.width - 6}
                y={row.y - 14}
                width={row.width + 10}
                height={20}
                rx="3"
                fill="transparent"
                pointerEvents="all"
              />
              <text
                x={row.textX}
                y={row.y}
                textAnchor={row.anchor}
                className="mouse-layout-callout-text"
                pointerEvents="none"
              >
                {row.text}
              </text>
            </g>
          ))}
          {device.controls.map((control) => {
            const spot = spotById.get(control.id);
            if (!spot) return null;
            const isSelected = selectedId === control.id;
            const linked = Boolean(labels[control.id]);
            return (
              <g
                key={`dot-${control.id}`}
                className="mouse-layout-dot-group"
                transform={`translate(${spot.x} ${spot.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${control.label}, ${labels[control.id] ?? "unassigned"}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect?.(control.id);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSelect?.(control.id);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onDropControl?.(control.id);
                }}
              >
                <circle r="16" fill="transparent" pointerEvents="all" />
                <circle
                  r={isSelected ? 6 : linked ? 4.5 : 3.2}
                  className={`mouse-layout-dot ${isSelected ? "is-active" : pending ? "is-pending" : ""}`}
                  pointerEvents="none"
                />
                {isSelected ? (
                  <circle r="11" className="mouse-layout-ring" fill="none" pointerEvents="none" />
                ) : null}
                <title>{control.label}</title>
              </g>
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}

/** Picture of the connected mouse: the real product render when one is
 * registered for the device, otherwise the vector illustration. */
export function DeviceMouseArt({ device, art, logo, ...rest }: DeviceMouseArtProps) {
  const layout = useMemo(() => layoutForControls(device.controls), [device.controls]);
  if (art) return <PhotoMouseArt art={art} device={device} {...rest} />;
  return (
    <MouseLayoutArt
      layout={layout}
      finish="graphite"
      logo={logo}
      controls={device.controls}
      {...rest}
    />
  );
}
