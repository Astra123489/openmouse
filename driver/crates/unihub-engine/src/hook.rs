use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Sender;
use std::sync::{Arc, OnceLock, RwLock};
use std::time::{Duration, Instant};

fn debug_enabled() -> bool {
    static DEBUG: OnceLock<bool> = OnceLock::new();
    *DEBUG.get_or_init(|| std::env::var_os("UNIHUB_ENGINE_DEBUG").is_some())
}

use anyhow::Result;
use windows::Win32::Foundation::{HINSTANCE, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetMessageW, KBDLLHOOKSTRUCT, MSG, MSLLHOOKSTRUCT, PostThreadMessageW,
    SetWindowsHookExW, UnhookWindowsHookEx, WH_KEYBOARD_LL, WH_MOUSE_LL, WM_APP, WM_KEYDOWN,
    WM_KEYUP, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEHWHEEL,
    WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONDOWN, WM_RBUTTONUP, WM_SYSKEYDOWN, WM_SYSKEYUP,
    WM_XBUTTONDOWN, WM_XBUTTONUP,
};

use unihub_core::{Action, MouseButton};

use crate::input::INJECT_TAG;
use crate::{Job, Shared, action_supported};

const LLMHF_INJECTED: u32 = 0x0000_0001;
const LLKHF_INJECTED: u32 = 0x0000_0010;

/// Reinstallable hook state. A OnceLock here would permanently block watchdog
/// recovery after a hook thread dies, so the slot is cleared when the hook
/// message loop exits.
static HOOK_SHARED: RwLock<Option<Arc<Shared>>> = RwLock::new(None);
static PANIC_LATCH: AtomicBool = AtomicBool::new(false);
static REBIND_LATCH: AtomicBool = AtomicBool::new(false);

fn hook_shared() -> Option<Arc<Shared>> {
    HOOK_SHARED.read().ok().and_then(|guard| guard.clone())
}

/// Injected input (UniHub playback, PyAutoGUI, other automation tools) must
/// never be fed back through the remapping rules or it can recurse.
fn is_injected(extra_info: usize, flags: u32, injected_flag: u32) -> bool {
    extra_info == INJECT_TAG || flags & injected_flag != 0
}

pub(crate) fn run(shared: Arc<Shared>, ready: Sender<Result<u32>>) {
    match HOOK_SHARED.write() {
        Ok(mut guard) if guard.is_none() => *guard = Some(shared),
        Ok(_) => {
            let _ = ready.send(Err(anyhow::anyhow!("input engine already running")));
            return;
        }
        Err(_) => {
            let _ = ready.send(Err(anyhow::anyhow!("hook shared lock poisoned")));
            return;
        }
    }
    let _ = run_hook_loop(&ready);
    if let Ok(mut guard) = HOOK_SHARED.write() {
        *guard = None;
    }
}

fn run_hook_loop(ready: &Sender<Result<u32>>) {
    let thread_id = unsafe { GetCurrentThreadId() };
    let hmodule = match unsafe { GetModuleHandleW(None) } {
        Ok(module) => HINSTANCE(module.0),
        Err(error) => {
            let _ = ready.send(Err(anyhow::anyhow!("GetModuleHandleW failed: {error}")));
            return;
        }
    };

    let mouse_hook = unsafe { SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_proc), Some(hmodule), 0) };
    let keyboard_hook =
        unsafe { SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_proc), Some(hmodule), 0) };

    let mouse_hook = match mouse_hook {
        Ok(hook) => hook,
        Err(error) => {
            let _ = ready.send(Err(anyhow::anyhow!("mouse hook failed: {error}")));
            return;
        }
    };
    let keyboard_hook = match keyboard_hook {
        Ok(hook) => hook,
        Err(error) => {
            unsafe { UnhookWindowsHookEx(mouse_hook) }.ok();
            let _ = ready.send(Err(anyhow::anyhow!("keyboard hook failed: {error}")));
            return;
        }
    };

    if debug_enabled() {
        eprintln!("[engine] hooks installed on thread {thread_id}");
    }
    let _ = ready.send(Ok(thread_id));
    unsafe {
        let _ = PostThreadMessageW(
            thread_id,
            WM_APP + 1,
            Default::default(),
            Default::default(),
        );
    }

    let mut message = MSG::default();
    loop {
        let result = unsafe { GetMessageW(&mut message, None, 0, 0) };
        if debug_enabled() {
            eprintln!(
                "[engine] message loop result={} message={:#x}",
                result.0, message.message
            );
        }
        if result.0 <= 0 {
            break;
        }
    }

    unsafe {
        let _ = UnhookWindowsHookEx(mouse_hook);
        let _ = UnhookWindowsHookEx(keyboard_hook);
    }
    if debug_enabled() {
        eprintln!("[engine] hooks removed");
    }
}

fn pass_through(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}

unsafe extern "system" fn mouse_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    let started = Instant::now();
    let result = unsafe { mouse_proc_inner(code, wparam, lparam) };
    if let Some(shared) = hook_shared() {
        shared.telemetry.record(started.elapsed().as_micros() as u64);
    }
    result
}

unsafe extern "system" fn mouse_proc_inner(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code < 0 {
        return pass_through(code, wparam, lparam);
    }
    let shared_arc = hook_shared();
    let Some(shared) = shared_arc.as_ref() else {
        return pass_through(code, wparam, lparam);
    };
    if shared.is_suspended() {
        return pass_through(code, wparam, lparam);
    }
    let info = unsafe { &*(lparam.0 as *const MSLLHOOKSTRUCT) };
    if debug_enabled() {
        let message = wparam.0 as u32;
        if message != WM_MOUSEMOVE || info.dwExtraInfo == 0 {
            eprintln!(
                "[engine] hook event message={message:#x} data={:#x} extra={:#x}",
                info.mouseData, info.dwExtraInfo
            );
        }
    }
    if is_injected(info.dwExtraInfo, info.flags, LLMHF_INJECTED) {
        return pass_through(code, wparam, lparam);
    }

    let message = wparam.0 as u32;

    if consume_right_up(message, &shared.swallow_right_up) {
        return LRESULT(1);
    }

    // The wheel owns the mouse while it is open. Movements still pass so the
    // cursor can be aimed; presses and scrolls do not. The activation button's
    // release must reach the mapping path so the gesture can commit.
    if crate::wheel::is_active(shared) {
        if message == WM_MOUSEMOVE {
            return pass_through(code, wparam, lparam);
        }
        if matches!(message, WM_MOUSEWHEEL | WM_MOUSEHWHEEL) {
            return LRESULT(1);
        }
        let activation = crate::wheel::activation_control(shared);
        if right_click_cancels(message, activation.as_deref()) {
            shared.swallow_right_up.store(true, Ordering::Relaxed);
            crate::wheel::cancel(shared);
            return LRESULT(1);
        }
        if let Some((control, down)) = wheel_button(message, info) {
            if activation.as_deref() == Some(control) {
                let _ = handle_button(shared, control, down);
                return LRESULT(1);
            }
            if down {
                return LRESULT(1);
            }
            return pass_through(code, wparam, lparam);
        }
        return pass_through(code, wparam, lparam);
    }

    let suppressed = match message {
        WM_LBUTTONDOWN => handle_button(shared, "mouse.left", true),
        WM_LBUTTONUP => handle_button(shared, "mouse.left", false),
        WM_RBUTTONDOWN => handle_button(shared, "mouse.right", true),
        WM_RBUTTONUP => handle_button(shared, "mouse.right", false),
        WM_MBUTTONDOWN => handle_button(shared, "mouse.middle", true),
        WM_MBUTTONUP => handle_button(shared, "mouse.middle", false),
        WM_XBUTTONDOWN | WM_XBUTTONUP => {
            let button = (info.mouseData >> 16) as u16;
            let control = if button == 1 {
                "mouse.back"
            } else if button == 2 {
                "mouse.forward"
            } else {
                return pass_through(code, wparam, lparam);
            };
            handle_button(shared, control, message == WM_XBUTTONDOWN)
        }
        WM_MOUSEWHEEL => {
            let delta = (info.mouseData >> 16) as u16 as i16;
            handle_wheel(shared, if delta > 0 { "wheel.up" } else { "wheel.down" })
        }
        WM_MOUSEHWHEEL => {
            let delta = (info.mouseData >> 16) as u16 as i16;
            handle_wheel(
                shared,
                if delta > 0 {
                    "wheel.right"
                } else {
                    "wheel.left"
                },
            )
        }
        _ => false,
    };

    if debug_enabled()
        && matches!(
            message,
            WM_LBUTTONDOWN
                | WM_LBUTTONUP
                | WM_RBUTTONDOWN
                | WM_RBUTTONUP
                | WM_MBUTTONDOWN
                | WM_MBUTTONUP
                | WM_XBUTTONDOWN
                | WM_XBUTTONUP
                | WM_MOUSEWHEEL
                | WM_MOUSEHWHEEL
        )
    {
        eprintln!(
            "[engine] mouse message={message:#x} data={:#x} extra={:#x} suppressed={suppressed}",
            info.mouseData, info.dwExtraInfo
        );
    }

    if suppressed {
        LRESULT(1)
    } else {
        pass_through(code, wparam, lparam)
    }
}

/// A right-click cancels the open wheel, unless the right button is the one
/// being held to keep it open.
fn right_click_cancels(message: u32, activation: Option<&str>) -> bool {
    message == WM_RBUTTONDOWN && activation != Some("mouse.right")
}

/// Consume exactly one right-button release after a cancel. The press was
/// swallowed, so letting the release through can still open a context menu in
/// some applications and would feed the mapped button's up path.
fn consume_right_up(message: u32, latch: &AtomicBool) -> bool {
    message == WM_RBUTTONUP && latch.swap(false, Ordering::Relaxed)
}

fn wheel_button(message: u32, info: &MSLLHOOKSTRUCT) -> Option<(&'static str, bool)> {
    match message {
        WM_LBUTTONDOWN => Some(("mouse.left", true)),
        WM_LBUTTONUP => Some(("mouse.left", false)),
        WM_RBUTTONDOWN => Some(("mouse.right", true)),
        WM_RBUTTONUP => Some(("mouse.right", false)),
        WM_MBUTTONDOWN => Some(("mouse.middle", true)),
        WM_MBUTTONUP => Some(("mouse.middle", false)),
        WM_XBUTTONDOWN | WM_XBUTTONUP => {
            let button = (info.mouseData >> 16) as u16;
            let control = if button == 1 {
                "mouse.back"
            } else if button == 2 {
                "mouse.forward"
            } else {
                return None;
            };
            Some((control, message == WM_XBUTTONDOWN))
        }
        _ => None,
    }
}

/// A control assigned to its own mouse button keeps the native hardware
/// event. Re-emitting it with SendInput would hide the press from apps that
/// read the physical input stream (games, raw-input consumers).
fn is_identity_mouse(control: &str, action: &Action) -> bool {
    matches!(
        (control, action),
        (
            "mouse.left",
            Action::Mouse {
                button: MouseButton::Left,
                ..
            }
        ) | (
            "mouse.right",
            Action::Mouse {
                button: MouseButton::Right,
                ..
            }
        ) | (
            "mouse.middle",
            Action::Mouse {
                button: MouseButton::Middle,
                ..
            }
        ) | (
            "mouse.back",
            Action::Mouse {
                button: MouseButton::Back,
                ..
            }
        ) | (
            "mouse.forward",
            Action::Mouse {
                button: MouseButton::Forward,
                ..
            }
        )
    )
}

pub(crate) fn handle_button(shared: &Arc<Shared>, control: &'static str, down: bool) -> bool {
    if shared.is_suspended() || shared.is_control_native(control) {
        return false;
    }
    // While the wheel is open every control except the activation is the
    // wheel's. This covers firmware-only controls, which reach the mapping
    // path through `inject_control` rather than the mouse hook.
    if crate::wheel::is_active(shared)
        && crate::wheel::activation_control(shared).as_deref() != Some(control)
    {
        return true;
    }

    let gshift = shared.gshift.load(Ordering::Relaxed);
    let rules = match shared.rules.read() {
        Ok(rules) => rules,
        Err(_) => return false,
    };
    if debug_enabled() {
        let mapped = rules.lookup(control, gshift).is_some();
        let shifted = matches!(
            rules.default_action(control).as_deref(),
            Some(unihub_core::Action::ShiftLayer)
        );
        eprintln!(
            "[engine] button {control} down={down} gshift={gshift} mapped={mapped} shift={shifted}"
        );
    }

    if down {
        if matches!(
            rules.default_action(control).as_deref(),
            Some(unihub_core::Action::ShiftLayer)
        ) {
            if let Ok(mut state) = shared.press_state.lock() {
                state.pressed.insert(control);
                state.shift_buttons.insert(control);
            }
            shared.gshift.store(true, Ordering::Relaxed);
            return true;
        }

        let Some(action) = rules.lookup(control, gshift) else {
            return false;
        };
        if !action_supported(&action) {
            return false;
        }
        if is_identity_mouse(control, &action) {
            if debug_enabled() {
                eprintln!("[engine] button {control} native pass-through");
            }
            return false;
        }
        drop(rules);
        let inserted = shared
            .press_state
            .lock()
            .map(|mut state| {
                if !state.pressed.insert(control) {
                    return false;
                }
                state.actions.insert(control, action.clone());
                true
            })
            .unwrap_or(false);
        if !inserted {
            return true;
        }
        shared.queue(Job::Down { control, action });
        true
    } else {
        drop(rules);
        let (was_pressed, was_shift, action) = shared
            .press_state
            .lock()
            .map(|mut state| {
                let was_pressed = state.pressed.remove(control);
                let was_shift = state.shift_buttons.remove(control);
                let action = state.actions.remove(control);
                if was_shift && state.shift_buttons.is_empty() {
                    shared.gshift.store(false, Ordering::Relaxed);
                }
                (was_pressed, was_shift, action)
            })
            .unwrap_or((false, false, None));

        if was_shift {
            return true;
        }
        if was_pressed {
            shared.queue(Job::Up { control, action });
            true
        } else {
            false
        }
    }
}

pub(crate) fn handle_wheel(shared: &Arc<Shared>, control: &'static str) -> bool {
    if shared.is_suspended() || shared.is_control_native(control) {
        return false;
    }
    if crate::wheel::is_active(shared) {
        return true;
    }
    let gshift = shared.gshift.load(Ordering::Relaxed);
    let rules = match shared.rules.read() {
        Ok(rules) => rules,
        Err(_) => return false,
    };
    let Some(action) = rules.lookup(control, gshift) else {
        return false;
    };
    if !action_supported(&action) {
        return false;
    }
    drop(rules);
    if matches!(control, "wheel.left" | "wheel.right") {
        let now = Instant::now();
        if let Ok(mut latch) = shared.wheel_latch.lock() {
            if latch
                .get(control)
                .is_some_and(|last| now.duration_since(*last) < Duration::from_millis(60))
            {
                return true;
            }
            latch.insert(control, now);
        }
    }
    shared.queue(Job::Wheel { action });
    true
}

unsafe extern "system" fn keyboard_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    let started = Instant::now();
    let result = unsafe { keyboard_proc_inner(code, wparam, lparam) };
    if let Some(shared) = hook_shared() {
        shared.telemetry.record(started.elapsed().as_micros() as u64);
    }
    result
}

unsafe extern "system" fn keyboard_proc_inner(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code < 0 {
        return pass_through(code, wparam, lparam);
    }
    let shared_arc = hook_shared();
    let Some(shared) = shared_arc.as_ref() else {
        return pass_through(code, wparam, lparam);
    };
    let info = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
    if is_injected(info.dwExtraInfo, info.flags.0, LLKHF_INJECTED) {
        return pass_through(code, wparam, lparam);
    }

    let message = wparam.0 as u32;
    if info.vkCode == 0x51 {
        if message == WM_KEYUP || message == WM_SYSKEYUP {
            PANIC_LATCH.store(false, Ordering::Relaxed);
            return pass_through(code, wparam, lparam);
        }
        if message == WM_KEYDOWN || message == WM_SYSKEYDOWN {
            let ctrl = (unsafe { GetAsyncKeyState(0x11) } as u16 & 0x8000) != 0;
            let alt = (unsafe { GetAsyncKeyState(0x12) } as u16 & 0x8000) != 0;
            let shift = (unsafe { GetAsyncKeyState(0x10) } as u16 & 0x8000) != 0;
            if ctrl && alt && shift {
                if !PANIC_LATCH.swap(true, Ordering::Relaxed) {
                    let suspended = !shared.suspended.load(Ordering::Relaxed);
                    shared.suspended.store(suspended, Ordering::Relaxed);
                    if suspended {
                        shared.release_all();
                    }
                }
                return LRESULT(1);
            }
        }
    }

    // Ctrl+Alt+Shift+R: 30 s of raw physical mouse buttons so a game's
    // rebinder captures "Middle Mouse" instead of our injected Ctrl+V.
    if info.vkCode == 0x52 {
        if message == WM_KEYUP || message == WM_SYSKEYUP {
            REBIND_LATCH.store(false, Ordering::Relaxed);
            return pass_through(code, wparam, lparam);
        }
        if message == WM_KEYDOWN || message == WM_SYSKEYDOWN {
            let ctrl = (unsafe { GetAsyncKeyState(0x11) } as u16 & 0x8000) != 0;
            let alt = (unsafe { GetAsyncKeyState(0x12) } as u16 & 0x8000) != 0;
            let shift = (unsafe { GetAsyncKeyState(0x10) } as u16 & 0x8000) != 0;
            if ctrl && alt && shift {
                if !REBIND_LATCH.swap(true, Ordering::Relaxed) {
                    shared.activate_rebind_mode();
                }
                return LRESULT(1);
            }
        }
    }

    if crate::wheel::is_active(shared) {
        if matches!(message, WM_KEYDOWN | WM_SYSKEYDOWN) {
            if info.vkCode == 0x1B {
                crate::wheel::cancel(shared);
            }
            return LRESULT(1);
        }
        if matches!(message, WM_KEYUP | WM_SYSKEYUP) {
            return pass_through(code, wparam, lparam);
        }
    }

    pass_through(code, wparam, lparam)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn injected_events_are_never_remapped() {
        assert!(is_injected(INJECT_TAG, 0, LLMHF_INJECTED));
        assert!(is_injected(0, LLMHF_INJECTED, LLMHF_INJECTED));
        assert!(is_injected(0, LLKHF_INJECTED, LLKHF_INJECTED));
        assert!(!is_injected(0, 0, LLMHF_INJECTED));
        assert!(!is_injected(0, 0, LLKHF_INJECTED));
    }

    fn mouse(button: MouseButton) -> Action {
        Action::Mouse {
            button,
            mode: unihub_core::PressMode::Tap,
        }
    }

    #[test]
    fn same_button_assignments_keep_the_native_event() {
        for (control, button) in [
            ("mouse.left", MouseButton::Left),
            ("mouse.right", MouseButton::Right),
            ("mouse.middle", MouseButton::Middle),
            ("mouse.back", MouseButton::Back),
            ("mouse.forward", MouseButton::Forward),
        ] {
            assert!(is_identity_mouse(control, &mouse(button)), "{control}");
        }
        assert!(!is_identity_mouse(
            "mouse.back",
            &mouse(MouseButton::Forward)
        ));
        assert!(!is_identity_mouse(
            "mouse.forward",
            &mouse(MouseButton::Back)
        ));
        assert!(!is_identity_mouse(
            "mouse.sniper",
            &mouse(MouseButton::Back)
        ));
        assert!(!is_identity_mouse("mouse.back", &Action::None));
    }

    #[test]
    fn right_down_cancels_unless_right_is_the_activation() {
        assert!(right_click_cancels(WM_RBUTTONDOWN, None));
        assert!(right_click_cancels(WM_RBUTTONDOWN, Some("mouse.back")));
        assert!(!right_click_cancels(WM_RBUTTONDOWN, Some("mouse.right")));
        assert!(!right_click_cancels(WM_RBUTTONUP, None));
        assert!(!right_click_cancels(WM_LBUTTONDOWN, None));
    }

    #[test]
    fn a_cancelled_right_click_swallows_exactly_one_release() {
        let latch = AtomicBool::new(true);
        assert!(consume_right_up(WM_RBUTTONUP, &latch));
        assert!(!latch.load(Ordering::Relaxed), "the latch is one-shot");
        assert!(!consume_right_up(WM_RBUTTONUP, &latch));
        assert!(!consume_right_up(WM_LBUTTONUP, &AtomicBool::new(true)));
    }
}
