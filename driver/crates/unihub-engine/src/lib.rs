pub mod foreground;
pub mod hid;
mod hook;
pub mod icons;
mod input;
pub mod raw_capture;
pub mod scripts;
pub mod telemetry;
mod wheel;
mod worker;

use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, RwLock};
use std::thread;
use std::time::{Duration, Instant};

use anyhow::{Result, bail};
use serde::Serialize;
use unihub_core::{Action, Config, Macro, Script, WheelSettings};
use windows::Win32::UI::WindowsAndMessaging::{PostThreadMessageW, WM_QUIT};

use crate::scripts::ScriptRuntime;

pub(crate) struct Rules {
    default_layer: HashMap<String, Arc<Action>>,
    shift_layer: HashMap<String, Arc<Action>>,
}

impl Rules {
    pub(crate) fn lookup(&self, control: &str, shift_active: bool) -> Option<Arc<Action>> {
        if shift_active {
            if let Some(action) = self.shift_layer.get(control) {
                return Some(action.clone());
            }
        }
        self.default_layer.get(control).cloned()
    }

    pub(crate) fn default_action(&self, control: &str) -> Option<Arc<Action>> {
        self.default_layer.get(control).cloned()
    }
}

impl Default for Rules {
    fn default() -> Self {
        Self {
            default_layer: HashMap::new(),
            shift_layer: HashMap::new(),
        }
    }
}

#[derive(Default)]
pub(crate) struct PressState {
    pressed: HashSet<&'static str>,
    shift_buttons: HashSet<&'static str>,
    actions: HashMap<&'static str, Arc<Action>>,
}

pub(crate) enum Job {
    Down {
        control: &'static str,
        action: Arc<Action>,
    },
    Up {
        control: &'static str,
        action: Option<Arc<Action>>,
    },
    Wheel {
        action: Arc<Action>,
    },
    ReleaseAll,
}

#[derive(Debug, Clone, PartialEq)]
pub enum EngineEvent {
    Action(Action),
    Release(Action),
    ScriptStarted { name: String },
    WheelOpened(wheel::WheelView),
    WheelChanged(wheel::WheelView),
    WheelClosed,
}

pub use wheel::WheelView;

#[derive(Debug, Clone, Serialize)]
pub struct EngineStatus {
    pub active_profile: String,
    pub default_bindings: usize,
    pub shift_bindings: usize,
    pub macros: usize,
    pub scripts: usize,
    pub gshift: bool,
    pub suspended: bool,
    /// True while a timed rebind window, manual suspend, or per-button native
    /// passthrough is active for the focused application.
    pub passthrough: bool,
    pub rebind_active: bool,
    /// True while the focused application has at least one native button.
    pub foreground_passthrough: bool,
}

pub type EventHandler = Arc<dyn Fn(EngineEvent) + Send + Sync>;

/// How long Ctrl+Alt+Shift+R (or the Settings button) passes raw physical
/// mouse buttons through so a game's rebinder sees Middle Mouse instead of our
/// injected keyboard shortcut.
pub const REBIND_MODE_SECS: u64 = 30;

#[derive(Debug, Clone, Copy, Default, Serialize)]
pub struct HookTelemetry {
    pub events: u64,
    pub callback_p99_us: Option<u64>,
    pub callback_max_us: Option<u64>,
}

pub(crate) struct Shared {
    pub(crate) rules: RwLock<Rules>,
    pub(crate) macros: RwLock<HashMap<String, Arc<Macro>>>,
    pub(crate) scripts: RwLock<HashMap<String, Arc<Script>>>,
    pub(crate) script_runtime: RwLock<Option<Arc<ScriptRuntime>>>,
    pub(crate) jobs: Sender<Job>,
    pub(crate) gshift: AtomicBool,
    /// Toggled by Ctrl+Alt+Shift+Q (emergency suspend) or IPC.
    pub(crate) suspended: AtomicBool,
    /// Controls left native for the currently focused application; other
    /// controls keep their UniHub assignments.
    pub(crate) foreground_native_controls: RwLock<HashSet<String>>,
    /// Timed rebind window (Ctrl+Alt+Shift+R or Settings button).
    pub(crate) rebind_until: Mutex<Option<Instant>>,
    pub(crate) press_state: Mutex<PressState>,
    /// Deduplicates horizontal tilt when both the OS wheel message and the
    /// HID++ spy report describe the same physical click.
    pub(crate) wheel_latch: Mutex<HashMap<&'static str, Instant>>,
    pub(crate) last_profile: Mutex<String>,
    pub(crate) event_handler: RwLock<Option<EventHandler>>,
    pub(crate) wheel: RwLock<WheelSettings>,
    pub(crate) wheel_session: Mutex<Option<wheel::WheelSession>>,
    pub(crate) next_wheel_id: std::sync::atomic::AtomicU64,
    /// The right-button release that follows a right-click cancel must not
    /// reach the app underneath or run that button's assignment.
    pub(crate) swallow_right_up: AtomicBool,
    pub(crate) telemetry: telemetry::HookCounters,
}

impl Shared {
    pub(crate) fn queue(&self, job: Job) {
        let _ = self.jobs.send(job);
    }

    pub(crate) fn emit_event(&self, event: EngineEvent) {
        let handler = self
            .event_handler
            .read()
            .ok()
            .and_then(|guard| guard.clone());
        if let Some(handler) = handler {
            handler(event);
        }
    }

    pub(crate) fn release_all(&self) {
        self.gshift.store(false, Ordering::Relaxed);
        if let Ok(mut state) = self.press_state.lock() {
            state.pressed.clear();
            state.shift_buttons.clear();
            state.actions.clear();
        }
        self.queue(Job::ReleaseAll);
    }

    /// All buttons bypass mapping during emergency suspend or a timed rebind
    /// window. Per-button native passthrough is checked separately in
    /// `handle_button` so the other controls keep their assignments.
    pub(crate) fn is_suspended(&self) -> bool {
        self.suspended.load(Ordering::Relaxed) || self.rebind_active()
    }

    pub(crate) fn is_control_native(&self, control: &str) -> bool {
        self.foreground_native_controls
            .read()
            .is_ok_and(|controls| controls.contains(control))
    }

    pub(crate) fn rebind_active(&self) -> bool {
        self.rebind_until
            .lock()
            .ok()
            .and_then(|guard| *guard)
            .is_some_and(|until| Instant::now() < until)
    }

    pub(crate) fn activate_rebind_mode(&self) {
        self.activate_rebind_mode_for(Duration::from_secs(REBIND_MODE_SECS));
    }

    pub(crate) fn activate_rebind_mode_for(&self, duration: Duration) {
        let now = Instant::now();
        if let Ok(mut guard) = self.rebind_until.lock() {
            *guard = if guard.is_some_and(|until| until > now) {
                None
            } else {
                Some(now + duration)
            };
        }
        self.release_all();
    }
}

pub(crate) fn action_supported(action: &Action) -> bool {
    matches!(
        action,
        Action::None
            | Action::Key { .. }
            | Action::Mouse { .. }
            | Action::Macro { .. }
            | Action::Media { .. }
            | Action::System { .. }
            | Action::Scroll { .. }
            | Action::Launch { .. }
            | Action::Text { .. }
            | Action::Profile { .. }
            | Action::Dpi { .. }
            | Action::RunScript { .. }
            | Action::Wheel
    )
}

pub struct Engine {
    shared: Arc<Shared>,
    thread_id: u32,
}

impl Engine {
    pub fn start() -> Result<Self> {
        let (job_tx, job_rx) = mpsc::channel();
        let shared = Arc::new(Shared {
            rules: RwLock::new(Rules::default()),
            macros: RwLock::new(HashMap::new()),
            scripts: RwLock::new(HashMap::new()),
            script_runtime: RwLock::new(None),
            jobs: job_tx,
            gshift: AtomicBool::new(false),
            suspended: AtomicBool::new(false),
            foreground_native_controls: RwLock::new(HashSet::new()),
            rebind_until: Mutex::new(None),
            press_state: Mutex::new(PressState::default()),
            wheel_latch: Mutex::new(HashMap::new()),
            last_profile: Mutex::new(String::new()),
            event_handler: RwLock::new(None),
            wheel: RwLock::new(WheelSettings::default()),
            wheel_session: Mutex::new(None),
            next_wheel_id: std::sync::atomic::AtomicU64::new(1),
            swallow_right_up: AtomicBool::new(false),
            telemetry: telemetry::HookCounters::default(),
        });

        let worker_shared = shared.clone();
        thread::Builder::new()
            .name("unihub-actions".into())
            .spawn(move || worker::run(worker_shared, job_rx))?;

        let (ready_tx, ready_rx) = mpsc::channel();
        let hook_shared = shared.clone();
        thread::Builder::new()
            .name("unihub-hooks".into())
            .spawn(move || hook::run(hook_shared, ready_tx))?;

        match ready_rx.recv_timeout(Duration::from_secs(3)) {
            Ok(Ok(thread_id)) => Ok(Self { shared, thread_id }),
            Ok(Err(error)) => bail!("could not install input hooks: {error}"),
            Err(error) => bail!("input hook thread did not start: {error}"),
        }
    }

    /// Feed a firmware-only control (MouseButtonSpy) into the same mapping path
    /// used by the low-level mouse hook.
    pub fn inject_control(&self, control: &'static str, down: bool) {
        if matches!(control, "wheel.left" | "wheel.right") {
            if down {
                hook::handle_wheel(&self.shared, control);
            }
            return;
        }
        hook::handle_button(&self.shared, control, down);
    }

    pub fn set_event_handler(&self, handler: EventHandler) {
        if let Ok(mut guard) = self.shared.event_handler.write() {
            *guard = Some(handler);
        }
    }

    pub fn set_script_runtime(&self, runtime: Arc<ScriptRuntime>) {
        if let Ok(mut guard) = self.shared.script_runtime.write() {
            *guard = Some(runtime);
        }
    }

    pub fn thread_id(&self) -> u32 {
        self.thread_id
    }

    pub fn hook_telemetry(&self) -> HookTelemetry {
        self.shared.telemetry.snapshot()
    }

    pub fn set_suspended(&self, suspended: bool) {
        self.shared.suspended.store(suspended, Ordering::Relaxed);
        if suspended {
            self.shared.release_all();
        }
    }

    pub fn is_suspended(&self) -> bool {
        self.shared.is_suspended()
    }

    /// Called by the foreground watcher with the focused app's list of
    /// physical buttons to leave native (the rest stay UniHub-assigned).
    pub fn set_foreground_native_controls(&self, controls: &[String]) {
        let next: HashSet<String> = controls
            .iter()
            .filter(|id| unihub_core::controls::is_native_button(id))
            .cloned()
            .collect();
        if let Ok(mut guard) = self.shared.foreground_native_controls.write() {
            if *guard == next {
                return;
            }
            *guard = next;
        }
        self.shared.release_all();
    }

    /// Temporarily bypasses all remapping so an app's input recorder sees the
    /// physical mouse button. Pressing again cancels the window early.
    pub fn start_rebind_mode(&self, duration: Duration) {
        self.shared.activate_rebind_mode_for(duration);
    }

    pub fn status(&self) -> EngineStatus {
        let (default_bindings, shift_bindings) = self
            .shared
            .rules
            .read()
            .map(|rules| (rules.default_layer.len(), rules.shift_layer.len()))
            .unwrap_or((0, 0));
        EngineStatus {
            active_profile: self
                .shared
                .last_profile
                .lock()
                .map(|profile| profile.clone())
                .unwrap_or_default(),
            default_bindings,
            shift_bindings,
            macros: self
                .shared
                .macros
                .read()
                .map(|macros| macros.len())
                .unwrap_or(0),
            scripts: self
                .shared
                .scripts
                .read()
                .map(|scripts| scripts.len())
                .unwrap_or(0),
            gshift: self.shared.gshift.load(Ordering::Relaxed),
            suspended: self.shared.suspended.load(Ordering::Relaxed),
            passthrough: self.shared.is_suspended()
                || !self
                    .shared
                    .foreground_native_controls
                    .read()
                    .is_ok_and(|controls| controls.is_empty()),
            rebind_active: self.shared.rebind_active(),
            foreground_passthrough: self
                .shared
                .foreground_native_controls
                .read()
                .is_ok_and(|controls| !controls.is_empty()),
        }
    }

    pub fn sync(&self, config: &Config, active_profile_id: &str) {
        let profile = config
            .profiles
            .iter()
            .find(|profile| profile.id == active_profile_id)
            .or_else(|| config.profiles.first());

        let mut rules = Rules::default();
        if let Some(profile) = profile {
            for (control, action) in &profile.assignments.default_layer {
                rules
                    .default_layer
                    .insert(control.clone(), Arc::new(action.clone()));
            }
            for (control, action) in &profile.assignments.shift_layer {
                rules
                    .shift_layer
                    .insert(control.clone(), Arc::new(action.clone()));
            }
        }

        if let Ok(mut guard) = self.shared.rules.write() {
            *guard = rules;
        }
        if let Ok(mut guard) = self.shared.wheel.write() {
            *guard = profile
                .map(|profile| profile.wheel.clone())
                .unwrap_or_default();
        }
        if let Ok(mut guard) = self.shared.macros.write() {
            guard.clear();
            for macro_def in &config.macros {
                guard.insert(macro_def.id.clone(), Arc::new(macro_def.clone()));
            }
        }
        if let Ok(mut guard) = self.shared.scripts.write() {
            guard.clear();
            for script in &config.scripts {
                guard.insert(script.id.clone(), Arc::new(script.clone()));
            }
        }
        if let Ok(runtime) = self.shared.script_runtime.read() {
            if let Some(runtime) = runtime.as_ref() {
                runtime.sync_scripts(&config.scripts);
            }
        }

        if std::env::var_os("UNIHUB_ENGINE_DEBUG").is_some() {
            eprintln!(
                "[engine] sync active_profile={active_profile_id} default_bindings={} shift_bindings={} macros={} scripts={}",
                profile
                    .map(|p| p.assignments.default_layer.len())
                    .unwrap_or(0),
                profile
                    .map(|p| p.assignments.shift_layer.len())
                    .unwrap_or(0),
                config.macros.len(),
                config.scripts.len()
            );
        }

        let profile_changed = self
            .shared
            .last_profile
            .lock()
            .map(|mut last| {
                if last.as_str() == active_profile_id {
                    false
                } else {
                    *last = active_profile_id.to_string();
                    true
                }
            })
            .unwrap_or(false);
        if profile_changed {
            self.shared.release_all();
        }
    }
}

impl Drop for Engine {
    fn drop(&mut self) {
        unsafe {
            let _ = PostThreadMessageW(
                self.thread_id,
                WM_QUIT,
                Default::default(),
                Default::default(),
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;
    use unihub_core::{DpiCommand, ProfileTarget};

    #[test]
    #[ignore = "installs global input hooks"]
    fn dispatches_profile_and_dpi_events() {
        let (tx, rx) = mpsc::channel();
        let engine = Engine::start().expect("engine start");
        engine.set_event_handler(Arc::new(move |event| {
            let _ = tx.send(event);
        }));

        let mut config = Config::default();
        config.profiles[0].assignments.default_layer.insert(
            "mouse.back".into(),
            Action::Profile {
                target: ProfileTarget::Next,
            },
        );
        config.profiles[0].assignments.default_layer.insert(
            "mouse.forward".into(),
            Action::Dpi {
                command: DpiCommand::NextLevel,
            },
        );
        config.profiles[0].assignments.default_layer.insert(
            "mouse.sniper".into(),
            Action::Dpi {
                command: DpiCommand::Shift { index: 0 },
            },
        );
        let active_profile = config
            .desktop_profile()
            .expect("desktop profile")
            .id
            .clone();
        engine.sync(&config, &active_profile);

        engine.inject_control("mouse.back", true);
        engine.inject_control("mouse.back", false);
        engine.inject_control("mouse.forward", true);
        engine.inject_control("mouse.forward", false);
        engine.inject_control("mouse.sniper", true);
        engine.inject_control("mouse.sniper", false);

        let mut events = Vec::new();
        for _ in 0..4 {
            events.push(
                rx.recv_timeout(Duration::from_secs(2))
                    .expect("engine event"),
            );
        }

        assert_eq!(
            events[0],
            EngineEvent::Action(Action::Profile {
                target: ProfileTarget::Next
            })
        );
        assert_eq!(
            events[1],
            EngineEvent::Action(Action::Dpi {
                command: DpiCommand::NextLevel
            })
        );
        assert_eq!(
            events[2],
            EngineEvent::Action(Action::Dpi {
                command: DpiCommand::Shift { index: 0 }
            })
        );
        assert_eq!(
            events[3],
            EngineEvent::Release(Action::Dpi {
                command: DpiCommand::Shift { index: 0 }
            })
        );
    }

    #[test]
    fn raw_mouse_passthrough_and_rebind_mode_bypass_mapping() {
        let (tx, _rx) = mpsc::channel();
        let shared = Shared {
            rules: RwLock::new(Rules::default()),
            macros: RwLock::new(HashMap::new()),
            scripts: RwLock::new(HashMap::new()),
            script_runtime: RwLock::new(None),
            jobs: tx,
            gshift: AtomicBool::new(false),
            suspended: AtomicBool::new(false),
            foreground_native_controls: RwLock::new(HashSet::new()),
            rebind_until: Mutex::new(None),
            press_state: Mutex::new(PressState::default()),
            wheel_latch: Mutex::new(HashMap::new()),
            last_profile: Mutex::new(String::new()),
            event_handler: RwLock::new(None),
            wheel: RwLock::new(WheelSettings::default()),
            wheel_session: Mutex::new(None),
            next_wheel_id: std::sync::atomic::AtomicU64::new(1),
            swallow_right_up: AtomicBool::new(false),
            telemetry: telemetry::HookCounters::default(),
        };
        assert!(!shared.is_suspended());
        assert!(!shared.rebind_active());

        shared
            .foreground_native_controls
            .write()
            .unwrap()
            .insert("mouse.middle".into());
        assert!(!shared.is_suspended());
        assert!(shared.is_control_native("mouse.middle"));
        assert!(!shared.is_control_native("mouse.left"));

        shared.activate_rebind_mode_for(Duration::from_secs(30));
        assert!(shared.is_suspended());
        assert!(shared.rebind_active());
        // Pressing again cancels the window early.
        shared.activate_rebind_mode_for(Duration::from_secs(30));
        assert!(!shared.is_suspended());
        assert!(!shared.rebind_active());

        shared.suspended.store(true, Ordering::Relaxed);
        assert!(shared.is_suspended());
    }
}
