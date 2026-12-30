use std::collections::HashMap;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Receiver;
use std::thread;
use std::time::Duration;

use unihub_core::{
    Action, DpiCommand, Key, Macro, MacroEvent, MacroPhase, MacroPlayback, MacroStep, Modifier,
    MouseButton, PressMode,
};

use crate::input;
use crate::{EngineEvent, Job, Shared};

enum Held {
    Key {
        key: Key,
        modifiers: Vec<Modifier>,
    },
    Mouse(MouseButton),
    Macro {
        cancel: Arc<AtomicBool>,
        stop_on_release: bool,
        toggle: bool,
        release_steps: Option<Arc<Vec<MacroStep>>>,
    },
    Wheel,
}

pub(crate) fn run(shared: Arc<Shared>, jobs: Receiver<Job>) {
    let mut held: HashMap<&'static str, Held> = HashMap::new();

    while let Ok(job) = jobs.recv() {
        match job {
            Job::Down { control, action } => {
                if std::env::var_os("UNIHUB_ENGINE_DEBUG").is_some() {
                    eprintln!("[engine] action down {control}: {action:?}");
                }
                if let Some(existing) = held.remove(control) {
                    if let (Held::Macro { cancel, toggle, .. }, Action::Macro { .. }) =
                        (&existing, &*action)
                    {
                        if *toggle {
                            cancel.store(true, Ordering::Relaxed);
                            continue;
                        }
                    }
                    release_held(&shared, existing);
                }

                match &*action {
                    Action::Key {
                        key,
                        modifiers,
                        mode,
                    } => match mode {
                        PressMode::Hold => {
                            input::chord_down(key, modifiers);
                            held.insert(
                                control,
                                Held::Key {
                                    key: key.clone(),
                                    modifiers: modifiers.clone(),
                                },
                            );
                        }
                        PressMode::Tap => input::chord_tap(key, modifiers),
                    },
                    Action::Mouse { button, mode } => match mode {
                        PressMode::Hold => {
                            input::mouse_button(*button, true);
                            held.insert(control, Held::Mouse(*button));
                        }
                        PressMode::Tap => input::mouse_tap(*button),
                    },
                    Action::Macro { macro_id } => {
                        if let Some(macro_def) = shared
                            .macros
                            .read()
                            .ok()
                            .and_then(|macros| macros.get(macro_id).cloned())
                        {
                            if let Some(held_macro) = start_macro(shared.clone(), macro_def) {
                                held.insert(control, held_macro);
                            }
                        }
                    }
                    Action::Media { command } => input::media(*command),
                    Action::System { command } => input::system(*command),
                    Action::Scroll { dx, dy } => {
                        if *dx != 0 {
                            input::hwheel(*dx);
                        }
                        if *dy != 0 {
                            input::wheel(*dy);
                        }
                    }
                    Action::Launch { path, args } => {
                        if let Err(error) = input::launch(path, args) {
                            eprintln!("[engine] launch failed: {error}");
                        }
                    }
                    Action::Text { text } => input::type_text(text),
                    Action::RunScript { script_id } => start_script(&shared, script_id),
                    Action::Wheel => {
                        if let Some(view) = crate::wheel::open(&shared, control) {
                            shared.emit_event(EngineEvent::WheelOpened(view));
                            held.insert(control, Held::Wheel);
                        }
                    }
                    Action::None => {}
                    Action::Profile { .. } | Action::Dpi { .. } => {
                        shared.emit_event(EngineEvent::Action(action.as_ref().clone()));
                    }
                    Action::ShiftLayer => {}
                }
            }
            Job::Up { control, action } => {
                if let Some(action) = action {
                    if matches!(
                        action.as_ref(),
                        Action::Dpi {
                            command: DpiCommand::Shift { .. }
                        }
                    ) {
                        shared.emit_event(EngineEvent::Release(action.as_ref().clone()));
                    }
                }
                if let Some(held_action) = held.remove(control) {
                    match held_action {
                        Held::Macro {
                            cancel,
                            stop_on_release,
                            toggle,
                            release_steps,
                        } => {
                            if stop_on_release {
                                cancel.store(true, Ordering::Relaxed);
                            }
                            if let Some(steps) = release_steps {
                                if !steps.is_empty() {
                                    spawn_steps(
                                        shared.clone(),
                                        (*steps).clone(),
                                        Arc::new(AtomicBool::new(false)),
                                        1,
                                    );
                                }
                            }
                            if toggle {
                                held.insert(
                                    control,
                                    Held::Macro {
                                        cancel,
                                        stop_on_release,
                                        toggle,
                                        release_steps: None,
                                    },
                                );
                            }
                        }
                        Held::Wheel => {
                            if let Some(action) = crate::wheel::commit(&shared) {
                                execute_once(&shared, &action);
                            }
                        }
                        other => release_held(&shared, other),
                    }
                }
            }
            Job::Wheel { action } => execute_once(&shared, &action),
            Job::ReleaseAll => {
                crate::wheel::cancel(&shared);
                for (_, held) in held.drain() {
                    release_held_cancelled(&shared, held);
                }
            }
        }
    }
}

/// Run an action once, with tap semantics. Used by the tilt wheel path and by
/// a committed Macro Wheel selection.
fn execute_once(shared: &Arc<Shared>, action: &Action) {
    match action {
        Action::Key { key, modifiers, .. } => input::chord_tap(key, modifiers),
        Action::Mouse { button, .. } => input::mouse_tap(*button),
        Action::Macro { macro_id } => {
            if let Some(macro_def) = shared
                .macros
                .read()
                .ok()
                .and_then(|macros| macros.get(macro_id).cloned())
            {
                let steps = macro_def.effective_steps(MacroPhase::Simple);
                if !steps.is_empty() {
                    spawn_steps(shared.clone(), steps, Arc::new(AtomicBool::new(false)), 1);
                }
            }
        }
        Action::Media { command } => input::media(*command),
        Action::System { command } => input::system(*command),
        Action::Scroll { dx, dy } => {
            if *dx != 0 {
                input::hwheel(*dx);
            }
            if *dy != 0 {
                input::wheel(*dy);
            }
        }
        Action::Launch { path, args } => {
            let _ = input::launch(path, args);
        }
        Action::Text { text } => input::type_text(text),
        Action::RunScript { script_id } => start_script(shared, script_id),
        Action::Profile { .. } => {
            shared.emit_event(EngineEvent::Action(action.clone()));
        }
        Action::Dpi { command } => {
            if !matches!(command, DpiCommand::Shift { .. }) {
                shared.emit_event(EngineEvent::Action(action.clone()));
            }
        }
        Action::None | Action::ShiftLayer | Action::Wheel => {}
    }
}

fn start_script(shared: &Arc<Shared>, script_id: &str) {
    let script = shared
        .scripts
        .read()
        .ok()
        .and_then(|scripts| scripts.get(script_id).cloned());
    let runtime = shared
        .script_runtime
        .read()
        .ok()
        .and_then(|runtime| runtime.clone());
    match (script, runtime) {
        (Some(script), Some(runtime)) => match runtime.launch(&script) {
            Ok(_) => shared.emit_event(EngineEvent::ScriptStarted {
                name: script.name.clone(),
            }),
            Err(error) => eprintln!("[engine] script launch failed: {error}"),
        },
        (None, _) => eprintln!("[engine] script {script_id} is not configured"),
        (_, None) => eprintln!("[engine] Python runtime is not available"),
    }
}

fn release_held(shared: &Arc<Shared>, held: Held) {
    match held {
        Held::Key { key, modifiers } => input::chord_up(&key, &modifiers),
        Held::Mouse(button) => input::mouse_button(button, false),
        Held::Macro { cancel, .. } => cancel.store(true, Ordering::Relaxed),
        Held::Wheel => crate::wheel::cancel(shared),
    }
}

fn release_held_cancelled(shared: &Arc<Shared>, held: Held) {
    if let Held::Macro { cancel, .. } = &held {
        cancel.store(true, Ordering::Relaxed);
    }
    match held {
        Held::Key { key, modifiers } => input::chord_up(&key, &modifiers),
        Held::Mouse(button) => input::mouse_button(button, false),
        Held::Macro { cancel, .. } => cancel.store(true, Ordering::Relaxed),
        Held::Wheel => crate::wheel::cancel(shared),
    }
}

fn start_macro(shared: Arc<Shared>, macro_def: Arc<Macro>) -> Option<Held> {
    let cancel = Arc::new(AtomicBool::new(false));
    match macro_def.playback {
        MacroPlayback::Once => {
            let steps = macro_def.effective_steps(MacroPhase::Simple);
            if !steps.is_empty() {
                spawn_steps(shared, steps, cancel, 1);
            }
            None
        }
        MacroPlayback::RepeatCount { count } => {
            let steps = macro_def.effective_steps(MacroPhase::Simple);
            if !steps.is_empty() {
                spawn_steps(shared, steps, cancel, count.max(1));
            }
            None
        }
        MacroPlayback::Loop | MacroPlayback::Toggle => {
            let steps = phase_steps(&macro_def, MacroPhase::Toggle);
            if steps.is_empty() {
                return None;
            }
            spawn_steps(shared, steps, cancel.clone(), u32::MAX);
            Some(Held::Macro {
                cancel,
                stop_on_release: false,
                toggle: true,
                release_steps: None,
            })
        }
        MacroPlayback::WhileHeld => {
            let steps = phase_steps(&macro_def, MacroPhase::Held);
            if steps.is_empty() {
                return None;
            }
            spawn_steps(shared, steps, cancel.clone(), u32::MAX);
            Some(Held::Macro {
                cancel,
                stop_on_release: true,
                toggle: false,
                release_steps: None,
            })
        }
        MacroPlayback::Sequence => {
            let press = macro_def.effective_steps(MacroPhase::Press);
            let held = macro_def.effective_steps(MacroPhase::Held);
            let release = macro_def.effective_steps(MacroPhase::Release);
            if press.is_empty() && held.is_empty() && release.is_empty() {
                let fallback = macro_def.effective_steps(MacroPhase::Simple);
                if fallback.is_empty() {
                    return None;
                }
                spawn_steps(shared, fallback, cancel, 1);
                return None;
            }
            spawn_sequence(shared, press, held, cancel.clone());
            Some(Held::Macro {
                cancel,
                stop_on_release: true,
                toggle: false,
                release_steps: Some(Arc::new(release)),
            })
        }
    }
}

fn phase_steps(macro_def: &Macro, phase: MacroPhase) -> Vec<MacroStep> {
    let steps = macro_def.effective_steps(phase);
    if steps.is_empty() && phase != MacroPhase::Simple {
        macro_def.effective_steps(MacroPhase::Simple)
    } else {
        steps
    }
}

fn spawn_steps(
    shared: Arc<Shared>,
    steps: Vec<MacroStep>,
    cancel: Arc<AtomicBool>,
    iterations: u32,
) {
    let _ = thread::Builder::new()
        .name("unihub-macro".into())
        .spawn(move || {
            play_steps(&shared, &steps, &cancel, iterations);
        });
}

fn spawn_sequence(
    shared: Arc<Shared>,
    press: Vec<MacroStep>,
    held: Vec<MacroStep>,
    cancel: Arc<AtomicBool>,
) {
    let _ = thread::Builder::new()
        .name("unihub-macro".into())
        .spawn(move || {
            if !press.is_empty() && !play_steps(&shared, &press, &cancel, 1) {
                return;
            }
            if !held.is_empty() {
                play_steps(&shared, &held, &cancel, u32::MAX);
            }
        });
}

fn play_steps(
    shared: &Arc<Shared>,
    steps: &[MacroStep],
    cancel: &Arc<AtomicBool>,
    iterations: u32,
) -> bool {
    if steps.is_empty() {
        return true;
    }
    let mut down_keys: Vec<u16> = Vec::new();
    let mut down_buttons: Vec<MouseButton> = Vec::new();

    'outer: for _ in 0..iterations {
        for step in steps {
            if cancel.load(Ordering::Relaxed) || shared.suspended.load(Ordering::Relaxed) {
                break 'outer;
            }
            match &step.event {
                MacroEvent::Key { vk, down, .. } => {
                    input::key_event(*vk, *down);
                    if *down {
                        if !down_keys.contains(vk) {
                            down_keys.push(*vk);
                        }
                    } else {
                        down_keys.retain(|held| held != vk);
                    }
                }
                MacroEvent::MouseButton { button, down } => {
                    input::mouse_button(*button, *down);
                    if *down {
                        if !down_buttons.contains(button) {
                            down_buttons.push(*button);
                        }
                    } else {
                        down_buttons.retain(|held| held != button);
                    }
                }
                MacroEvent::MouseMove { dx, dy } => input::mouse_move(*dx, *dy),
                MacroEvent::Wheel { dx, dy } => {
                    if *dx != 0 {
                        input::hwheel(*dx);
                    }
                    if *dy != 0 {
                        input::wheel(*dy);
                    }
                }
                MacroEvent::Delay => {}
                MacroEvent::Text { text } => input::type_text(text),
                MacroEvent::Launch { path, args } => {
                    if let Err(error) = input::launch(path, args) {
                        eprintln!("[engine] macro launch failed: {error}");
                    }
                }
                MacroEvent::System { command } => input::system(*command),
                MacroEvent::Media { command } => input::media(*command),
                MacroEvent::MouseClick { button } => input::mouse_tap(*button),
                MacroEvent::Profile { target } => {
                    shared.emit_event(EngineEvent::Action(Action::Profile {
                        target: target.clone(),
                    }));
                }
                MacroEvent::Dpi { command } => {
                    shared.emit_event(EngineEvent::Action(Action::Dpi {
                        command: command.clone(),
                    }));
                }
            }
            if step.delay_ms > 0 && !sleep_cancelled(step.delay_ms, cancel, shared) {
                break 'outer;
            }
        }
        if iterations == u32::MAX && !sleep_cancelled(2, cancel, shared) {
            break;
        }
    }

    for vk in down_keys {
        input::key_event(vk, false);
    }
    for button in down_buttons {
        input::mouse_button(button, false);
    }
    !cancel.load(Ordering::Relaxed) && !shared.suspended.load(Ordering::Relaxed)
}

fn sleep_cancelled(milliseconds: u32, cancel: &Arc<AtomicBool>, shared: &Arc<Shared>) -> bool {
    let mut remaining = milliseconds;
    while remaining > 0 {
        if cancel.load(Ordering::Relaxed) || shared.suspended.load(Ordering::Relaxed) {
            return false;
        }
        let slice = remaining.min(10);
        thread::sleep(Duration::from_millis(u64::from(slice)));
        remaining -= slice;
    }
    true
}
