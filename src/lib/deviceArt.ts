import type { DeviceDescriptor, MouseFinish } from "./types";

/** Illustration canvas used when a real product picture is shown. */
export const PHOTO_ART_WIDTH = 900;
export const PHOTO_ART_HEIGHT = 1000;
/** Empty strip above the picture reserved for the top-centered callout. */
export const PHOTO_ART_TOP = 64;

/** Wider canvas used on the interactive Assignments page: the picture is drawn
 * smaller in the middle and the callout columns sit in the side margins.
 * Values measured from Logitech G HUB's own G502 HERO callout screen. */
export const PHOTO_STAGE_WIDTH = 1000;
export const PHOTO_STAGE_HEIGHT = 700;

/** G HUB callout row positions (rule y, stage coordinates) for the two views.
 * Left rows: Primary Click, DPI Up, Scroll Left, DPI Down. Right rows:
 * Secondary Click, Scroll Right, Onboard Profile Cycle. Measured from G HUB's
 * own G502 HERO screens (779x590 top view, 397x514 side view) and scaled to
 * the 1000x700 stage. */
const G502_CALLOUT_ROWS: Record<string, { left?: number[]; right?: number[] }> = {
  top: { left: [200.5, 263.4, 329.2, 396.9], right: [200.5, 329.2, 423.6] },
  side: { left: [351, 426.9, 501.6] },
};

/** Picture box on the stage, copied from G HUB with the mouse stretched
 * upward so the body top sits level with the first callout row (x 277..491,
 * y 182..560 of 779x590, extended 40 px upward from the top). Side view:
 * 142 px wide at 372 px tall of 397x514, sitting right of centre like G HUB. */
const G502_STAGE_FRAMES: Record<string, { x: number; y: number; width: number; height: number }> = {
  top: { x: 355.58, y: 176.33, width: 274.71, height: 488.07 },
  side: { x: 407, y: 176.33, width: 171.2, height: 488.07 },
};

export type MarkerSide = "left" | "right" | "top";

export interface PhotoMarker {
  /** Pixel position on the source picture. */
  x: number;
  y: number;
  /** Where the callout label sits: beside the picture or centered above it. */
  side: MarkerSide;
}

export interface DeviceArtView {
  id: string;
  /** Tab label, e.g. "VIEW 1". */
  label: string;
  /** Bundled picture URL. */
  image: string;
  /** Natural size of the source picture. */
  source: { width: number; height: number };
  /** Where the picture sits inside the 900x1000 illustration canvas. */
  frame: { x: number; y: number; width: number; height: number };
  /** Button positions, keyed by driver control id. */
  markers: Record<string, PhotoMarker>;
  /** Fixed G HUB callout rows (stage y) per column; absent = derive from the markers. */
  calloutRows?: { left?: number[]; right?: number[] };
  /** Picture box on the 1000x700 interactive stage (G HUB geometry). */
  stageFrame?: { x: number; y: number; width: number; height: number };
}

export interface DeviceArt {
  /** "<vendor>-<product>" in lowercase hex, e.g. "046d-c08b". */
  key: string;
  label: string;
  finish: MouseFinish;
  /** Pictures of the same mouse from different angles (top, side, ...). */
  views: DeviceArtView[];
}

interface DeviceArtViewSpec {
  id: string;
  label: string;
  /** File stem in src/assets/mice. */
  picture: string;
  source: { width: number; height: number };
  markers: Record<string, PhotoMarker>;
  calloutRows?: { left?: number[]; right?: number[] };
  stageFrame?: { x: number; y: number; width: number; height: number };
}

interface DeviceArtSpec {
  label: string;
  finish: MouseFinish;
  views: DeviceArtViewSpec[];
}

/* Product pictures live in src/assets/mice/ and are picked up automatically at
 * build time. The markers below are the button positions from Logitech G HUB's
 * device metadata (marker x/y of the matching slot) mapped onto the driver's
 * control ids: top view holds g1, g2, g3, g7, g8, g9, g10, g11 and the side
 * view holds g4 (Back), g5 (Forward), g6 (DPI Shift). */
const pictures = import.meta.glob("../assets/mice/*.{png,webp,jpg,jpeg}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

function hex4(value: number): string {
  return value.toString(16).toLowerCase().padStart(4, "0");
}

export function deviceArtKey(vendorId: number, productId: number): string {
  return `${hex4(vendorId)}-${hex4(productId)}`;
}

function pictureFor(stem: string): string | null {
  for (const [path, url] of Object.entries(pictures)) {
    const file = path.split("/").pop() ?? "";
    if (file.replace(/\.(png|webp|jpe?g)$/i, "").toLowerCase() === stem.toLowerCase()) {
      return url;
    }
  }
  return null;
}

/** Fits a source picture into the canvas below the top callout strip. */
function frameFor(source: { width: number; height: number }): DeviceArtView["frame"] {
  const height = PHOTO_ART_HEIGHT - PHOTO_ART_TOP;
  const width = (source.width / source.height) * height;
  return {
    x: (PHOTO_ART_WIDTH - width) / 2,
    y: PHOTO_ART_TOP,
    width,
    height,
  };
}

/** Picture box on the interactive stage: the G HUB box when the view has one,
 * otherwise the source fitted by height and centred. */
export function stageFrameFor(view: Pick<DeviceArtView, "source" | "stageFrame">): DeviceArtView["frame"] {
  if (view.stageFrame) return view.stageFrame;
  const height = PHOTO_STAGE_HEIGHT * 0.641;
  const width = (view.source.width / view.source.height) * height;
  return {
    x: (PHOTO_STAGE_WIDTH - width) / 2,
    y: PHOTO_STAGE_HEIGHT * 0.308,
    width,
    height,
  };
}

const ART_SPECS: Record<string, DeviceArtSpec> = {
  // Logitech G502 HERO Gaming Mouse. Pictures: G HUB g502_hero front and side
  // renders.
  "046d-c08b": {
    label: "Logitech G502 HERO",
    finish: "graphite",
    views: [
      {
        id: "top",
        label: "VIEW 1",
        picture: "046d-c08b",
        source: { width: 1391, height: 2700 },
        markers: {
          // y markers compensate for the upward stretch so every dot stays
          // on its callout row while the picture top reaches the first row.
          "mouse.left": { x: 536, y: 587, side: "left" }, // g1
          "mouse.right": { x: 1109, y: 587, side: "right" }, // g2
          "mouse.middle": { x: 801, y: 846, side: "top" }, // g3
          "mouse.dpi_up": { x: 320, y: 735, side: "left" }, // g8
          "mouse.dpi_down": { x: 313, y: 967, side: "left" }, // g7
          "wheel.right": { x: 897, y: 846, side: "right" }, // g10
          "wheel.left": { x: 699, y: 846, side: "left" }, // g11
          "mouse.profile": { x: 833, y: 1368, side: "right" }, // g9
        },
        calloutRows: G502_CALLOUT_ROWS.top,
        stageFrame: G502_STAGE_FRAMES.top,
      },
      {
        id: "side",
        label: "VIEW 2",
        picture: "046d-c08b-side",
        source: { width: 936, height: 2700 },
        markers: {
          "mouse.sniper": { x: 272, y: 1233, side: "left" }, // g6 DPI Shift paddle
          "mouse.forward": { x: 504, y: 1386, side: "left" }, // g5
          "mouse.back": { x: 587, y: 1800, side: "left" }, // g4
        },
        calloutRows: G502_CALLOUT_ROWS.side,
        stageFrame: G502_STAGE_FRAMES.side,
      },
    ],
  },
};

export function deviceArtFor(
  device: Pick<DeviceDescriptor, "vendor_id" | "product_id">,
): DeviceArt | null {
  const key = deviceArtKey(device.vendor_id, device.product_id);
  const spec = ART_SPECS[key];
  if (!spec) return null;
  const views: DeviceArtView[] = [];
  for (const view of spec.views) {
    const image = pictureFor(view.picture);
    if (!image) return null;
    views.push({
      id: view.id,
      label: view.label,
      image,
      source: view.source,
      frame: frameFor(view.source),
      markers: view.markers,
      calloutRows: view.calloutRows,
      stageFrame: view.stageFrame,
    });
  }
  if (views.length === 0) return null;
  return { key, label: spec.label, finish: spec.finish, views };
}

export interface ArtHotspot {
  controlId: string;
  x: number;
  y: number;
  side: MarkerSide;
}

/** Resolves the detected controls the view has a marker for to positions on
 * the picture. Controls of other views are simply not part of this view.
 * `frame` defaults to the view's own frame; pass the stage frame on the
 * interactive Assignments canvas. */
export function artHotspots(
  view: DeviceArtView,
  controlIds: string[],
  frame: DeviceArtView["frame"] = view.frame,
): ArtHotspot[] {
  const spots: ArtHotspot[] = [];
  for (const controlId of controlIds) {
    const marker = view.markers[controlId];
    if (!marker) continue;
    spots.push({
      controlId,
      x: frame.x + (marker.x / view.source.width) * frame.width,
      y: frame.y + (marker.y / view.source.height) * frame.height,
      side: marker.side,
    });
  }
  return spots;
}

/** Controls no view of the picture has a marker for; they are stacked at the
 * bottom of the left flank so they stay clickable. */
export function overflowSpots(
  view: DeviceArtView,
  controlIds: string[],
  frame: DeviceArtView["frame"] = view.frame,
): ArtHotspot[] {
  return controlIds.map((controlId, index) => ({
    controlId,
    x: frame.x + 120,
    y: frame.y + frame.height - 40 - (index + 1) * 28,
    side: "left" as const,
  }));
}
