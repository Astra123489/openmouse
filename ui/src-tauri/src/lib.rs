//! On-demand HY 4.1 Flash config window.
//!
//! Strict destroy-on-close: no tray icon, no `prevent_close`, no `window.hide()`.
//! Closing the window terminates this process and destroys WebView2 completely;
//! the resident `hy4flash-driver` owns the tray and all input/device state.

use std::io::{BufRead, BufReader, Write};
use std::process::Command;

use tauri::{Manager, command};

const PIPE_NAME: &str = r"\\.\pipe\hy4flash";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[command]
fn driver_request(message: String) -> Result<String, String> {
    let mut file = std::fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(PIPE_NAME)
        .map_err(|e| format!("driver_not_running: {e}"))?;
    let line = message.trim_end_matches('\n');
    file.write_all(format!("{line}\n").as_bytes())
        .map_err(|e| format!("pipe_write_failed: {e}"))?;
    file.flush()
        .map_err(|e| format!("pipe_flush_failed: {e}"))?;
    let mut reader = BufReader::new(file);
    let mut response = String::new();
    reader
        .read_line(&mut response)
        .map_err(|e| format!("pipe_read_failed: {e}"))?;
    Ok(response.trim().to_string())
}

#[command]
fn driver_running() -> bool {
    std::fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(PIPE_NAME)
        .is_ok()
}

fn find_driver_exe(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    let mut candidates = vec![
        dir.join("hy4flash-driver.exe"),
        dir.join("resources").join("hy4flash-driver.exe"),
    ];
    if let Ok(resources) = app.path().resource_dir() {
        candidates.push(resources.join("hy4flash-driver.exe"));
        candidates.push(resources.join("resources").join("hy4flash-driver.exe"));
    }
    candidates.push(dir.join("../../../driver/target/release/hy4flash-driver.exe"));
    candidates.into_iter().find(|p| p.is_file())
}

#[command]
fn launch_driver(app: tauri::AppHandle) -> Result<String, String> {
    if driver_running() {
        return Ok("already_running".into());
    }
    let path = find_driver_exe(&app).ok_or("driver_executable_not_found")?;
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let mut cmd = Command::new(&path);
        cmd.creation_flags(CREATE_NO_WINDOW);
        cmd.spawn()
            .map_err(|e| format!("launch_failed: {e}"))?;
    }
    #[cfg(not(windows))]
    {
        Command::new(&path)
            .spawn()
            .map_err(|e| format!("launch_failed: {e}"))?;
    }
    Ok(path.display().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            driver_request,
            driver_running,
            launch_driver
        ])
        .run(tauri::generate_context!())
        .expect("failed to start HY 4.1 Flash config window");
}
