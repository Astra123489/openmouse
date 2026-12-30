//! HY 4.1 Flash resident driver.
//!
//! Single small native process: input hooks, HID auto-detection, profile/macro
//! engine, watchdog and named-pipe IPC. No WebView2, no Node, no Python.
//! Never calls SetForegroundWindow; config UI is launched separately and
//! destroyed on close.

use hy4flash_driver::runtime::DriverRuntime;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _runtime = DriverRuntime::start()?;
    eprintln!("[hy4flash] running; terminate the process to stop");
    loop {
        std::thread::park();
    }
}
