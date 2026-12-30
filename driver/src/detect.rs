//! HID auto-detection and hotplug monitoring.
//!
//! No Chromium WebHID picker, no manual device selection, no mouse artwork.

use std::sync::Arc;

use hidapi::HidApi;
use windows::Win32::Foundation::{HINSTANCE, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DBT_DEVICEREMOVECOMPLETE, DBT_DEVICEARRIVAL, DispatchMessageW, GetMessageW,
    HWND_MESSAGE, MSG, RegisterClassW, TranslateMessage, WM_DEVICECHANGE, WNDCLASSW,
};

use crate::registry::Registry;
use crate::{
    ButtonInfo, Capabilities, Connection, DetectedDevice, DeviceId, SupportLevel,
};

fn hex4(v: u16) -> String {
    format!("{v:04x}")
}

/// Enumerate HID devices and match them against the generated OpenMouse registry.
pub fn detect(registry: &Registry) -> Vec<DetectedDevice> {
    let Ok(api) = HidApi::new() else {
        return Vec::new();
    };

    let mut devices: Vec<DetectedDevice> = Vec::new();
    let mut seen: std::collections::HashSet<DeviceId> = std::collections::HashSet::new();

    for info in api.device_list() {
        let vid = info.vendor_id();
        let pid = info.product_id();
        let usage_page = info.usage_page() as u16;
        let usage = info.usage() as u16;
        let matched = registry.lookup(vid, pid, usage_page, usage);

        let Some(filter) = matched else {
            continue;
        };
        let serial = info.serial_number().unwrap_or("").to_string();
        let product = info
            .product_string()
            .filter(|s| !s.trim().is_empty())
            .map(ToString::to_string);
        let manufacturer = info
            .manufacturer_string()
            .filter(|s| !s.trim().is_empty())
            .map(ToString::to_string);

        let suffix = if serial.is_empty() {
            "receiver".to_string()
        } else {
            serial.chars().take(12).collect()
        };
        let id = DeviceId(format!("{}:{}:{}", hex4(vid), hex4(pid), suffix));
        if !seen.insert(id.clone()) {
            continue;
        }

        let name = product
            .clone()
            .or_else(|| manufacturer.clone())
            .unwrap_or_else(|| format!("HID {:04x}:{:04x}", vid, pid));
        let vendor = manufacturer.unwrap_or_else(|| "Unknown".to_string());
        let connection = if product
            .as_deref()
            .is_some_and(|p| p.to_lowercase().contains("bluetooth"))
        {
            Connection::Bluetooth
        } else if usage_page == 0x0001 || info.interface_number() >= 0 {
            Connection::Usb
        } else {
            Connection::Receiver2_4G
        };

        let capabilities = Capabilities {
            dpi: true,
            polling_rate: true,
            lighting: false,
            button_remap: true,
            macros: true,
            onboard_profiles: false,
            battery: false,
        };

        let buttons = standard_buttons();

        devices.push(DetectedDevice {
            id,
            name,
            vendor,
            vid,
            pid,
            usage_page: filter.usage_page,
            usage: filter.usage,
            connection,
            support: SupportLevel::Experimental,
            capabilities,
            buttons,
            battery: None,
        });
    }

    devices
}

fn standard_buttons() -> Vec<ButtonInfo> {
    let entries = [
        ("mouse.left", "Left", "primary"),
        ("mouse.right", "Right", "primary"),
        ("mouse.middle", "Middle", "primary"),
        ("mouse.back", "Back", "side"),
        ("mouse.forward", "Forward", "side"),
        ("wheel.up", "Wheel up", "wheel"),
        ("wheel.down", "Wheel down", "wheel"),
        ("wheel.left", "Tilt left", "wheel"),
        ("wheel.right", "Tilt right", "wheel"),
    ];
    entries
        .into_iter()
        .map(|(id, label, group)| ButtonInfo {
            id: id.to_string(),
            label: label.to_string(),
            group: group.to_string(),
            supported: true,
        })
        .collect()
}

/// Spawns a message-only window that receives WM_DEVICECHANGE and invokes
/// `on_change` on plug/unplug. Runs on its own thread; never steals focus.
pub fn watch_hotplug<F>(on_change: F) -> std::io::Result<()>
where
    F: Fn() + Send + Sync + 'static,
{
    let callback: Arc<dyn Fn() + Send + Sync> = Arc::new(on_change);

    std::thread::Builder::new()
        .name("hy4-hotplug".into())
        .spawn(move || {
            unsafe extern "system" fn wnd_proc(
                hwnd: windows::Win32::Foundation::HWND,
                msg: u32,
                wparam: WPARAM,
                lparam: LPARAM,
            ) -> LRESULT {
                if msg == WM_DEVICECHANGE
                    && matches!(wparam.0 as u32, DBT_DEVICEARRIVAL | DBT_DEVICEREMOVECOMPLETE)
                {
                    if let Some(cb) = HOOK_CALLBACK.get() {
                        cb();
                    }
                }
                unsafe {
                    windows::Win32::UI::WindowsAndMessaging::DefWindowProcW(
                        hwnd, msg, wparam, lparam,
                    )
                }
            }

            static HOOK_CALLBACK: std::sync::OnceLock<Arc<dyn Fn() + Send + Sync>> =
                std::sync::OnceLock::new();
            let _ = HOOK_CALLBACK.set(callback);

            let hmodule = unsafe { GetModuleHandleW(None) }.unwrap_or_default();
            let class_name = windows::core::w!("HY4FlashHotplug");
            let wc = WNDCLASSW {
                hInstance: HINSTANCE(hmodule.0),
                lpszClassName: class_name,
                lpfnWndProc: Some(wnd_proc),
                ..Default::default()
            };
            unsafe { RegisterClassW(&wc) };

            let hwnd = unsafe {
                CreateWindowExW(
                    Default::default(),
                    class_name,
                    None,
                    Default::default(),
                    0,
                    0,
                    0,
                    0,
                    Some(HWND_MESSAGE),
                    None,
                    Some(HINSTANCE(hmodule.0)),
                    None,
                )
            };
            if hwnd.is_err() {
                return;
            }

            let mut message = MSG::default();
            while unsafe { GetMessageW(&mut message, None, 0, 0) }.0 > 0 {
                unsafe {
                    let _ = TranslateMessage(&message);
                    DispatchMessageW(&message);
                }
            }
        })?;
    Ok(())
}
