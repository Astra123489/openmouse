import type { DeviceDescriptor, MouseFinish } from "./types";

/** Illustration canvas used when a real product picture is shown. */
export const PHOTO_ART_WIDTH = 900;
export const PHOTO_ART_HEIGHT = 1000;
/** Empty strip above the picture reserved for the top-centered callout. */
export const PHOTO_ART_TOP = 64;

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
          "mouse.left": { x: 538, y: 614, side: "left" }, // g1
          "mouse.right": { x: 1110, y: 614, side: "right" }, // g2
          "mouse.middle": { x: 800, y: 869, side: "top" }, // g3
          "mouse.dpi_up": { x: 320, y: 760, side: "left" }, // g8
          "mouse.dpi_down": { x: 315, y: 989, side: "left" }, // g7
          "wheel.right": { x: 900, y: 869, side: "left" }, // g10
          "wheel.left": { x: 700, y: 869, side: "left" }, // g11
          "mouse.profile": { x: 835, y: 1387, side: "right" }, // g9
        },
      },
      {
        id: "side",
        label: "VIEW 2",
        picture: "046d-c08b-side",
        source: { width: 936, height: 2700 },
        markers: {
          "mouse.sniper": { x: 270, y: 1250, side: "left" }, // g6 DPI Shift paddle
          "mouse.forward": { x: 500, y: 1400, side: "left" }, // g5
          "mouse.back": { x: 580, y: 1800, side: "left" }, // g4
        },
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
 * the picture. Controls of other views are simply not part of this view. */
export function artHotspots(view: DeviceArtView, controlIds: string[]): ArtHotspot[] {
  const spots: ArtHotspot[] = [];
  for (const controlId of controlIds) {
    const marker = view.markers[controlId];
    if (!marker) continue;
    spots.push({
      controlId,
      x: view.frame.x + (marker.x / view.source.width) * view.frame.width,
      y: view.frame.y + (marker.y / view.source.height) * view.frame.height,
      side: marker.side,
    });
  }
  return spots;
}

/** Controls no view of the picture has a marker for; they are stacked at the
 * bottom of the left flank so they stay clickable. */
export function overflowSpots(view: DeviceArtView, controlIds: string[]): ArtHotspot[] {
  return controlIds.map((controlId, index) => ({
    controlId,
    x: view.frame.x + 120,
    y: view.frame.y + view.frame.height - 40 - (index + 1) * 28,
    side: "left" as const,
  }));
}
