import type { DeviceDescriptor, MouseFinish } from "./types";

/** Illustration canvas used when a real product picture is shown. */
export const PHOTO_ART_WIDTH = 900;
export const PHOTO_ART_HEIGHT = 1000;

export interface PhotoMarker {
  /** Pixel position on the source picture. */
  x: number;
  y: number;
  /** Side of the picture the callout label is aligned to. */
  side: "left" | "right";
}

export interface DeviceArt {
  /** "<vendor>-<product>" in lowercase hex, e.g. "046d-c08b". */
  key: string;
  label: string;
  finish: MouseFinish;
  /** Bundled picture URL. */
  image: string;
  /** Natural size of the source picture. */
  source: { width: number; height: number };
  /** Where the picture sits inside the 900x1000 illustration canvas. */
  frame: { x: number; y: number; width: number; height: number };
  /** Button positions, keyed by driver control id. */
  markers: Record<string, PhotoMarker>;
}

interface DeviceArtSpec {
  label: string;
  finish: MouseFinish;
  source: { width: number; height: number };
  frame: { x: number; y: number; width: number; height: number };
  markers: Record<string, PhotoMarker>;
}

/* Product pictures live in src/assets/mice/<vendor>-<product>.webp and are
 * picked up automatically at build time. The markers below are the button
 * positions from Logitech G HUB's device metadata (marker x/y of the matching
 * slot) mapped onto the driver's control ids. */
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

function pictureFor(key: string): string | null {
  for (const [path, url] of Object.entries(pictures)) {
    const file = path.split("/").pop() ?? "";
    if (file.replace(/\.(png|webp|jpe?g)$/i, "").toLowerCase() === key) return url;
  }
  return null;
}

const ART_SPECS: Record<string, DeviceArtSpec> = {
  // Logitech G502 HERO Gaming Mouse. Picture: G HUB g502_hero front render.
  "046d-c08b": {
    label: "Logitech G502 HERO",
    finish: "graphite",
    source: { width: 1391, height: 2700 },
    frame: { x: 192, y: 0, width: 516, height: 1000 },
    markers: {
      "mouse.left": { x: 538, y: 614, side: "left" }, // g1
      "mouse.right": { x: 1110, y: 614, side: "right" }, // g2
      "mouse.middle": { x: 800, y: 869, side: "right" }, // g3
      "wheel.left": { x: 700, y: 869, side: "left" }, // g11
      "wheel.right": { x: 900, y: 869, side: "right" }, // g10
      "wheel.up": { x: 800, y: 770, side: "right" }, // upper half of the wheel
      "wheel.down": { x: 800, y: 980, side: "right" }, // lower half of the wheel
      "mouse.forward": { x: 140, y: 1450, side: "left" }, // thumb buttons, left flank
      "mouse.back": { x: 140, y: 1700, side: "left" },
      "mouse.dpi_up": { x: 320, y: 760, side: "left" }, // g8
      "mouse.dpi_down": { x: 315, y: 989, side: "left" }, // g7
      "mouse.profile": { x: 835, y: 1387, side: "right" }, // g9
      "mouse.sniper": { x: 96, y: 1880, side: "left" }, // sniper paddle, lower left flank
    },
  },
};

export function deviceArtFor(device: Pick<DeviceDescriptor, "vendor_id" | "product_id">): DeviceArt | null {
  const key = deviceArtKey(device.vendor_id, device.product_id);
  const spec = ART_SPECS[key];
  if (!spec) return null;
  const image = pictureFor(key);
  if (!image) return null;
  return { key, image, ...spec };
}

export interface ArtHotspot {
  controlId: string;
  x: number;
  y: number;
  side: "left" | "right";
}

/** Resolves the detected controls to positions on the picture. Controls the
 * picture has no marker for are stacked at the bottom of the left flank so
 * they stay clickable. */
export function artHotspots(art: DeviceArt, controlIds: string[]): ArtHotspot[] {
  const spots: ArtHotspot[] = [];
  let overflow = 0;
  for (const controlId of controlIds) {
    const marker = art.markers[controlId];
    if (marker) {
      spots.push({
        controlId,
        x: art.frame.x + (marker.x / art.source.width) * art.frame.width,
        y: art.frame.y + (marker.y / art.source.height) * art.frame.height,
        side: marker.side,
      });
    } else {
      overflow += 1;
      spots.push({
        controlId,
        x: art.frame.x + 120,
        y: art.frame.y + art.frame.height - 40 - overflow * 28,
        side: "left",
      });
    }
  }
  return spots;
}
