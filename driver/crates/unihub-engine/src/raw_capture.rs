//! One-shot Raw Input button capture used by the Input Lab diagnostics.

use std::ffi::c_void;
use std::mem::size_of;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use anyhow::{Result, anyhow};
use serde::Serialize;
use windows::Win32::Foundation::{HANDLE, HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Gdi::HBRUSH;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::{
    GetRawInputData, GetRawInputDeviceInfoW, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE, RAWINPUTHEADER,
    RID_INPUT, RIDEV_INPUTSINK, RIDEV_REMOVE, RIDI_DEVICENAME, RegisterRawInputDevices,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, HCURSOR, HICON,
    KillTimer, MSG, PostQuitMessage, RegisterClassW, SW_SHOWNOACTIVATE, SetTimer, ShowWindow,
    TranslateMessage, WM_INPUT, WM_TIMER, WNDCLASSW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
};
use windows::core::{PCWSTR, w};

#[derive(Debug, Clone, Serialize)]
pub struct RawCaptureOutcome {
    pub device: Option<String>,
    pub raw_buttons: u32,
    pub button_flags: u16,
    pub buttons: Vec<u16>,
    pub input_events: u64,
    pub timed_out: bool,
    pub elapsed_ms: u64,
}

struct CaptureState {
    start: Instant,
    arm_at: Instant,
    last_raw_buttons: u32,
    last_button_flags: u16,
    device: Option<String>,
    input_events: u64,
    result: Option<RawCaptureOutcome>,
}

static STATE: OnceLock<Mutex<Option<CaptureState>>> = OnceLock::new();
static BUSY: AtomicBool = AtomicBool::new(false);

fn buttons_from_raw(mask: u32) -> Vec<u16> {
    (0..32)
        .filter(|bit| mask & (1u32 << bit) != 0)
        .map(|bit| bit as u16 + 1)
        .collect()
}

fn buttons_from_flags(flags: u16) -> Vec<u16> {
    let mut buttons = Vec::new();
    if flags & 0x0001 != 0 {
        buttons.push(1);
    }
    if flags & 0x0004 != 0 {
        buttons.push(2);
    }
    if flags & 0x0010 != 0 {
        buttons.push(3);
    }
    if flags & 0x0040 != 0 {
        buttons.push(4);
    }
    if flags & 0x0100 != 0 {
        buttons.push(5);
    }
    buttons
}

unsafe fn raw_device_name(handle: HANDLE) -> Option<String> {
    let mut size = 0u32;
    let result = unsafe { GetRawInputDeviceInfoW(Some(handle), RIDI_DEVICENAME, None, &mut size) };
    if result == u32::MAX || size == 0 {
        return None;
    }
    let mut buffer = vec![0u16; size as usize + 1];
    let mut characters = buffer.len() as u32;
    let result = unsafe {
        GetRawInputDeviceInfoW(
            Some(handle),
            RIDI_DEVICENAME,
            Some(buffer.as_mut_ptr() as *mut c_void),
            &mut characters,
        )
    };
    if result == u32::MAX {
        return None;
    }
    let length = buffer
        .iter()
        .position(|character| *character == 0)
        .unwrap_or(buffer.len());
    Some(String::from_utf16_lossy(&buffer[..length]))
}

unsafe fn handle_raw_input(lparam: LPARAM) {
    let mut raw = RAWINPUT::default();
    let mut size = size_of::<RAWINPUT>() as u32;
    let copied = unsafe {
        GetRawInputData(
            HRAWINPUT(lparam.0 as *mut c_void),
            RID_INPUT,
            Some(&mut raw as *mut _ as *mut c_void),
            &mut size,
            size_of::<RAWINPUTHEADER>() as u32,
        )
    };
    // dwType 0 is RIM_TYPEMOUSE.
    if copied == u32::MAX || raw.header.dwType != 0 {
        return;
    }
    let mouse = unsafe { raw.data.mouse };
    let button_flags = unsafe { mouse.Anonymous.Anonymous.usButtonFlags };
    let raw_buttons = mouse.ulRawButtons;
    let now = Instant::now();
    let Some(slot) = STATE.get() else {
        return;
    };
    let Ok(mut guard) = slot.lock() else {
        return;
    };
    let Some(state) = guard.as_mut() else {
        return;
    };
    if state.result.is_some() {
        return;
    }
    state.input_events = state.input_events.saturating_add(1);

    if now < state.arm_at {
        state.last_raw_buttons = raw_buttons;
        state.last_button_flags = button_flags;
        if state.device.is_none() {
            state.device = unsafe { raw_device_name(raw.header.hDevice) };
        }
        return;
    }

    let standard_down = button_flags & (0x0001 | 0x0004 | 0x0010 | 0x0040 | 0x0100) != 0;
    if raw_buttons == 0 && !standard_down {
        state.last_raw_buttons = 0;
        state.last_button_flags = button_flags;
        return;
    }

    let buttons = if raw_buttons != 0 {
        buttons_from_raw(raw_buttons)
    } else {
        buttons_from_flags(button_flags)
    };
    if buttons.is_empty() {
        return;
    }
    state.last_raw_buttons = raw_buttons;
    state.last_button_flags = button_flags;
    if state.device.is_none() {
        state.device = unsafe { raw_device_name(raw.header.hDevice) };
    }
    state.result = Some(RawCaptureOutcome {
        device: state.device.clone(),
        raw_buttons,
        button_flags,
        buttons,
        input_events: state.input_events,
        timed_out: false,
        elapsed_ms: state.start.elapsed().as_millis() as u64,
    });
    drop(guard);
    unsafe { PostQuitMessage(0) };
}

unsafe extern "system" fn wndproc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match message {
        WM_INPUT => {
            unsafe { handle_raw_input(lparam) };
            LRESULT(0)
        }
        WM_TIMER => {
            if let Some(slot) = STATE.get() {
                if let Ok(mut guard) = slot.lock() {
                    if let Some(state) = guard.as_mut() {
                        if state.result.is_none() {
                            state.result = Some(RawCaptureOutcome {
                                device: state.device.clone(),
                                raw_buttons: state.last_raw_buttons,
                                button_flags: state.last_button_flags,
                                buttons: Vec::new(),
                                input_events: state.input_events,
                                timed_out: true,
                                elapsed_ms: state.start.elapsed().as_millis() as u64,
                            });
                        }
                    }
                }
            }
            unsafe { PostQuitMessage(0) };
            LRESULT(0)
        }
        _ => unsafe { DefWindowProcW(hwnd, message, wparam, lparam) },
    }
}

fn run_capture(timeout: Duration) -> Result<RawCaptureOutcome> {
    let start = Instant::now();
    let state = CaptureState {
        start,
        arm_at: start + Duration::from_millis(450),
        last_raw_buttons: 0,
        last_button_flags: 0,
        device: None,
        input_events: 0,
        result: None,
    };
    let slot = STATE.get_or_init(|| Mutex::new(None));
    if slot
        .lock()
        .map_err(|_| anyhow!("capture state lock failed"))?
        .replace(state)
        .is_some()
    {
        return Err(anyhow!("another HID capture is already running"));
    }

    let result = (|| -> Result<RawCaptureOutcome> {
        let hinstance = HINSTANCE(
            unsafe { GetModuleHandleW(None) }
                .map_err(|error| anyhow!("GetModuleHandleW: {error}"))?
                .0,
        );
        let class_name = w!("UniHubRawInputCapture");
        let window_class = WNDCLASSW {
            style: Default::default(),
            lpfnWndProc: Some(wndproc),
            cbClsExtra: 0,
            cbWndExtra: 0,
            hInstance: hinstance,
            hIcon: HICON::default(),
            hCursor: HCURSOR::default(),
            hbrBackground: HBRUSH::default(),
            lpszMenuName: PCWSTR::null(),
            lpszClassName: class_name,
        };
        unsafe { RegisterClassW(&window_class) };
        let hwnd = unsafe {
            CreateWindowExW(
                WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                class_name,
                w!("UniHub Raw Input Capture"),
                WS_POPUP,
                0,
                0,
                1,
                1,
                None,
                None,
                Some(hinstance),
                None,
            )
        }
        .map_err(|error| anyhow!("CreateWindowExW: {error}"))?;
        unsafe {
            let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        };

        let device = RAWINPUTDEVICE {
            usUsagePage: 0x01,
            usUsage: 0x02,
            dwFlags: RIDEV_INPUTSINK,
            hwndTarget: hwnd,
        };
        if let Err(error) =
            unsafe { RegisterRawInputDevices(&[device], size_of::<RAWINPUTDEVICE>() as u32) }
        {
            unsafe { DestroyWindow(hwnd) }.ok();
            return Err(anyhow!("RegisterRawInputDevices: {error}"));
        }

        let timer = unsafe {
            SetTimer(
                Some(hwnd),
                1,
                timeout.as_millis().min(u32::MAX as u128) as u32,
                None,
            )
        };
        if timer == 0 {
            let remove = RAWINPUTDEVICE {
                usUsagePage: 0x01,
                usUsage: 0x02,
                dwFlags: RIDEV_REMOVE,
                hwndTarget: HWND::default(),
            };
            unsafe { RegisterRawInputDevices(&[remove], size_of::<RAWINPUTDEVICE>() as u32) }.ok();
            unsafe { DestroyWindow(hwnd) }.ok();
            return Err(anyhow!("SetTimer failed"));
        }

        let mut message = MSG::default();
        loop {
            let status = unsafe { GetMessageW(&mut message, None, 0, 0) };
            if status.0 <= 0 {
                break;
            }
            unsafe {
                let _ = TranslateMessage(&message);
                DispatchMessageW(&message);
            }
        }

        unsafe { KillTimer(Some(hwnd), 1) }.ok();
        let remove = RAWINPUTDEVICE {
            usUsagePage: 0x01,
            usUsage: 0x02,
            dwFlags: RIDEV_REMOVE,
            hwndTarget: HWND::default(),
        };
        unsafe { RegisterRawInputDevices(&[remove], size_of::<RAWINPUTDEVICE>() as u32) }.ok();
        unsafe { DestroyWindow(hwnd) }.ok();

        let mut guard = slot
            .lock()
            .map_err(|_| anyhow!("capture state lock failed"))?;
        let result = guard
            .take()
            .and_then(|state| state.result)
            .unwrap_or(RawCaptureOutcome {
                device: None,
                raw_buttons: 0,
                button_flags: 0,
                buttons: Vec::new(),
                input_events: 0,
                timed_out: true,
                elapsed_ms: start.elapsed().as_millis() as u64,
            });
        Ok(result)
    })();

    if result.is_err() {
        if let Ok(mut guard) = slot.lock() {
            *guard = None;
        }
    }
    result
}

/// Runs a one-shot Raw Input capture on a dedicated thread. Raw Input can
/// observe the raw button mask even though Windows only maps five mouse buttons.
pub fn capture(timeout: Duration) -> Result<RawCaptureOutcome> {
    if BUSY.swap(true, Ordering::SeqCst) {
        return Err(anyhow!("a Raw Input capture is already running"));
    }
    let timeout = timeout
        .max(Duration::from_secs(1))
        .min(Duration::from_secs(15));
    let (sender, receiver) = mpsc::channel();
    std::thread::spawn(move || {
        let result = run_capture(timeout);
        BUSY.store(false, Ordering::SeqCst);
        let _ = sender.send(result);
    });
    match receiver.recv_timeout(timeout + Duration::from_secs(3)) {
        Ok(result) => result,
        Err(_) => {
            BUSY.store(false, Ordering::SeqCst);
            Err(anyhow!("Raw Input capture did not finish"))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_raw_button_mask() {
        assert_eq!(buttons_from_raw(0x0000_0001), vec![1]);
        assert_eq!(buttons_from_raw(0x0000_8005), vec![1, 3, 16]);
        assert_eq!(buttons_from_raw(0x0000_0020), vec![6]);
        assert!(buttons_from_raw(0).is_empty());
    }

    #[test]
    fn decodes_standard_button_flags() {
        assert_eq!(buttons_from_flags(0x0001), vec![1]);
        assert_eq!(buttons_from_flags(0x0004), vec![2]);
        assert_eq!(buttons_from_flags(0x0040 | 0x0100), vec![4, 5]);
        assert!(buttons_from_flags(0x0002).is_empty());
    }
}
