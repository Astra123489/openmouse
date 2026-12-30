import type {
  ControlDescriptor,
  MouseFinish,
  MouseLayout,
  MousePiece,
  MousePieceKind,
} from "./types";

export const MOUSE_ART_WIDTH = 560;
export const MOUSE_ART_HEIGHT = 640;

export type MousePieceGroup =
  | "primary"
  | "wheel"
  | "side"
  | "top"
  | "numpad"
  | "extra";

export type MousePieceShape =
  | "cap"
  | "wheel"
  | "side"
  | "paddle"
  | "dpi"
  | "circle"
  | "tilt"
  | "thumbwheel"
  | "wide"
  | "small"
  | "num";

export interface MousePieceDef {
  kind: MousePieceKind;
  label: string;
  group: MousePieceGroup;
  controlId: string | null;
  width: number;
  height: number;
  rotation: number;
  z: number;
  shape: MousePieceShape;
  text?: string;
}

export interface MousePalette {
  bodyA: string;
  bodyB: string;
  bodyC: string;
  leftA: string;
  leftB: string;
  rightA: string;
  rightB: string;
  stroke: string;
  seam: string;
  edgeA: string;
  sheenA: string;
  sheenB: string;
  rubberA: string;
  rubberB: string;
  rubberLine: string;
  keyA: string;
  keyB: string;
  keyStroke: string;
  wheelMetalA: string;
  wheelMetalB: string;
  wheelRubber: string;
  wheelRidge: string;
  wheelBay: string;
  hole: string;
  text: string;
  grainLight: string;
  grainDark: string;
  cord: string;
}

export const MOUSE_FINISHES: Array<{ id: MouseFinish; label: string }> = [
  { id: "graphite", label: "Graphite" },
  { id: "white", label: "Arctic White" },
  { id: "slate", label: "Slate Blue" },
];

export const MOUSE_PALETTES: Record<MouseFinish, MousePalette> = {
  graphite: {
    bodyA: "#5f6168",
    bodyB: "#2b2c31",
    bodyC: "#111215",
    leftA: "#696c74",
    leftB: "#2f3136",
    rightA: "#45474d",
    rightB: "#181a1d",
    stroke: "#050607",
    seam: "#020304",
    edgeA: "#ffffff8a",
    sheenA: "#ffffff1f",
    sheenB: "#ffffff05",
    rubberA: "#2d2f34",
    rubberB: "#111214",
    rubberLine: "#ffffff1c",
    keyA: "#3b3e44",
    keyB: "#1c1d21",
    keyStroke: "#08090b",
    wheelMetalA: "#b9bcc2",
    wheelMetalB: "#50535a",
    wheelRubber: "#121316",
    wheelRidge: "#8f939b",
    wheelBay: "#070809",
    hole: "#040506",
    text: "#d6d8dc",
    grainLight: "#ffffff12",
    grainDark: "#0000001c",
    cord: "#111214",
  },
  white: {
    bodyA: "#ffffff",
    bodyB: "#e3e5e8",
    bodyC: "#b5bac1",
    leftA: "#ffffff",
    leftB: "#eef0f2",
    rightA: "#f6f7f8",
    rightB: "#d2d5da",
    stroke: "#7a8088",
    seam: "#747a82",
    edgeA: "#ffffff",
    sheenA: "#ffffffd9",
    sheenB: "#ffffff38",
    rubberA: "#aab0b8",
    rubberB: "#777e87",
    rubberLine: "#ffffff59",
    keyA: "#fafbfc",
    keyB: "#d0d4d9",
    keyStroke: "#8b9199",
    wheelMetalA: "#ffffff",
    wheelMetalB: "#a7adb5",
    wheelRubber: "#5b6169",
    wheelRidge: "#e4e7ea",
    wheelBay: "#a8aeb5",
    hole: "#9aa1a9",
    text: "#5a6169",
    grainLight: "#ffffff80",
    grainDark: "#5e646c26",
    cord: "#d7dadd",
  },
  slate: {
    bodyA: "#596775",
    bodyB: "#28323b",
    bodyC: "#0d1217",
    leftA: "#5d6a78",
    leftB: "#2b353f",
    rightA: "#46525f",
    rightB: "#181e25",
    stroke: "#06090c",
    seam: "#030609",
    edgeA: "#ffffff6e",
    sheenA: "#ffffff28",
    sheenB: "#ffffff08",
    rubberA: "#303a44",
    rubberB: "#0f1419",
    rubberLine: "#ffffff1f",
    keyA: "#394451",
    keyB: "#161c22",
    keyStroke: "#060a0e",
    wheelMetalA: "#b4c1cc",
    wheelMetalB: "#4c5864",
    wheelRubber: "#0f1418",
    wheelRidge: "#93a0ad",
    wheelBay: "#05090c",
    hole: "#04080b",
    text: "#d3dbe2",
    grainLight: "#ffffff13",
    grainDark: "#00000020",
    cord: "#0d1318",
  },
};

function numericDef(n: number): MousePieceDef {
  return {
    kind: `num_${n}` as MousePieceKind,
    label: `Key ${n}`,
    group: "numpad",
    controlId: null,
    width: n >= 10 ? 30 : 24,
    height: 22,
    rotation: 0,
    z: 4,
    shape: "num",
    text: String(n),
  };
}

export const PIECE_DEFS: Record<MousePieceKind, MousePieceDef> = {
  primary: {
    kind: "primary",
    label: "Primary button",
    group: "primary",
    controlId: "mouse.left",
    width: 106,
    height: 164,
    rotation: 0,
    z: 1,
    shape: "cap",
  },
  secondary: {
    kind: "secondary",
    label: "Secondary button",
    group: "primary",
    controlId: "mouse.right",
    width: 106,
    height: 164,
    rotation: 0,
    z: 1,
    shape: "cap",
  },
  wheel: {
    kind: "wheel",
    label: "Scroll wheel",
    group: "wheel",
    controlId: "mouse.middle",
    width: 34,
    height: 130,
    rotation: 0,
    z: 3,
    shape: "wheel",
  },
  back: {
    kind: "back",
    label: "Back button",
    group: "side",
    controlId: "mouse.back",
    width: 38,
    height: 20,
    rotation: -16,
    z: 4,
    shape: "side",
  },
  forward: {
    kind: "forward",
    label: "Forward button",
    group: "side",
    controlId: "mouse.forward",
    width: 38,
    height: 20,
    rotation: -16,
    z: 4,
    shape: "side",
  },
  side: {
    kind: "side",
    label: "Side button",
    group: "side",
    controlId: null,
    width: 38,
    height: 20,
    rotation: -16,
    z: 4,
    shape: "side",
  },
  sniper: {
    kind: "sniper",
    label: "Sniper paddle",
    group: "side",
    controlId: "mouse.sniper",
    width: 36,
    height: 56,
    rotation: -10,
    z: 4,
    shape: "paddle",
  },
  dpi_up: {
    kind: "dpi_up",
    label: "DPI Up",
    group: "top",
    controlId: "mouse.dpi_up",
    width: 24,
    height: 12,
    rotation: 0,
    z: 4,
    shape: "dpi",
  },
  dpi_down: {
    kind: "dpi_down",
    label: "DPI Down",
    group: "top",
    controlId: "mouse.dpi_down",
    width: 24,
    height: 12,
    rotation: 0,
    z: 4,
    shape: "dpi",
  },
  profile: {
    kind: "profile",
    label: "Profile button",
    group: "top",
    controlId: "mouse.profile",
    width: 26,
    height: 26,
    rotation: 0,
    z: 4,
    shape: "circle",
  },
  tilt_left: {
    kind: "tilt_left",
    label: "Tilt left",
    group: "wheel",
    controlId: "wheel.left",
    width: 10,
    height: 42,
    rotation: 0,
    z: 5,
    shape: "tilt",
  },
  tilt_right: {
    kind: "tilt_right",
    label: "Tilt right",
    group: "wheel",
    controlId: "wheel.right",
    width: 10,
    height: 42,
    rotation: 0,
    z: 5,
    shape: "tilt",
  },
  thumbwheel: {
    kind: "thumbwheel",
    label: "Thumb wheel",
    group: "wheel",
    controlId: null,
    width: 48,
    height: 18,
    rotation: 0,
    z: 4,
    shape: "thumbwheel",
  },
  gesture: {
    kind: "gesture",
    label: "Gesture button",
    group: "side",
    controlId: null,
    width: 58,
    height: 24,
    rotation: 0,
    z: 4,
    shape: "wide",
  },
  ring: {
    kind: "ring",
    label: "Ring button",
    group: "side",
    controlId: null,
    width: 22,
    height: 14,
    rotation: 8,
    z: 4,
    shape: "small",
  },
  extra: {
    kind: "extra",
    label: "Extra button",
    group: "extra",
    controlId: null,
    width: 36,
    height: 18,
    rotation: 0,
    z: 4,
    shape: "side",
  },
  num_1: numericDef(1),
  num_2: numericDef(2),
  num_3: numericDef(3),
  num_4: numericDef(4),
  num_5: numericDef(5),
  num_6: numericDef(6),
  num_7: numericDef(7),
  num_8: numericDef(8),
  num_9: numericDef(9),
  num_10: numericDef(10),
  num_11: numericDef(11),
  num_12: numericDef(12),
};

export const PIECE_GROUPS: Array<{
  id: MousePieceGroup;
  label: string;
  kinds: MousePieceKind[];
}> = [
  {
    id: "wheel",
    label: "Wheel extras",
    kinds: ["tilt_left", "tilt_right", "thumbwheel"],
  },
  {
    id: "side",
    label: "Side",
    kinds: ["back", "forward", "side", "sniper", "gesture", "ring"],
  },
  { id: "top", label: "Top", kinds: ["dpi_up", "dpi_down", "profile"] },
  {
    id: "numpad",
    label: "Number pad",
    kinds: [
      "num_1",
      "num_2",
      "num_3",
      "num_4",
      "num_5",
      "num_6",
      "num_7",
      "num_8",
      "num_9",
      "num_10",
      "num_11",
      "num_12",
    ],
  },
  { id: "extra", label: "Extra", kinds: ["extra"] },
];

interface Placement {
  x: number;
  y: number;
  rotation: number;
  z: number;
}

const DEFAULT_PLACEMENTS: Partial<Record<MousePieceKind, Placement>> = {
  primary: { x: 214, y: 158, rotation: 0, z: 1 },
  secondary: { x: 346, y: 158, rotation: 0, z: 1 },
  wheel: { x: 280, y: 168, rotation: 0, z: 3 },
  dpi_up: { x: 247, y: 58, rotation: 0, z: 4 },
  dpi_down: { x: 313, y: 58, rotation: 0, z: 4 },
  tilt_left: { x: 252, y: 178, rotation: 0, z: 5 },
  tilt_right: { x: 308, y: 178, rotation: 0, z: 5 },
  profile: { x: 280, y: 270, rotation: 0, z: 4 },
  back: { x: 162, y: 306, rotation: -18, z: 4 },
  forward: { x: 162, y: 348, rotation: -18, z: 4 },
  sniper: { x: 148, y: 418, rotation: -12, z: 4 },
  side: { x: 158, y: 380, rotation: -18, z: 4 },
  thumbwheel: { x: 170, y: 500, rotation: 0, z: 4 },
  gesture: { x: 168, y: 472, rotation: 0, z: 4 },
  ring: { x: 352, y: 370, rotation: 8, z: 4 },
  extra: { x: 350, y: 420, rotation: 0, z: 4 },
};

for (let n = 1; n <= 12; n += 1) {
  const index = n - 1;
  DEFAULT_PLACEMENTS[`num_${n}` as MousePieceKind] = {
    x: 154 + (index % 3) * 32,
    y: 372 + Math.floor(index / 3) * 36,
    rotation: 0,
    z: 4,
  };
}

const FIXED_KINDS = new Set<MousePieceKind>(["primary", "secondary", "wheel"]);

export function isFixedKind(kind: MousePieceKind): boolean {
  return FIXED_KINDS.has(kind);
}

/** Primary, secondary and middle click are on every mouse; they are not
 * repositionable, but they remain assignment targets. */
export const FIXED_PIECES: MousePiece[] = (["primary", "secondary", "wheel"] as const).map(
  (kind) => {
    const def = PIECE_DEFS[kind];
    const placement = DEFAULT_PLACEMENTS[kind]!;
    return {
      id: `fixed-${kind}`,
      kind,
      x: placement.x,
      y: placement.y,
      rotation: placement.rotation,
      control_id: def.controlId,
      z: placement.z,
    } satisfies MousePiece;
  },
);

export const FIXED_CONTROL_IDS = new Set(
  FIXED_PIECES.map((piece) => piece.control_id).filter(
    (id): id is string => Boolean(id),
  ),
);

export function mouseLayoutButtonCount(layout: MouseLayout): number {
  return (
    FIXED_PIECES.length +
    layout.pieces.filter((piece) => !isFixedKind(piece.kind)).length
  );
}

const DEFAULT_PIECE_ORDER: MousePieceKind[] = [
  "dpi_up",
  "dpi_down",
  "tilt_left",
  "tilt_right",
  "profile",
  "back",
  "forward",
  "sniper",
];

export function defaultMouseLayout(): MouseLayout {
  return {
    version: 2,
    pieces: DEFAULT_PIECE_ORDER.map((kind) => {
      const def = PIECE_DEFS[kind];
      const placement = DEFAULT_PLACEMENTS[kind]!;
      return {
        id: `default-${kind}`,
        kind,
        x: placement.x,
        y: placement.y,
        rotation: placement.rotation,
        control_id: def.controlId,
        z: placement.z,
      } satisfies MousePiece;
    }),
  };
}

export function normalizeMouseFinish(value: unknown): MouseFinish {
  return value === "white" || value === "slate" ? value : "graphite";
}

export function finishLabel(finish: MouseFinish): string {
  return MOUSE_FINISHES.find((entry) => entry.id === finish)?.label ?? "Graphite";
}

export function kindForControl(controlId: string): MousePieceKind {
  switch (controlId) {
    case "mouse.left":
      return "primary";
    case "mouse.right":
      return "secondary";
    case "mouse.middle":
      return "wheel";
    case "mouse.back":
      return "back";
    case "mouse.forward":
      return "forward";
    case "mouse.sniper":
      return "sniper";
    case "mouse.dpi_up":
      return "dpi_up";
    case "mouse.dpi_down":
      return "dpi_down";
    case "mouse.profile":
      return "profile";
    case "wheel.left":
      return "tilt_left";
    case "wheel.right":
      return "tilt_right";
    default:
      return "extra";
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function freePlacementFor(
  kind: MousePieceKind,
  pieces: MousePiece[],
): Placement {
  const base =
    DEFAULT_PLACEMENTS[kind] ?? DEFAULT_PLACEMENTS.extra ?? {
      x: 350,
      y: 420,
      rotation: 0,
      z: 4,
    };
  let y = base.y;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const occupied = pieces.some(
      (piece) => Math.abs(piece.x - base.x) < 16 && Math.abs(piece.y - y) < 16,
    );
    if (!occupied) break;
    y += 46;
    if (y > MOUSE_ART_HEIGHT - 40) {
      y = 120 + attempt * 24;
    }
  }
  return { ...base, y: clamp(y, 30, MOUSE_ART_HEIGHT - 30) };
}

export function autoLinkForKind(
  kind: MousePieceKind,
  pieces: MousePiece[],
  controls: ControlDescriptor[],
): string | null {
  const linked = new Set([
    ...FIXED_CONTROL_IDS,
    ...pieces
      .map((piece) => piece.control_id)
      .filter((id): id is string => Boolean(id)),
  ]);
  const available = (id: string) =>
    controls.some((control) => control.id === id) && !linked.has(id);
  const def = PIECE_DEFS[kind];
  if (def.controlId && available(def.controlId)) {
    return def.controlId;
  }
  if (kind === "side") {
    return (
      controls.find((control) => control.group === "side" && !linked.has(control.id))?.id ??
      null
    );
  }
  if (kind === "extra") {
    return (
      controls.find((control) => control.group === "custom" && !linked.has(control.id))?.id ??
      null
    );
  }
  return null;
}

export function createMousePiece(
  kind: MousePieceKind,
  x: number,
  y: number,
  pieces: MousePiece[],
  controls: ControlDescriptor[],
): MousePiece {
  const def = PIECE_DEFS[kind];
  return {
    id: crypto.randomUUID(),
    kind,
    x: clamp(x, 24, MOUSE_ART_WIDTH - 24),
    y: clamp(y, 24, MOUSE_ART_HEIGHT - 24),
    rotation: def.rotation,
    control_id: autoLinkForKind(kind, pieces, controls),
    z: def.z,
  };
}

export function layoutForControls(controls: ControlDescriptor[]): MouseLayout {
  const pieces: MousePiece[] = [];
  for (const control of controls) {
    const kind = kindForControl(control.id);
    if (isFixedKind(kind)) continue;
    const def = PIECE_DEFS[kind];
    const placement = freePlacementFor(kind, pieces);
    pieces.push({
      id: `device-${control.id}`,
      kind,
      x: placement.x,
      y: placement.y,
      rotation: placement.rotation,
      control_id: control.id,
      z: def.z,
    });
  }
  return { version: 2, pieces };
}

export function normalizeMouseLayout(value: unknown): MouseLayout {
  if (!value || typeof value !== "object") {
    return defaultMouseLayout();
  }
  const rawPieces = (value as { pieces?: unknown }).pieces;
  if (!Array.isArray(rawPieces)) {
    return defaultMouseLayout();
  }
  const migrating = Number((value as { version?: unknown }).version) !== 2;
  const pieces: MousePiece[] = [];
  const usedIds = new Set<string>();
  for (const raw of rawPieces.slice(0, 64)) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw as Partial<MousePiece>;
    if (typeof entry.kind !== "string" || !(entry.kind in PIECE_DEFS)) continue;
    const kind = entry.kind as MousePieceKind;
    if (isFixedKind(kind)) continue;
    const def = PIECE_DEFS[kind];
    let id =
      typeof entry.id === "string" && entry.id.trim().length > 0
        ? entry.id
        : crypto.randomUUID();
    if (id.startsWith("fixed-")) {
      id = crypto.randomUUID();
    }
    if (usedIds.has(id)) {
      id = `${id}-${usedIds.size}`;
    }
    usedIds.add(id);
    const placement = migrating ? freePlacementFor(kind, pieces) : null;
    pieces.push({
      id,
      kind,
      x: placement
        ? placement.x
        : clamp(Number.isFinite(entry.x) ? Number(entry.x) : 280, 24, MOUSE_ART_WIDTH - 24),
      y: placement
        ? placement.y
        : clamp(Number.isFinite(entry.y) ? Number(entry.y) : 400, 24, MOUSE_ART_HEIGHT - 24),
      rotation: placement
        ? placement.rotation
        : clamp(
            Number.isFinite(entry.rotation) ? Number(entry.rotation) : def.rotation,
            -180,
            180,
          ),
      control_id:
        typeof entry.control_id === "string" &&
        entry.control_id.length > 0 &&
        !FIXED_CONTROL_IDS.has(entry.control_id)
          ? entry.control_id
          : null,
      z: placement ? placement.z : clamp(Number.isFinite(entry.z) ? Number(entry.z) : def.z, -20, 40),
    });
  }
  return { version: 2, pieces };
}
