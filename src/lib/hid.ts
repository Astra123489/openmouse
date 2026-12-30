import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./hardware";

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

export async function loadHidInventory(): Promise<HidDeviceInfo[]> {
  if (!isTauri) throw new Error("HID inventory requires the desktop app.");
  return invoke<HidDeviceInfo[]>("hid_inventory");
}

export async function captureRawButton(timeoutMs = 8000): Promise<RawCaptureOutcome> {
  if (!isTauri) throw new Error("Button capture requires the desktop app.");
  return invoke<RawCaptureOutcome>("capture_raw_button", { timeoutMs });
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
