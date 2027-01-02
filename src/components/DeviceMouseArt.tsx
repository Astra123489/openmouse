import {
  useMemo,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
} from "react";
import { MouseLayoutArt } from "./MouseLayoutArt";
import { ButtonCardFallback } from "./ButtonCardFallback";
import {
  PHOTO_ART_HEIGHT,
  PHOTO_ART_WIDTH,
  PHOTO_STAGE_HEIGHT,
  PHOTO_STAGE_WIDTH,
  artHotspots,
  overflowSpots,
  stageFrameFor,
  type ArtHotspot,
  type DeviceArt,
  type DeviceArtView,
} from "../lib/deviceArt";
import { layoutForControls } from "../lib/mouseAppearance";
import type { Action, DeviceDescriptor, LightingZone } from "../lib/types";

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
  /** Current layer's actions for the card-style button fallback. */
  actions?: Record<string, Action>;
  /** Index into `art.views`; defaults to the first view. */
  view?: number;
  onSelect?: (controlId: string) => void;
  onDropControl?: (controlId: string) => void;
}

/** Advance of one label glyph at the G HUB callout size (stage units). */
const CALLOUT_CHAR_WIDTH = 10.8;
/** Vertical distance between labels when no G HUB slot table is given. */
const CALLOUT_GAP = 66;
/** Top and bottom bounds of the derived label rows. */
const CALLOUT_TOP = 120;
const CALLOUT_BOTTOM_PAD = 36;
/** G HUB geometry: label baselines sit 5.3 px above their rule. */
const RULE_OFFSET = 5.3;
/** Baseline of the top-centred callout ("Middle Click") and where its leader starts. */
const TOP_LABEL_BASELINE = 110.5;
const TOP_LINE_START = 118.6;
/** Outer ends of the two label columns (G HUB: x 60 and x 715 of 779). */
const COLUMN_LEFT = 77;
const COLUMN_RIGHT = 917.8;
/** Gap between the tick at a column's outer end and the label text. */
const TEXT_INSET = 4;
/** Tick half-height above the rule and its short tail below. */
const TICK_UP = 5;
const TICK_DOWN = 1.5;

function truncated(label: string): string {
  return label.length > 22 ? `${label.slice(0, 21)}…` : label;
}

interface CalloutRow {
  controlId: string;
  text: string;
  /** Dot position on the picture. */
  x: number;
  y: number;
  textX: number;
  textY: number;
  anchor: "start" | "end" | "middle";
  width: number;
  hitX: number;
  hitWidth: number;
  /** Horizontal rule from the label edge to the picture edge (bend), with a tick at the outer end. */
  underline: { x1: number; y: number; x2: number; tickX: number } | null;
  /** Leader line from the bend (or the top label) to the button dot. */
  line: string;
}

/** Spreads derived label rows so they never overlap: start at the buttons' own
 * heights, push down by CALLOUT_GAP, then shift the stack back inside bounds. */
function distributeRows(entries: { y: number }[], top: number, bottom: number): void {
  if (entries.length === 0) return;
  for (let index = 1; index < entries.length; index += 1) {
    entries[index].y = Math.max(entries[index].y, entries[index - 1].y + CALLOUT_GAP);
  }
  const overflow = entries[entries.length - 1].y - bottom;
  if (overflow > 0) {
    for (const entry of entries) entry.y -= overflow;
  }
  if (entries[0].y < top) {
    const shift = top - entries[0].y;
    for (const entry of entries) entry.y = Math.min(bottom, entry.y + shift);
  }
}

/**
 * G HUB callouts, copied from its G502 HERO screen:
 * - left column: labels left-aligned at the outer edge, rule runs right to the
 *   picture edge, then a diagonal leader to the dot;
 * - right column: mirrored — labels right-aligned, rule runs left to the picture
 *   edge, diagonal leader to the dot;
 * - every rule has a small tick at its outer end.
 * When the view carries G HUB row slots they are used verbatim; otherwise the
 * rows are derived from the dots.
 */
function placeRows(
  spots: ArtHotspot[],
  labels: Record<string, string>,
  side: "left" | "right",
  frame: DeviceArtView["frame"],
  stageHeight: number,
  slots?: number[],
): CalloutRow[] {
  const entries = spots
    .filter((spot) => spot.side === side && truncated(labels[spot.controlId] ?? "").length > 0)
    .sort((left, right) => left.y - right.y)
    .map((spot) => ({ spot, text: truncated(labels[spot.controlId] ?? ""), y: spot.y }));
  if (entries.length === 0) return [];

  let rows: number[];
  if (slots && slots.length > 0) {
    rows = [...slots];
    const lastGap = rows.length > 1 ? rows[rows.length - 1] - rows[rows.length - 2] : CALLOUT_GAP;
    while (rows.length < entries.length) {
      rows.push(Math.min(stageHeight - CALLOUT_BOTTOM_PAD, rows[rows.length - 1] + lastGap));
    }
  } else {
    const temp = entries.map((entry) => ({ y: entry.y }));
    distributeRows(temp, CALLOUT_TOP, stageHeight - CALLOUT_BOTTOM_PAD);
    rows = temp.map((entry) => entry.y);
  }

  const bend = side === "left" ? frame.x : frame.x + frame.width;
  const outer = side === "left" ? COLUMN_LEFT : COLUMN_RIGHT;

  return entries.map(({ spot, text }, index) => {
    const rowY = rows[index];
    const ruleX1 = side === "left" ? outer : bend;
    const ruleX2 = side === "left" ? bend : outer;
    return {
      controlId: spot.controlId,
      text,
      x: spot.x,
      y: spot.y,
      textX: side === "left" ? outer + TEXT_INSET : outer - TEXT_INSET,
      textY: rowY - RULE_OFFSET,
      anchor: side === "left" ? "start" : "end",
      width: Math.min(text.length, 22) * CALLOUT_CHAR_WIDTH,
      hitX: ruleX1 - 8,
      hitWidth: ruleX2 - ruleX1 + 16,
      underline: { x1: ruleX1, y: rowY, x2: ruleX2, tickX: outer },
      line: `${bend},${rowY} ${spot.x},${spot.y}`,
    };
  });
}

/** Label centered above the picture with a vertical leader down to the button
 * (G HUB's "Middle Click"). */
function placeTopRows(
  spots: ArtHotspot[],
  labels: Record<string, string>,
  stageWidth: number,
): CalloutRow[] {
  return spots
    .filter((spot) => spot.side === "top" && truncated(labels[spot.controlId] ?? "").length > 0)
    .map((spot) => {
      const text = truncated(labels[spot.controlId] ?? "");
      const width = Math.min(text.length, 22) * CALLOUT_CHAR_WIDTH;
      const half = width / 2 + 14;
      const textX = Math.min(Math.max(spot.x, half), stageWidth - half);
      return {
        controlId: spot.controlId,
        text,
        x: spot.x,
        y: spot.y,
        textX,
        textY: TOP_LABEL_BASELINE,
        anchor: "middle" as const,
        width,
        hitX: textX - width / 2 - 8,
        hitWidth: width + 16,
        underline: null,
        line: `${textX},${TOP_LINE_START} ${spot.x},${spot.y}`,
      };
    });
}

function PhotoMouseArt({
  art,
  device,
  className = "",
  interactive = false,
  pending = false,
  selectedId = null,
  labels = {},
  view = 0,
  onSelect,
  onDropControl,
}: Omit<DeviceMouseArtProps, "art" | "logo"> & { art: DeviceArt }) {
  const viewIndex = Math.min(Math.max(view, 0), art.views.length - 1);
  const activeView = art.views[viewIndex];
  const stageWidth = interactive ? PHOTO_STAGE_WIDTH : PHOTO_ART_WIDTH;
  const stageHeight = interactive ? PHOTO_STAGE_HEIGHT : PHOTO_ART_HEIGHT;
  const frame = useMemo(
    () => (interactive ? stageFrameFor(activeView) : activeView.frame),
    [interactive, activeView],
  );

  const controlIds = useMemo(
    () => device.controls.map((control) => control.id),
    [device.controls],
  );
  const spots = useMemo(() => {
    const marked = artHotspots(activeView, controlIds, frame);
    if (viewIndex !== 0) return marked;
    const known = new Set(art.views.flatMap((entry) => Object.keys(entry.markers)));
    const missing = controlIds.filter((controlId) => !known.has(controlId));
    return missing.length > 0 ? [...marked, ...overflowSpots(activeView, missing, frame)] : marked;
  }, [art.views, activeView, viewIndex, controlIds, frame]);
  const spotById = useMemo(() => {
    const map = new Map<string, ArtHotspot>();
    for (const spot of spots) map.set(spot.controlId, spot);
    return map;
  }, [spots]);
  const rows = useMemo(
    () =>
      interactive
        ? [
            ...placeRows(spots, labels, "left", frame, stageHeight, activeView.calloutRows?.left),
            ...placeRows(spots, labels, "right", frame, stageHeight, activeView.calloutRows?.right),
            ...placeTopRows(spots, labels, stageWidth),
          ]
        : [],
    [interactive, spots, labels, frame, stageWidth, stageHeight, activeView.calloutRows],
  );

  const style = {
    "--ml-text": "#eceef0",
    "--ml-edge": "#ffffff",
    "--ml-stroke": "#050607",
    // Hover/selection follows the active interface skin (cyan on UniHub, leaf green on Nori).
    "--ml-accent": "var(--accent)",
  } as CSSProperties;

  const handleDragOver = (event: ReactDragEvent<SVGSVGElement>) => {
    if (interactive) event.preventDefault();
  };

  return (
    <svg
      className={`mouse-layout-art mouse-photo-art ${interactive ? "is-interactive" : ""} ${className}`}
      viewBox={`0 0 ${stageWidth} ${stageHeight}`}
      role={interactive ? "group" : "img"}
      aria-label={`${art.label} picture, ${activeView.label.toLowerCase()}`}
      style={style}
      onDragOver={handleDragOver}
    >
      <image
        href={activeView.image}
        x={frame.x}
        y={frame.y}
        width={frame.width}
        height={frame.height}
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
              {row.underline ? (
                <>
                  <line
                    x1={row.underline.x1}
                    y1={row.underline.y}
                    x2={row.underline.x2}
                    y2={row.underline.y}
                    className="mouse-layout-callout-rule"
                    strokeWidth="1.1"
                    pointerEvents="none"
                  />
                  <line
                    x1={row.underline.tickX}
                    y1={row.underline.y - TICK_UP}
                    x2={row.underline.tickX}
                    y2={row.underline.y + TICK_DOWN}
                    className="mouse-layout-callout-rule"
                    strokeWidth="1.1"
                    pointerEvents="none"
                  />
                </>
              ) : null}
              <polyline
                points={row.line}
                fill="none"
                className="mouse-layout-callout-line"
                strokeWidth="1.1"
                pointerEvents="none"
              />
              <rect
                x={row.hitX}
                y={row.textY - 15}
                width={row.hitWidth}
                height="28"
                rx="4"
                fill="transparent"
                pointerEvents="all"
              />
              <text
                x={row.textX}
                y={row.textY}
                textAnchor={row.anchor}
                className={`mouse-layout-callout-text${selectedId === row.controlId ? " is-active" : ""}`}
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
                <circle r="18" fill="transparent" pointerEvents="all" />
                <circle
                  r={isSelected ? 8 : linked ? 7.2 : 5.2}
                  className={`mouse-layout-dot ${isSelected ? "is-active" : pending ? "is-pending" : ""}`}
                  pointerEvents="none"
                />
                {isSelected ? (
                  <circle r="14" className="mouse-layout-ring" fill="none" pointerEvents="none" />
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
 * registered for the device; on the interactive Assignments page, a Nori
 * card-style button map built from the auto-detected controls; elsewhere, the
 * read-only vector illustration. */
export function DeviceMouseArt({ device, art, logo, ...rest }: DeviceMouseArtProps) {
  const layout = useMemo(() => layoutForControls(device.controls), [device.controls]);
  if (art) return <PhotoMouseArt art={art} device={device} {...rest} />;
  if (rest.interactive) {
    return (
      <ButtonCardFallback
        controls={device.controls}
        labels={rest.labels}
        actions={rest.actions}
        selectedId={rest.selectedId}
        pending={rest.pending}
        className={rest.className}
        onSelect={rest.onSelect}
        onDropControl={rest.onDropControl}
      />
    );
  }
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
