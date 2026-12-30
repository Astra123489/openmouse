import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type {
  ControlDescriptor,
  LightingZone,
  MouseFinish,
  MouseLayout,
  MousePiece,
  MousePieceKind,
} from "../lib/types";
import {
  FIXED_PIECES,
  MOUSE_ART_HEIGHT,
  MOUSE_ART_WIDTH,
  MOUSE_PALETTES,
  PIECE_DEFS,
  isFixedKind,
  type MousePalette,
  type MousePieceDef,
} from "../lib/mouseAppearance";

interface MouseLayoutArtProps {
  layout: MouseLayout;
  finish?: MouseFinish;
  primary?: LightingZone;
  logo?: LightingZone;
  className?: string;
  interactive?: boolean;
  editable?: boolean;
  pending?: boolean;
  selectedId?: string | null;
  selectedPieceId?: string | null;
  labels?: Record<string, string>;
  controls?: ControlDescriptor[];
  onSelect?: (controlId: string) => void;
  onDropControl?: (controlId: string) => void;
  onSelectPiece?: (pieceId: string | null) => void;
  onMovePiece?: (pieceId: string, x: number, y: number) => void;
  onAddPiece?: (kind: MousePieceKind, x: number, y: number) => void;
}

const BODY_PATH =
  "M280 44 C 334 44 376 60 404 96 C 428 128 440 176 440 234 C 440 308 432 384 414 454 C 400 510 376 548 342 574 C 322 588 302 594 280 594 C 258 594 238 588 218 574 C 184 548 160 510 146 454 C 128 384 120 308 120 234 C 120 176 132 128 156 96 C 184 60 226 44 280 44 Z";

function zoneColor(zone: LightingZone | undefined): {
  color: string;
  strength: number;
  lit: boolean;
  effect: string;
  rateMs: number;
} {
  if (!zone) {
    return {
      color: "#00b8fc",
      strength: 0.35,
      lit: false,
      effect: "fixed",
      rateMs: 8000,
    };
  }
  return {
    color: `rgb(${zone.color[0]}, ${zone.color[1]}, ${zone.color[2]})`,
    strength: Math.max(0.15, Math.min(1, zone.brightness / 100)),
    lit: zone.effect !== "off" && zone.brightness > 0,
    effect: zone.effect,
    rateMs: zone.rate_ms,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function truncated(label: string): string {
  return label.length > 22 ? `${label.slice(0, 21)}…` : label;
}

function layoutDefs(uid: string, palette: MousePalette) {
  return (
    <defs>
      <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={palette.bodyA} />
        <stop offset="0.38" stopColor={palette.bodyB} />
        <stop offset="0.72" stopColor={palette.bodyC} />
        <stop offset="1" stopColor={palette.bodyC} />
      </linearGradient>
      <linearGradient id={`${uid}-left`} x1="0" y1="0" x2="0.9" y2="1">
        <stop offset="0" stopColor={palette.leftA} />
        <stop offset="0.5" stopColor={palette.leftB} />
        <stop offset="1" stopColor={palette.leftB} />
      </linearGradient>
      <linearGradient id={`${uid}-right`} x1="1" y1="0" x2="0.1" y2="1">
        <stop offset="0" stopColor={palette.rightA} />
        <stop offset="0.55" stopColor={palette.rightB} />
        <stop offset="1" stopColor={palette.rightB} />
      </linearGradient>
      <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={palette.edgeA} />
        <stop offset="1" stopColor={palette.edgeA} stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${uid}-sheen`} cx="0.42" cy="0.18" r="0.62">
        <stop offset="0" stopColor={palette.sheenA} />
        <stop offset="0.5" stopColor={palette.sheenB} />
        <stop offset="1" stopColor={palette.sheenB} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${uid}-thumb`} cx="0.2" cy="0.4" r="0.9">
        <stop offset="0" stopColor={palette.rubberA} />
        <stop offset="1" stopColor={palette.rubberB} />
      </radialGradient>
      <linearGradient id={`${uid}-key`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={palette.keyA} />
        <stop offset="1" stopColor={palette.keyB} />
      </linearGradient>
      <linearGradient id={`${uid}-wheel-metal`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={palette.wheelMetalB} />
        <stop offset="0.24" stopColor={palette.wheelMetalA} />
        <stop offset="0.5" stopColor={palette.wheelMetalB} />
        <stop offset="0.78" stopColor={palette.wheelMetalA} />
        <stop offset="1" stopColor={palette.wheelMetalB} />
      </linearGradient>
      <linearGradient id={`${uid}-wheel-rubber`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={palette.wheelRubber} />
        <stop offset="0.48" stopColor={palette.wheelRubber} />
        <stop offset="0.52" stopColor={palette.wheelRidge} />
        <stop offset="0.7" stopColor={palette.wheelRubber} />
        <stop offset="1" stopColor={palette.wheelRubber} />
      </linearGradient>
      <filter id={`${uid}-blur`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="16" />
      </filter>
      <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
      <filter id={`${uid}-glow`} x="-120%" y="-120%" width="340%" height="340%">
        <feGaussianBlur stdDeviation="7" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <clipPath id={`${uid}-clip`}>
        <path d={BODY_PATH} />
      </clipPath>
    </defs>
  );
}

function PieceDefs({ uid, palette }: { uid: string; palette: MousePalette }) {
  return (
    <defs>
      <linearGradient id={`${uid}-key`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={palette.keyA} />
        <stop offset="1" stopColor={palette.keyB} />
      </linearGradient>
      <linearGradient id={`${uid}-wheel-metal`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={palette.wheelMetalB} />
        <stop offset="0.24" stopColor={palette.wheelMetalA} />
        <stop offset="0.5" stopColor={palette.wheelMetalB} />
        <stop offset="0.78" stopColor={palette.wheelMetalA} />
        <stop offset="1" stopColor={palette.wheelMetalB} />
      </linearGradient>
      <linearGradient id={`${uid}-wheel-rubber`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={palette.wheelRubber} />
        <stop offset="0.48" stopColor={palette.wheelRubber} />
        <stop offset="0.52" stopColor={palette.wheelRidge} />
        <stop offset="0.7" stopColor={palette.wheelRubber} />
        <stop offset="1" stopColor={palette.wheelRubber} />
      </linearGradient>
    </defs>
  );
}

function PieceSurface({
  def,
  uid,
  palette,
  lit,
}: {
  def: MousePieceDef;
  uid: string;
  palette: MousePalette;
  lit: ReturnType<typeof zoneColor>;
}) {
  const w = def.width;
  const h = def.height;
  const keyFill = `url(#${uid}-key)`;
  const stroke = palette.keyStroke;
  const highlight = palette.edgeA;

  switch (def.shape) {
    case "cap":
      return (
        <g>
          <path
            d={`M${-w / 2 + 16} ${-h / 2} Q 0 ${-h / 2 - 12} ${w / 2 - 16} ${-h / 2} Q ${
              w / 2
            } ${-h / 2 + 18} ${w / 2} ${-h / 2 + 38} L ${w / 2} ${h / 2 - 24} Q ${w / 2} ${
              h / 2
            } 0 ${h / 2} Q ${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 24} L ${-w / 2} ${
              -h / 2 + 38
            } Q ${-w / 2} ${-h / 2 + 18} ${-w / 2 + 16} ${-h / 2} Z`}
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d={`M${-w / 2 + 16} ${-h / 2 + 9} Q 0 ${-h / 2 + 1} ${w / 2 - 16} ${-h / 2 + 9}`}
            fill="none"
            stroke={highlight}
            strokeOpacity="0.16"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d={`M${-w / 2 + 8} ${-h / 2 + 26} Q ${-w / 2 + 4} ${h / 2 - 30} 0 ${h / 2 - 6}`}
            fill="none"
            stroke={palette.grainDark}
            strokeWidth="2"
            opacity="0.5"
          />
        </g>
      );
    case "wheel":
      return (
        <g>
          <rect
            x={-w / 2 - 6}
            y={-h / 2 - 5}
            width={w + 12}
            height={h + 10}
            rx={w / 2 + 6}
            fill={palette.wheelBay}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={w / 2}
            fill={`url(#${uid}-wheel-metal)`}
            stroke={stroke}
            strokeWidth="1.4"
          />
          <rect
            x={-w / 2 + 5}
            y={-h / 2 + 5}
            width={w - 10}
            height={h - 10}
            rx={(w - 10) / 2}
            fill={`url(#${uid}-wheel-rubber)`}
            opacity="0.96"
          />
          {Array.from({ length: Math.max(5, Math.round(h / 11)) }, (_, index) => {
            const y = -h / 2 + 10 + index * ((h - 20) / Math.max(4, Math.round(h / 11) - 1));
            return (
              <line
                key={index}
                x1={-w / 2 + 8}
                x2={w / 2 - 8}
                y1={y}
                y2={y}
                stroke={palette.wheelRidge}
                strokeOpacity="0.5"
                strokeWidth="1"
              />
            );
          })}
          <line
            x1={-w / 2 + 4}
            x2={-w / 2 + 4}
            y1={-h / 2 + 8}
            y2={h / 2 - 8}
            stroke={palette.wheelMetalA}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          {lit.lit ? (
            <g
              className={`mouse-layout-light light-${lit.effect}`}
              style={{
                color: lit.color,
                animationDuration: `${lit.rateMs}ms`,
                opacity: lit.strength,
              }}
            >
              <rect
                x={-w / 2 - 6}
                y={-h / 2 - 5}
                width={w + 12}
                height={h + 10}
                rx={w / 2 + 6}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                opacity="0.7"
              />
            </g>
          ) : null}
        </g>
      );
    case "circle":
      return (
        <g>
          <circle r={w / 2} fill={keyFill} stroke={stroke} strokeWidth="1.5" />
          <circle r={w / 2 - 5} fill="none" stroke={highlight} strokeOpacity="0.14" strokeWidth="1" />
          <circle r="3.2" fill={palette.hole} opacity="0.55" />
        </g>
      );
    case "tilt":
      return (
        <g>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={w / 2}
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <rect x={-w / 2 + 2} y={-h / 2 + 4} width={2} height={h - 8} rx="1" fill={highlight} opacity="0.2" />
          <line x1={-w / 2 + 3} x2={w / 2 - 3} y1={h / 2 - 6} y2={h / 2 - 6} stroke={palette.grainDark} strokeWidth="1" />
        </g>
      );
    case "dpi":
      return (
        <g>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={h / 2}
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <line x1={-w / 2 + 5} x2={w / 2 - 5} y1={0} y2={0} stroke={highlight} strokeOpacity="0.22" strokeWidth="1" />
        </g>
      );
    case "side":
    case "small":
      return (
        <g>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={h / 2}
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.3"
          />
          {[-1, 0, 1].map((offset) => (
            <line
              key={offset}
              x1={-w / 2 + 5}
              x2={w / 2 - 5}
              y1={offset * 3.5}
              y2={offset * 3.5}
              stroke={palette.rubberLine}
              strokeOpacity="0.35"
              strokeWidth="1"
            />
          ))}
        </g>
      );
    case "paddle":
      return (
        <g>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={w / 2.2}
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.4"
          />
          {[-0.26, -0.09, 0.08, 0.25].map((fraction) => (
            <line
              key={fraction}
              x1={-w / 2 + 6}
              x2={w / 2 - 6}
              y1={h * fraction}
              y2={h * fraction}
              stroke={palette.rubberLine}
              strokeOpacity="0.32"
              strokeWidth="1"
            />
          ))}
        </g>
      );
    case "thumbwheel":
      return (
        <g>
          <rect
            x={-w / 2 - 4}
            y={-h / 2 - 4}
            width={w + 8}
            height={h + 8}
            rx={h / 2 + 4}
            fill={palette.wheelBay}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={h / 2}
            fill={`url(#${uid}-wheel-metal)`}
            stroke={stroke}
            strokeWidth="1.2"
          />
          {Array.from({ length: 7 }, (_, index) => {
            const x = -w / 2 + 6 + index * ((w - 12) / 6);
            return (
              <line
                key={index}
                x1={x}
                x2={x}
                y1={-h / 2 + 5}
                y2={h / 2 - 5}
                stroke={palette.wheelRidge}
                strokeOpacity="0.45"
                strokeWidth="1"
              />
            );
          })}
        </g>
      );
    case "wide":
      return (
        <g>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={h / 2}
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.4"
          />
          <path
            d={`M${-w / 2 + 10} 0 H${w / 2 - 10}`}
            stroke={highlight}
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />
          <path
            d={`M${-w / 2 + 12} ${-h / 2 + 6} Q 0 ${-h / 2} ${w / 2 - 12} ${-h / 2 + 6}`}
            fill="none"
            stroke={highlight}
            strokeOpacity="0.12"
            strokeWidth="1"
          />
        </g>
      );
    case "num":
      return (
        <g>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx="5"
            fill={keyFill}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <path
            d={`M${-w / 2 + 4} ${-h / 2 + 4} H${w / 2 - 4}`}
            stroke={highlight}
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <text
            x="0"
            y="0.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={palette.text}
            fontFamily="var(--font)"
            fontSize={w >= 28 ? 9.5 : 10}
            fontWeight="750"
          >
            {def.text}
          </text>
        </g>
      );
  }
}

function baseArt(
  uid: string,
  palette: MousePalette,
  primary: ReturnType<typeof zoneColor>,
  logo: ReturnType<typeof zoneColor>,
) {
  const holes = Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: 5 }, (_, col) => ({
      cx: 206 + col * 34 + (row % 2) * 17,
      cy: 428 + row * 30,
      key: `${row}-${col}`,
    })),
  ).flat();

  return (
    <g pointerEvents="none">
      <ellipse cx="282" cy="610" rx="150" ry="14" fill="#000" opacity="0.55" filter={`url(#${uid}-blur)`} />
      <ellipse cx="282" cy="602" rx="108" ry="9" fill="#000" opacity="0.4" filter={`url(#${uid}-soft)`} />

      <path d="M282 44 C 288 24 296 12 306 2" stroke={palette.cord} strokeWidth="12" strokeLinecap="round" fill="none" />
      <path d="M282 42 C 287 30 294 18 302 6" stroke={palette.rubberLine} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.3" />

      <path d={BODY_PATH} fill={`url(#${uid}-body)`} stroke={palette.stroke} strokeWidth="2" />

      <g clipPath={`url(#${uid}-clip)`}>
        <path
          d="M280 44 C 240 44 202 64 182 102 C 166 138 158 192 156 252 C 154 328 164 416 182 482 C 192 514 200 538 208 552 L280 560 Z"
          fill={`url(#${uid}-left)`}
        />
        <path
          d="M280 44 C 320 44 358 64 378 102 C 394 138 402 192 404 252 C 406 328 396 416 378 482 C 368 514 360 538 352 552 L280 560 Z"
          fill={`url(#${uid}-right)`}
        />
        <path d="M280 46 L 280 558" stroke={palette.seam} strokeWidth="2.4" opacity="0.8" />
        <path d="M280 50 L 280 552" stroke={palette.edgeA} strokeWidth="0.7" opacity="0.1" />
        <path d="M280 44 C 252 44 224 60 208 86 C 192 114 182 156 178 208 L280 222 Z" fill={`url(#${uid}-sheen)`} />
        <path d="M280 44 C 308 44 336 60 352 86 C 368 114 378 156 382 208 L280 222 Z" fill={`url(#${uid}-sheen)`} />
        <path d="M168 300 C 178 350 184 410 182 470" fill="none" stroke={palette.grainDark} strokeOpacity="0.2" strokeWidth="8" strokeLinecap="round" />
        <path d="M392 300 C 382 350 376 410 378 470" fill="none" stroke={palette.grainDark} strokeOpacity="0.18" strokeWidth="8" strokeLinecap="round" />
        {holes.map((hole) => (
          <circle
            key={hole.key}
            cx={hole.cx}
            cy={hole.cy}
            r="4"
            fill={palette.wheelBay}
            stroke={palette.edgeA}
            strokeWidth="0.6"
            opacity="0.55"
          />
        ))}
      </g>

      <path d="M204 56 C 232 46 256 44 280 44 L 280 72 C 258 72 236 78 218 90 Z" fill={palette.edgeA} opacity="0.055" />
      <path d="M150 180 C 156 132 166 96 188 68" fill="none" stroke={palette.edgeA} strokeOpacity="0.18" strokeWidth="1.3" />
      <path d="M410 180 C 404 132 394 96 372 68" fill="none" stroke={palette.edgeA} strokeOpacity="0.14" strokeWidth="1.3" />
      <path d="M280 56 C 242 58 208 82 188 118" fill="none" stroke={palette.edgeA} strokeOpacity="0.05" strokeWidth="10" strokeLinecap="round" />

      <g
        className={`mouse-layout-light light-${primary.effect}`}
        opacity={primary.strength}
        style={{ color: primary.color, animationDuration: `${primary.rateMs}ms` }}
      >
        <path
          d="M247 246 L 313 246"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.45"
          filter={primary.lit ? `url(#${uid}-glow)` : undefined}
        />
      </g>

      <g
        className={`mouse-layout-light light-${logo.effect}`}
        transform="translate(280 470)"
        opacity={logo.strength}
        style={{ color: logo.color, animationDuration: `${logo.rateMs}ms` }}
      >
        <path
          d="M0 -11 L9.5 -5.5 L9.5 5.5 L0 11 L-9.5 5.5 L-9.5 -5.5 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          filter={logo.lit ? `url(#${uid}-glow)` : undefined}
        />
        <circle r="2.3" fill="currentColor" filter={logo.lit ? `url(#${uid}-glow)` : undefined} />
      </g>
    </g>
  );
}

interface DragState {
  id: string;
  dx: number;
  dy: number;
}

export function MouseLayoutArt({
  layout,
  finish = "graphite",
  primary,
  logo,
  className = "",
  interactive = false,
  editable = false,
  pending = false,
  selectedId = null,
  selectedPieceId = null,
  labels = {},
  controls = [],
  onSelect,
  onDropControl,
  onSelectPiece,
  onMovePiece,
  onAddPiece,
}: MouseLayoutArtProps) {
  const rawId = useId();
  const uid = `ml${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const palette = MOUSE_PALETTES[finish];
  const primaryLight = zoneColor(primary);
  const logoLight = zoneColor(logo ?? primary);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const controlIds = useMemo(() => new Set(controls.map((control) => control.id)), [controls]);

  const rendered = useMemo(() => {
    const all = [
      ...FIXED_PIECES.map((piece) => ({ piece, fixed: true })),
      ...layout.pieces
        .filter((piece) => !isFixedKind(piece.kind))
        .map((piece) => ({ piece, fixed: false })),
    ];
    all.sort(
      (left, right) =>
        left.piece.z - right.piece.z ||
        left.piece.y - right.piece.y ||
        left.piece.id.localeCompare(right.piece.id),
    );
    return all;
  }, [layout.pieces]);

  const callouts = useMemo(() => {
    if (!interactive) return [];
    return rendered
      .map(({ piece }) => ({
        piece,
        text: piece.control_id ? truncated(labels[piece.control_id] ?? "") : "",
      }))
      .filter((entry) => entry.text.length > 0);
  }, [interactive, labels, rendered]);

  const calloutLayout = useMemo(() => {
    const left = callouts.filter((entry) => entry.piece.x < 280).sort((a, b) => a.piece.y - b.piece.y);
    const right = callouts.filter((entry) => entry.piece.x >= 280).sort((a, b) => a.piece.y - b.piece.y);
    const rows: Array<{
      key: string;
      controlId: string;
      text: string;
      textX: number;
      y: number;
      anchor: "start" | "end";
      line: string;
      width: number;
    }> = [];
    const place = (
      entries: typeof callouts,
      anchor: "start" | "end",
    ) => {
      entries.forEach((entry, index) => {
        if (!entry.piece.control_id) return;
        const y =
          72 + ((index + 1) * (MOUSE_ART_HEIGHT - 152)) / (entries.length + 1);
        const width = Math.min(entry.text.length, 22) * 6.1;
        const textX = anchor === "start" ? 22 : MOUSE_ART_WIDTH - 22;
        const edge = anchor === "start" ? textX + width : textX - width;
        const elbow = anchor === "start" ? edge + 12 : edge - 12;
        rows.push({
          key: entry.piece.id,
          controlId: entry.piece.control_id,
          text: entry.text,
          textX,
          y,
          anchor,
          width,
          line: `${edge},${y - 4} ${elbow},${y - 4} ${entry.piece.x},${entry.piece.y}`,
        });
      });
    };
    place(left, "start");
    place(right, "end");
    return rows;
  }, [callouts]);

  const canHit = (piece: MousePiece, fixed: boolean) => {
    if (editable) return !fixed;
    return interactive && Boolean(piece.control_id) && controlIds.has(piece.control_id!);
  };

  const toPoint = (event: { clientX: number; clientY: number }) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return { x: local.x, y: local.y };
  };

  const handlePointerDown = (
    event: ReactPointerEvent<SVGRectElement>,
    piece: MousePiece,
  ) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();
    onSelectPiece?.(piece.id);
    const point = toPoint(event);
    if (!point) return;
    dragRef.current = {
      id: piece.id,
      dx: piece.x - point.x,
      dy: piece.y - point.y,
    };
    setDraggingId(piece.id);
    svgRef.current?.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!editable || !drag) return;
    const point = toPoint(event);
    if (!point) return;
    onMovePiece?.(
      drag.id,
      clamp(point.x + drag.dx, 24, MOUSE_ART_WIDTH - 24),
      clamp(point.y + drag.dy, 24, MOUSE_ART_HEIGHT - 24),
    );
  };

  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDraggingId(null);
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId);
    }
  };

  const handleDragOver = (event: ReactDragEvent<SVGSVGElement>) => {
    if (!editable || !onAddPiece) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDrop = (event: ReactDragEvent<SVGSVGElement>) => {
    if (!editable || !onAddPiece) return;
    const kind = event.dataTransfer.getData("application/x-unihub-piece") as MousePieceKind;
    if (!kind || !(kind in PIECE_DEFS)) return;
    const point = toPoint(event);
    if (!point) return;
    event.preventDefault();
    event.stopPropagation();
    onAddPiece(
      kind,
      clamp(point.x, 24, MOUSE_ART_WIDTH - 24),
      clamp(point.y, 24, MOUSE_ART_HEIGHT - 24),
    );
  };

  const artStyle = {
    "--ml-text": palette.text,
    "--ml-edge": palette.edgeA,
    "--ml-stroke": palette.stroke,
    "--ml-accent": primaryLight.color,
  } as CSSProperties;

  return (
    <svg
      ref={svgRef}
      className={`mouse-layout-art ${interactive ? "is-interactive" : ""} ${
        editable ? "is-editable" : ""
      } ${className}`}
      viewBox={`0 0 ${MOUSE_ART_WIDTH} ${MOUSE_ART_HEIGHT}`}
      role={interactive ? "group" : "img"}
      aria-label="Custom mouse layout"
      style={artStyle}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {layoutDefs(uid, palette)}
      <rect
        x="0"
        y="0"
        width={MOUSE_ART_WIDTH}
        height={MOUSE_ART_HEIGHT}
        fill="transparent"
        onPointerDown={() => {
          if (editable) onSelectPiece?.(null);
        }}
      />
      {baseArt(uid, palette, primaryLight, logoLight)}
      {rendered.map(({ piece, fixed }) => {
        const def = PIECE_DEFS[piece.kind];
        const linked = Boolean(piece.control_id) && controlIds.has(piece.control_id!);
        const isSelected = editable
          ? selectedPieceId === piece.id
          : Boolean(selectedId) && selectedId === piece.control_id;
        const hit = canHit(piece, fixed);
        return (
          <g
            key={piece.id}
            transform={`translate(${piece.x} ${piece.y}) rotate(${piece.rotation})`}
            className={`mouse-piece ${hit ? "is-hit" : ""} ${editable ? "is-editable" : ""} ${
              isSelected ? "is-selected" : ""
            } ${draggingId === piece.id ? "is-dragging" : ""}`}
          >
            <g pointerEvents="none">
              <PieceSurface def={def} uid={uid} palette={palette} lit={primaryLight} />
            </g>
            {hit ? (
              <rect
                className="mouse-piece-frame"
                x={-def.width / 2 - 7}
                y={-def.height / 2 - 7}
                width={def.width + 14}
                height={def.height + 14}
                rx={8}
                fill="none"
                stroke={primaryLight.color}
                strokeWidth="1.2"
              />
            ) : null}
            {hit ? (
              <rect
                className="mouse-piece-hit"
                x={-def.width / 2 - 6}
                y={-def.height / 2 - 6}
                width={def.width + 12}
                height={def.height + 12}
                fill="transparent"
                pointerEvents="all"
                role="button"
                tabIndex={0}
                aria-label={`${def.label}${
                  linked ? `, ${labels[piece.control_id!] ?? "unassigned"}` : ", visual only"
                }`}
                onPointerDown={(event) => handlePointerDown(event, piece)}
                onClick={(event) => {
                  if (editable) return;
                  event.stopPropagation();
                  if (linked) onSelect?.(piece.control_id!);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  if (editable) onSelectPiece?.(piece.id);
                  else if (linked) onSelect?.(piece.control_id!);
                }}
                onDragOver={(event) => {
                  if (!editable) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (editable || !linked) return;
                  event.preventDefault();
                  event.stopPropagation();
                  onDropControl?.(piece.control_id!);
                }}
              >
                <title>{def.label}</title>
              </rect>
            ) : null}
          </g>
        );
      })}
      {interactive ? (
        <g className="mouse-layout-targets">
          {calloutLayout.map((row) => (
            <g
              key={row.key}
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
                strokeWidth="1.2"
                pointerEvents="none"
              />
              <rect
                x={row.anchor === "start" ? row.textX - 3 : row.textX - row.width - 4}
                y={row.y - 12}
                width={row.width + 8}
                height={16}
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
          {rendered.map(({ piece }) => {
            if (!piece.control_id || !controlIds.has(piece.control_id)) return null;
            const isSelected = selectedId === piece.control_id;
            return (
              <g
                key={`dot-${piece.id}`}
                className="mouse-layout-dot-group"
                transform={`translate(${piece.x} ${piece.y})`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect?.(piece.control_id!);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onDropControl?.(piece.control_id!);
                }}
              >
                <circle
                  r={isSelected ? 6 : labels[piece.control_id] ? 4.5 : 3}
                  className={`mouse-layout-dot ${
                    isSelected ? "is-active" : pending ? "is-pending" : ""
                  }`}
                />
                {isSelected ? <circle r="11" className="mouse-layout-ring" fill="none" /> : null}
              </g>
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}

export function MousePiecePreview({
  kind,
  finish = "graphite",
  className = "",
}: {
  kind: MousePieceKind;
  finish?: MouseFinish;
  className?: string;
}) {
  const rawId = useId();
  const uid = `mpp${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const def = PIECE_DEFS[kind];
  const palette = MOUSE_PALETTES[finish];
  const light = {
    color: "#00b8fc",
    strength: 0.35,
    lit: false,
    effect: "fixed",
    rateMs: 8000,
  };
  const padding = 9;
  return (
    <svg
      className={className}
      viewBox={`${-def.width / 2 - padding} ${-def.height / 2 - padding} ${
        def.width + padding * 2
      } ${def.height + padding * 2}`}
      aria-hidden="true"
    >
      <PieceDefs uid={uid} palette={palette} />
      <g transform={`rotate(${def.rotation})`}>
        <PieceSurface def={def} uid={uid} palette={palette} lit={light} />
      </g>
    </svg>
  );
}
