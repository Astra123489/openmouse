//! Resident driver runtime: engine, auto-detection, watchdog, IPC and config.

use serde_json::json;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use unihub_core::Config;
use unihub_engine::{Engine, foreground};
use unihub_hidpp::Mouse;
use windows::Win32::System::ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS};
use windows::Win32::System::Threading::{
    GetCurrentProcess, GetExitCodeThread, OpenThread, THREAD_QUERY_INFORMATION,
};
use windows::Win32::UI::WindowsAndMessaging::{PostThreadMessageW, WM_QUIT};

use crate::detect;
use crate::health::{HookHealth, WATCHDOG_INTERVAL_MS, WATCHDOG_REINSTALL_TARGET_MS};
use crate::ipc::{ClientMessage, PIPE_NAME, PROTOCOL_VERSION, ServerMessage};
use crate::ipc_win::IpcServer;
use crate::registry::Registry;
use crate::DetectedDevice;

const STILL_ACTIVE: u32 = 259;

pub struct DriverRuntime {
    registry: Arc<Registry>,
    engine: RwLock<Option<Arc<Engine>>>,
    devices: RwLock<Vec<DetectedDevice>>,
    config: RwLock<Config>,
    active_profile_id: RwLock<String>,
    profile_locked: AtomicBool,
    watchdog_restarts: AtomicU64,
    dropped_events: AtomicU64,
    started_at: Instant,
    ipc: RwLock<Arc<IpcServer>>,
    stop: Arc<AtomicBool>,
    /// Single shared HID++ handle. The button-spy thread and device commands
    /// take turns so HID++ responses are never consumed by the wrong reader.
    pub(crate) mouse: Mutex<Option<Mouse>>,
}

fn config_path() -> Option<std::path::PathBuf> {
    let local = std::env::var_os("LOCALAPPDATA")?;
    let dir = std::path::PathBuf::from(local).join("HY4Flash");
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("config.json"))
}

fn load_config() -> Config {
    config_path()
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|text| serde_json::from_str::<Config>(&text).ok())
        .unwrap_or_default()
}

fn save_config(config: &Config) {
    if let Some(path) = config_path() {
        if let Ok(text) = serde_json::to_string_pretty(config) {
            let _ = std::fs::write(path, text);
        }
    }
}

fn hook_thread_alive(thread_id: u32) -> bool {
    let Ok(handle) = (unsafe { OpenThread(THREAD_QUERY_INFORMATION, false, thread_id) }) else {
        return false;
    };
    let mut code = 0u32;
    let ok = unsafe { GetExitCodeThread(handle, &mut code) }.is_ok() && code == STILL_ACTIVE;
    unsafe {
        let _ = windows::Win32::Foundation::CloseHandle(handle);
    }
    ok
}

fn driver_rss_kb() -> Option<u64> {
    let mut counters = PROCESS_MEMORY_COUNTERS {
        cb: std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32,
        ..Default::default()
    };
    let ok = unsafe { GetProcessMemoryInfo(GetCurrentProcess(), &mut counters, counters.cb) }.is_ok();
    ok.then(|| (counters.WorkingSetSize / 1024) as u64)
}

impl DriverRuntime {
    pub fn start() -> anyhow::Result<Arc<Self>> {
        // Embed the registry at compile time so the installed driver never
        // depends on a build-machine path.
        let registry = Arc::new(Registry::from_toml_str(include_str!(
            "../registry/devices.toml"
        ))?);
        let config = load_config();
        let active_profile_id = config
            .profiles
            .first()
            .map(|p| p.id.clone())
            .unwrap_or_else(|| "desktop".into());

        let engine = Engine::start()?;
        engine.sync(&config, &active_profile_id);

        let runtime = Arc::new(Self {
            devices: RwLock::new(detect::detect(&registry)),
            registry,
            engine: RwLock::new(Some(Arc::new(engine))),
            config: RwLock::new(config),
            active_profile_id: RwLock::new(active_profile_id),
            profile_locked: AtomicBool::new(false),
            watchdog_restarts: AtomicU64::new(0),
            dropped_events: AtomicU64::new(0),
            started_at: Instant::now(),
            ipc: RwLock::new(IpcServer::start(Arc::new(|_| ServerMessage::Pong))),
            stop: Arc::new(AtomicBool::new(false)),
            mouse: Mutex::new(None),
        });

        // Replace the placeholder handler with one bound to this runtime.
        let weak = Arc::downgrade(&runtime);
        let ipc = IpcServer::start(Arc::new(move |msg| {
            weak.upgrade()
                .map(|rt| rt.handle_client(msg))
                .unwrap_or(ServerMessage::Error {
                    code: "driver_stopping".into(),
                    message: "driver is shutting down".into(),
                })
        }));
        if let Ok(mut guard) = runtime.ipc.write() {
            *guard = ipc;
        }

        // Hotplug detection.
        let weak = Arc::downgrade(&runtime);
        let _ = detect::watch_hotplug(move || {
            if let Some(rt) = weak.upgrade() {
                rt.refresh_devices();
            }
        });

        // Watchdog: verify hook thread every second, reinstall if lost.
        let weak = Arc::downgrade(&runtime);
        let _ = std::thread::Builder::new()
            .name("hy4-watchdog".into())
            .spawn(move || {
                while let Some(rt) = weak.upgrade() {
                    if rt.stop.load(Ordering::Relaxed) {
                        break;
                    }
                    rt.watchdog_tick();
                    std::thread::sleep(Duration::from_millis(WATCHDOG_INTERVAL_MS));
                }
            });

        // Foreground profile auto-switch (read-only window polling).
        let weak = Arc::downgrade(&runtime);
        let _ = std::thread::Builder::new()
            .name("hy4-foreground".into())
            .spawn(move || {
                let mut last: Option<String> = None;
                while let Some(rt) = weak.upgrade() {
                    if rt.stop.load(Ordering::Relaxed) {
                        break;
                    }
                    if let Some(app) = foreground::current() {
                        let key = format!("{}:{}", app.process_id, app.process_path);
                        if last.as_deref() != Some(key.as_str()) {
                            last = Some(key);
                            let config = rt.config.read().ok().map(|g| g.clone());
                            if let Some(config) = config {
                                let binding = config.applications.iter().find(|entry| {
                                    !entry.process.is_empty()
                                        && (app
                                            .process_path
                                            .to_lowercase()
                                            .ends_with(&entry.process.to_lowercase())
                                            || app
                                                .process_name
                                                .eq_ignore_ascii_case(&entry.process))
                                });
                                if let Some(engine) = rt.current_engine() {
                                    engine.set_foreground_native_controls(
                                        &binding
                                            .map(|entry| entry.native_controls.clone())
                                            .unwrap_or_default(),
                                    );
                                }
                                if !rt.profile_locked.load(Ordering::Relaxed) {
                                    if let Some(profile_id) =
                                        binding.map(|b| b.active_profile_id.clone())
                                    {
                                        rt.set_active_profile(&profile_id);
                                    }
                                }
                            }
                        }
                    }
                    std::thread::sleep(Duration::from_millis(500));
                }
            });

        // HID++ button spy for the G502 HERO's firmware-only buttons.
        crate::spy::spawn(&runtime);

        // Resident tray icon (message-only window, opens the config window on click).
        crate::tray::spawn();

        eprintln!(
            "[hy4flash] driver ready | pipe={PIPE_NAME} | registry={} vendors / {} filters | {} devices",
            runtime.registry.vendor_count(),
            runtime.registry.filter_count(),
            runtime.devices.read().map(|d| d.len()).unwrap_or(0)
        );
        Ok(runtime)
    }

    fn ipc(&self) -> Arc<IpcServer> {
        self.ipc
            .read()
            .ok()
            .map(|g| g.clone())
            .unwrap_or_else(|| IpcServer::start(Arc::new(|_| ServerMessage::Pong)))
    }

    /// The engine currently owning the hooks, if any (the watchdog replaces it
    /// when the hook thread is lost).
    pub(crate) fn current_engine(&self) -> Option<Arc<Engine>> {
        self.engine.read().ok().and_then(|engine| engine.clone())
    }

    pub(crate) fn stopping(&self) -> bool {
        self.stop.load(Ordering::Relaxed)
    }

    pub fn refresh_devices(&self) {
        let devices = detect::detect(&self.registry);
        if let Ok(mut guard) = self.devices.write() {
            if *guard == devices {
                return;
            }
            *guard = devices.clone();
        }
        self.ipc().broadcast(&ServerMessage::DevicesChanged { devices });
    }

    pub fn health(&self) -> HookHealth {
        let engine = self.engine.read().ok().and_then(|e| e.clone());
        let (hook_installed, hook_thread_alive, callback_p99_us, callback_max_us) = match engine.as_ref() {
            Some(e) => {
                let telemetry = e.hook_telemetry();
                (
                    true,
                    hook_thread_alive(e.thread_id()),
                    telemetry.callback_p99_us,
                    telemetry.callback_max_us,
                )
            }
            None => (false, false, None, None),
        };
        let (rebind_active, game_mode_active) = engine
            .as_ref()
            .map(|e| {
                let status = e.status();
                (status.rebind_active, status.foreground_passthrough)
            })
            .unwrap_or((false, false));
        HookHealth {
            hook_installed,
            hook_thread_alive,
            callback_p99_us,
            callback_max_us,
            dropped_events: self.dropped_events.load(Ordering::Relaxed),
            watchdog_restarts: self.watchdog_restarts.load(Ordering::Relaxed),
            uptime_sec: self.started_at.elapsed().as_secs(),
            driver_rss_kb: driver_rss_kb(),
            last_hook_lost_at: None,
            rebind_active,
            game_mode_active,
        }
    }

    fn watchdog_tick(&self) {
        let alive = self
            .engine
            .read()
            .ok()
            .and_then(|e| e.clone())
            .is_some_and(|e| hook_thread_alive(e.thread_id()));
        if !alive {
            let started = Instant::now();
            if let Ok(mut guard) = self.engine.write() {
                *guard = None;
            }
            if let Ok(engine) = Engine::start() {
                let config = self.config.read().ok().map(|g| g.clone()).unwrap_or_default();
                let active = self.active_profile_id.read().ok().map(|g| g.clone()).unwrap_or_default();
                engine.sync(&config, &active);
                if let Ok(mut guard) = self.engine.write() {
                    *guard = Some(Arc::new(engine));
                }
                self.watchdog_restarts.fetch_add(1, Ordering::Relaxed);
                eprintln!(
                    "[hy4flash] watchdog reinstalled hooks in {} ms",
                    started.elapsed().as_millis()
                );
            } else {
                self.dropped_events.fetch_add(1, Ordering::Relaxed);
            }
        }
        self.ipc().broadcast(&ServerMessage::HookHealth {
            health: self.health(),
        });
    }

    pub fn set_active_profile(&self, profile_id: &str) {
        let config = self.config.read().ok().map(|g| g.clone());
        let valid = config
            .as_ref()
            .is_some_and(|c| c.profiles.iter().any(|p| p.id == profile_id));
        if !valid {
            return;
        }
        if let Ok(mut guard) = self.active_profile_id.write() {
            if *guard == profile_id {
                return;
            }
            *guard = profile_id.to_string();
        }
        if let (Some(config), Some(engine)) = (config, self.engine.read().ok().and_then(|e| e.clone()))
        {
            engine.sync(&config, profile_id);
        }
        self.ipc().broadcast(&ServerMessage::State {
            devices: self.devices.read().map(|d| d.clone()).unwrap_or_default(),
            active_profile_id: Some(profile_id.to_string()),
            health: self.health(),
        });
    }

    fn handle_client(&self, msg: ClientMessage) -> ServerMessage {
        match msg {
            ClientMessage::Hello { protocol_version } => ServerMessage::Hello {
                protocol_version,
                driver_version: env!("CARGO_PKG_VERSION").to_string(),
                registry_version: self.registry.meta.source_version.clone(),
            },
            ClientMessage::GetState => ServerMessage::State {
                devices: self.devices.read().map(|d| d.clone()).unwrap_or_default(),
                active_profile_id: self.active_profile_id.read().ok().map(|g| g.clone()),
                health: self.health(),
            },
            ClientMessage::GetConfig => ServerMessage::Config {
                config: self.config_json(),
            },
            ClientMessage::SelectProfile { profile_id, .. } => {
                self.set_active_profile(&profile_id);
                ServerMessage::State {
                    devices: self.devices.read().map(|d| d.clone()).unwrap_or_default(),
                    active_profile_id: Some(profile_id),
                    health: self.health(),
                }
            }
            ClientMessage::SetSuspended { suspended } => {
                if let Some(engine) = self.engine.read().ok().and_then(|e| e.clone()) {
                    engine.set_suspended(suspended);
                }
                ServerMessage::HookHealth {
                    health: self.health(),
                }
            }
            ClientMessage::StartRebindMode => {
                if let Some(engine) = self.engine.read().ok().and_then(|e| e.clone()) {
                    engine.start_rebind_mode(std::time::Duration::from_secs(
                        unihub_engine::REBIND_MODE_SECS,
                    ));
                }
                ServerMessage::HookHealth {
                    health: self.health(),
                }
            }
            ClientMessage::UpdateConfig { config } => match serde_json::from_value::<Config>(config) {
                Ok(parsed) => {
                    save_config(&parsed);
                    let active = self.active_profile_id.read().ok().map(|g| g.clone()).unwrap_or_default();
                    if let Some(engine) = self.engine.read().ok().and_then(|e| e.clone()) {
                        engine.sync(&parsed, &active);
                    }
                    if let Ok(mut guard) = self.config.write() {
                        *guard = parsed;
                    }
                    ServerMessage::State {
                        devices: self.devices.read().map(|d| d.clone()).unwrap_or_default(),
                        active_profile_id: Some(active),
                        health: self.health(),
                    }
                }
                Err(error) => ServerMessage::Error {
                    code: "invalid_config".into(),
                    message: error.to_string(),
                },
            },
            ClientMessage::SetProfileLocked { locked } => {
                self.profile_locked.store(locked, Ordering::Relaxed);
                ServerMessage::HookHealth {
                    health: self.health(),
                }
            }
            ClientMessage::DeviceCommand {
                device_id,
                command,
                value,
            } => {
                let device = self
                    .devices
                    .read()
                    .ok()
                    .and_then(|devices| devices.iter().find(|d| d.id.0 == device_id).cloned());
                let data = match device {
                    Some(device) => {
                        match crate::backends::execute(&device, &command, &value, &self.mouse) {
                            Ok(data) => data,
                            Err(error) => json!({ "error": error }),
                        }
                    }
                    None => json!({ "error": "device_not_found" }),
                };
                ServerMessage::DeviceResult {
                    device_id,
                    command,
                    data,
                }
            }
            ClientMessage::SimulateHookLoss => {
                if std::env::var_os("HY4FLASH_TEST_HOOK_LOSS").is_none() {
                    return ServerMessage::Error {
                        code: "test_only".into(),
                        message: "hook loss simulation requires HY4FLASH_TEST_HOOK_LOSS=1".into(),
                    };
                }
                if let Some(engine) = self.engine.read().ok().and_then(|e| e.clone()) {
                    unsafe {
                        let _ = PostThreadMessageW(
                            engine.thread_id(),
                            WM_QUIT,
                            Default::default(),
                            Default::default(),
                        );
                    }
                }
                ServerMessage::HookHealth {
                    health: self.health(),
                }
            }
            ClientMessage::Ping => ServerMessage::Pong,
        }
    }

    pub fn config_json(&self) -> serde_json::Value {
        self.config
            .read()
            .ok()
            .and_then(|c| serde_json::to_value(c.clone()).ok())
            .unwrap_or(serde_json::Value::Null)
    }

    pub fn config(&self) -> Config {
        self.config.read().ok().map(|g| g.clone()).unwrap_or_default()
    }

    pub fn stop(&self) {
        self.stop.store(true, Ordering::Relaxed);
        self.ipc().stop();
        if let Some(engine) = self.engine.read().ok().and_then(|e| e.clone()) {
            engine.set_suspended(true);
        }
    }
}

const _: (&str, u32, u64) = (PIPE_NAME, PROTOCOL_VERSION, WATCHDOG_REINSTALL_TARGET_MS);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dead_thread_is_detected_by_watchdog() {
        assert!(!hook_thread_alive(0xFFFF_FFFE));
        let current_tid = unsafe { windows::Win32::System::Threading::GetCurrentThreadId() };
        assert!(hook_thread_alive(current_tid));
    }

    #[test]
    fn health_reports_unhealthy_without_engine() {
        let health = HookHealth::default();
        assert!(!health.is_healthy());
    }
}
