//! Resident tray icon for Kestrel.
//!
//! Uses a message-only window (never focusable, no visible driver window) and
//! loads the same transparent Kestrel icon as the taskbar/installer. Clicking
//! the tray icon launches the on-demand config window if it is not already
//! running; the driver itself never takes foreground.

use std::os::windows::ffi::OsStrExt;
use std::thread;

use windows::core::PCWSTR;
use windows::Win32::Foundation::{CloseHandle, HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Gdi::HBRUSH;
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{CreateProcessW, PROCESS_INFORMATION, STARTUPINFOW};
use windows::Win32::UI::Shell::{
    NIF_ICON, NIF_MESSAGE, NIF_TIP, NIM_ADD, NIM_DELETE, NOTIFYICONDATAW, Shell_NotifyIconW,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CS_HREDRAW, CS_VREDRAW, CreateWindowExW, DefWindowProcW, DestroyIcon, DestroyWindow,
    DispatchMessageW, GetMessageW, HCURSOR, HICON, HWND_MESSAGE, IMAGE_ICON, LR_LOADFROMFILE,
    LoadImageW, PostQuitMessage, RegisterClassW, WM_DESTROY, WM_LBUTTONDBLCLK, WM_LBUTTONUP, WM_USER,
    WNDCLASSW,
};

const WM_TRAYICON: u32 = WM_USER + 1;
const UI_EXE: &str = "hy4flash-ui.exe";
const ICON_BYTES: &[u8] = include_bytes!("../../ui/src-tauri/icons/tray.ico");

fn to_wide(value: &str) -> Vec<u16> {
    std::ffi::OsStr::new(value)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect()
}

unsafe extern "system" fn tray_proc(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    if message == WM_TRAYICON {
        match lparam.0 as u32 {
            WM_LBUTTONUP | WM_LBUTTONDBLCLK => launch_config(),
            _ => {}
        }
        return LRESULT(0);
    }
    if message == WM_DESTROY {
        unsafe { PostQuitMessage(0) };
        return LRESULT(0);
    }
    unsafe { DefWindowProcW(window, message, wparam, lparam) }
}

fn config_ui_running() -> bool {
    unsafe {
        let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
            return false;
        };
        let mut entry = PROCESSENTRY32W {
            dwSize: size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        let mut running = false;
        if Process32FirstW(snapshot, &mut entry).is_ok() {
            loop {
                let name = String::from_utf16_lossy(&entry.szExeFile)
                    .trim_end_matches('\0')
                    .to_ascii_lowercase();
                if name == UI_EXE {
                    running = true;
                    break;
                }
                if Process32NextW(snapshot, &mut entry).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snapshot);
        running
    }
}

fn launch_config() {
    if config_ui_running() {
        return;
    }
    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    let Some(dir) = exe.parent() else {
        return;
    };
    let ui = dir.join(UI_EXE);
    if !ui.exists() {
        return;
    }
    let mut command = to_wide(&ui.to_string_lossy());
    let dir_wide = to_wide(&dir.to_string_lossy());
    let startup = STARTUPINFOW {
        cb: size_of::<STARTUPINFOW>() as u32,
        ..Default::default()
    };
    let mut process = PROCESS_INFORMATION::default();
    unsafe {
        let _ = CreateProcessW(
            PCWSTR(command.as_mut_ptr()),
            None,
            None,
            None,
            false,
            Default::default(),
            None,
            PCWSTR(dir_wide.as_ptr()),
            &startup,
            &mut process,
        );
        let _ = CloseHandle(process.hThread);
        let _ = CloseHandle(process.hProcess);
    }
}

/// Loads the embedded ICO from a temp file (Windows keeps the icon handle
/// after the file is removed), then registers the tray icon and pumps its
/// message-only window until the driver exits.
pub fn spawn() {
    if thread::Builder::new().name("hy4-tray".into()).spawn(tray_main).is_err() {
        eprintln!("[hy4flash] tray icon could not start");
    }
}

fn tray_main() {
    let class_name = to_wide("KestrelTrayClass");
    let tip = to_wide("Kestrel");
    // Unique filename per icon build so Windows' icon cache never serves a
    // stale tray icon from an earlier version.
    let mut hash: u32 = 2166136261;
    for byte in ICON_BYTES {
        hash = (hash ^ *byte as u32).wrapping_mul(16777619);
    }
    let temp = std::env::temp_dir().join(format!("kestrel-tray-{hash:08x}.ico"));
    let _ = std::fs::remove_file(std::env::temp_dir().join("kestrel-tray.ico"));
    if std::fs::write(&temp, ICON_BYTES).is_err() {
        return;
    }
    let icon_path = to_wide(&temp.to_string_lossy());
    let icon = unsafe {
        let Ok(handle) = LoadImageW(
            None,
            PCWSTR(icon_path.as_ptr()),
            IMAGE_ICON,
            48,
            48,
            LR_LOADFROMFILE,
        ) else {
            return;
        };
        HICON(handle.0)
    };
    let _ = std::fs::remove_file(&temp);

    let class = unsafe {
        let wc = WNDCLASSW {
            style: CS_HREDRAW | CS_VREDRAW,
            lpfnWndProc: Some(tray_proc),
            cbClsExtra: 0,
            cbWndExtra: 0,
            hInstance: HINSTANCE::default(),
            hIcon: icon,
            hCursor: HCURSOR::default(),
            hbrBackground: HBRUSH::default(),
            lpszMenuName: PCWSTR::null(),
            lpszClassName: PCWSTR(class_name.as_ptr()),
        };
        RegisterClassW(&wc)
    };
    if class == 0 {
        let _ = unsafe { DestroyIcon(icon) };
        return;
    }
    let Ok(window) = (unsafe {
        CreateWindowExW(
            Default::default(),
            PCWSTR(class_name.as_ptr()),
            PCWSTR(tip.as_ptr()),
            Default::default(),
            0,
            0,
            0,
            0,
            Some(HWND_MESSAGE),
            None,
            Some(HINSTANCE::default()),
            None,
        )
    }) else {
        let _ = unsafe { DestroyIcon(icon) };
        return;
    };

    let mut nid = NOTIFYICONDATAW {
        cbSize: size_of::<NOTIFYICONDATAW>() as u32,
        hWnd: window,
        uID: 1,
        uFlags: NIF_ICON | NIF_MESSAGE | NIF_TIP,
        uCallbackMessage: WM_TRAYICON,
        hIcon: icon,
        ..Default::default()
    };
    for (slot, unit) in nid.szTip.iter_mut().zip(tip.iter()) {
        *slot = *unit;
    }
    let added = unsafe { Shell_NotifyIconW(NIM_ADD, &nid).as_bool() };
    if added {
        eprintln!("[hy4flash] tray icon ready");
        let mut message = Default::default();
        loop {
            let ret = unsafe { GetMessageW(&mut message, None, 0, 0) };
            if !ret.as_bool() || ret.0 <= 0 {
                break;
            }
            unsafe { DispatchMessageW(&message) };
        }
        let _ = unsafe { Shell_NotifyIconW(NIM_DELETE, &nid) };
    }
    unsafe {
        let _ = DestroyWindow(window);
        let _ = DestroyIcon(icon);
    }
}
