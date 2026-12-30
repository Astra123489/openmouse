import { fetchState, isTauri } from "./driver";

export interface HidUsage {
  page: number;
  usage: number;
}

export interface HidInterfaceInfo {
  path: string;
  interface_number: number;
  usage_page: number;
  usage: number;
  is_mouse_collection: boolean;
  standard_buttons: number;
  button_usages: number[];
  consumer_controls: number;
  vendor_pages: number[];
  top_level_usages: HidUsage[];
  descriptor_bytes: number;
  descriptor_error: string | null;
}

export interface HidDeviceInfo {
  vendor_id: number;
  product_id: number;
  manufacturer: string | null;
  product: string | null;
  serial: string | null;
  is_mouse: boolean;
  interfaces: HidInterfaceInfo[];
}

export interface RawCaptureOutcome {
  device: string | null;
  raw_buttons: number;
  button_flags: number;
  buttons: number[];
  input_events: number;
  timed_out: boolean;
  elapsed_ms: number;
}

/**
 * Inventory comes from the driver's HID auto-detection registry instead of a
 * separate WebHID scan, so the UI and the resident driver always agree.
 */
export async function loadHidInventory(): Promise<HidDeviceInfo[]> {
  if (!isTauri) throw new Error("HID inventory requires the desktop app.");
  const state = await fetchState();
  return state.devices.map((device) => ({
    vendor_id: device.vid,
    product_id: device.pid,
    manufacturer: device.vendor,
    product: device.name,
    serial: null,
    is_mouse: true,
    interfaces: [
      {
        path: device.id,
        interface_number: 0,
        usage_page: device.usage_page,
        usage: device.usage,
        is_mouse_collection: true,
        standard_buttons: device.buttons.length,
        button_usages: [],
        consumer_controls: 0,
        vendor_pages: [],
        top_level_usages: [{ page: device.usage_page, usage: device.usage }],
        descriptor_bytes: 0,
        descriptor_error: null,
      },
    ],
  }));
}

export async function captureRawButton(_timeoutMs = 8000): Promise<RawCaptureOutcome> {
  throw new Error("Raw button capture is not available in the HY 4.1 Flash driver");
}

export function hidUsageLabel(page: number, usage: number): string {
  if (page === 0x01) {
    if (usage === 0x02) return "Mouse";
    if (usage === 0x06) return "Keyboard";
    if (usage === 0x80) return "System control";
    return `Desktop 0x${usage.toString(16).padStart(2, "0")}`;
  }
  if (page === 0x0c) return "Consumer control";
  if (page === 0x09) return "Button";
  if (page >= 0xff00) {
    return `Vendor 0x${page.toString(16).toUpperCase()}`;
  }
  return `Usage 0x${page.toString(16)}:0x${usage.toString(16)}`;
}
