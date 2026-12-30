use std::collections::HashSet;

use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM};
use windows::Win32::System::Threading::{
    OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetForegroundWindow, GetWindowTextLengthW, GetWindowTextW,
    GetWindowThreadProcessId, IsWindowVisible,
};
use windows::core::{BOOL, PWSTR};

const MAX_RUNNING_APPS: usize = 200;
const SYSTEM_HOSTS: &[&str] = &[
    "applicationframehost.exe",
    "shellexperiencehost.exe",
    "searchhost.exe",
    "startmenuexperiencehost.exe",
    "textinputhost.exe",
];

fn is_system_host(process_name: &str) -> bool {
    SYSTEM_HOSTS
        .iter()
        .any(|host| process_name.eq_ignore_ascii_case(host))
}

fn is_desktop_shell(process_name: &str, window_title: &str) -> bool {
    process_name.eq_ignore_ascii_case("explorer.exe")
        && window_title.eq_ignore_ascii_case("Program Manager")
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ForegroundApp {
    pub process_id: u32,
    pub process_path: String,
    pub process_name: String,
    pub window_title: String,
}

pub fn current() -> Option<ForegroundApp> {
    unsafe {
        let window = GetForegroundWindow();
        if window.0.is_null() {
            return None;
        }
        app_for_window(window)
    }
}

pub fn running() -> Vec<ForegroundApp> {
    let mut apps: Vec<ForegroundApp> = Vec::new();
    unsafe {
        let _ = EnumWindows(
            Some(collect_window),
            LPARAM(&mut apps as *mut Vec<ForegroundApp> as isize),
        );
    }

    apps.sort_by(|left, right| {
        left.process_name
            .to_ascii_lowercase()
            .cmp(&right.process_name.to_ascii_lowercase())
            .then_with(|| left.window_title.cmp(&right.window_title))
    });
    let mut seen = HashSet::new();
    apps.retain(|app| seen.insert(app.process_id));
    apps.truncate(MAX_RUNNING_APPS);
    apps
}

unsafe extern "system" fn collect_window(window: HWND, lparam: LPARAM) -> BOOL {
    if unsafe { IsWindowVisible(window).as_bool() } {
        if let Some(app) = app_for_window(window) {
            if app.process_id != std::process::id()
                && !app.window_title.is_empty()
                && !is_system_host(&app.process_name)
                && !is_desktop_shell(&app.process_name, &app.window_title)
            {
                let apps = unsafe { &mut *(lparam.0 as *mut Vec<ForegroundApp>) };
                apps.push(app);
            }
        }
    }
    BOOL(1)
}

fn app_for_window(window: HWND) -> Option<ForegroundApp> {
    unsafe {
        let mut pid = 0u32;
        GetWindowThreadProcessId(window, Some(&mut pid));
        if pid == 0 {
            return None;
        }

        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buffer = vec![0u16; 32_768];
        let mut size = buffer.len() as u32;
        let path = QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_WIN32,
            PWSTR(buffer.as_mut_ptr()),
            &mut size,
        );
        let _ = CloseHandle(process);
        path.ok()?;

        let process_path = String::from_utf16_lossy(&buffer[..size as usize]);
        let process_name = process_path
            .rsplit(['\\', '/'])
            .next()
            .unwrap_or(&process_path)
            .to_string();

        let title_length = GetWindowTextLengthW(window).max(0) as usize;
        let mut title = vec![0u16; title_length + 1];
        let copied = GetWindowTextW(window, &mut title).max(0) as usize;
        let window_title = String::from_utf16_lossy(&title[..copied]);

        Some(ForegroundApp {
            process_id: pid,
            process_path,
            process_name,
            window_title,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "requires an interactive Windows desktop"]
    fn reports_the_foreground_window() {
        let app = current().expect("a foreground window");
        eprintln!("foreground: {app:?}");
        assert!(!app.process_name.is_empty());
    }

    #[test]
    fn filters_system_host_processes() {
        assert!(is_system_host("ApplicationFrameHost.exe"));
        assert!(!is_system_host("notepad.exe"));
        assert!(is_desktop_shell("explorer.exe", "Program Manager"));
        assert!(!is_desktop_shell("explorer.exe", "Downloads"));
    }

    #[test]
    #[ignore = "requires an interactive Windows desktop"]
    fn lists_visible_window_processes() {
        let apps = running();
        eprintln!("running: {} apps", apps.len());
        for app in &apps {
            eprintln!("  {} | {}", app.process_name, app.window_title);
        }
        assert!(!apps.is_empty());
        assert!(apps.iter().all(|app| !app.window_title.is_empty()));

        let unique: HashSet<_> = apps.iter().map(|app| app.process_id).collect();
        assert_eq!(unique.len(), apps.len());
    }
}
