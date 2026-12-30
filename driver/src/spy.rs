//! HID++ MouseButtonSpy listener.
//!
//! On the G502 HERO the DPI Shift, DPI Down, DPI Up, Onboard Profile Cycle and
//! wheel tilt buttons never reach Windows as HID buttons in host mode. They are
//! read from the 0x8110 button-spy feature and injected into the engine's
//! control path, the same path the low-level mouse hook feeds. This thread never
//! runs on the hook path and never touches focus.

use std::sync::{Arc, Weak};
use std::time::{Duration, Instant};

use unihub_engine::Engine;
use unihub_hidpp::{Mouse, SpyState, g502_spy_bit_control};

use crate::runtime::DriverRuntime;

const G502_HERO_PID: u16 = 0xc08b;
const POLL_TIMEOUT: Duration = Duration::from_millis(20);
const MODE_RECHECK: Duration = Duration::from_secs(5);
const IDLE_PAUSE: Duration = Duration::from_millis(2);
const OPEN_RETRY: Duration = Duration::from_secs(2);
const ERROR_RETRY: Duration = Duration::from_secs(1);
const FOREIGN_DEVICE_RETRY: Duration = Duration::from_secs(3);

/// Starts the listener thread. It retries in the background until a G502 HERO
/// is connected and exits when the runtime stops.
pub fn spawn(runtime: &Arc<DriverRuntime>) {
    let weak = Arc::downgrade(runtime);
    let _ = std::thread::Builder::new()
        .name("hy4-spy".into())
        .spawn(move || run(weak));
}

fn run(weak: Weak<DriverRuntime>) {
    let mut previous = 0u16;
    let mut last_mode_check = Instant::now();
    loop {
        let Some(runtime) = weak.upgrade() else {
            return;
        };
        if runtime.stopping() {
            return;
        }
        let Some(engine) = runtime.current_engine() else {
            std::thread::sleep(ERROR_RETRY);
            continue;
        };
        let mut failed = false;
        {
            let Ok(mut guard) = runtime.mouse.lock() else {
                return;
            };
            if guard.is_none() {
                match Mouse::open() {
                    Ok(mut opened) => {
                        claim_host_mode(&mut opened);
                        // Function 1 of MouseButtonSpy starts reporting. It is
                        // not persistent: a device sleep, reconnect or mode
                        // change can leave the feature stopped, so arm it every
                        // time the handle is opened.
                        arm_spy(&mut opened);
                        previous = 0;
                        last_mode_check = Instant::now();
                        *guard = Some(opened);
                    }
                    Err(_) => {
                        drop(guard);
                        std::thread::sleep(OPEN_RETRY);
                        continue;
                    }
                }
            }
            let mouse = guard.as_mut().expect("mouse opened above");
            if mouse.product_id() != G502_HERO_PID {
                // The first HID++ interface belongs to another Logitech device.
                *guard = None;
                drop(guard);
                std::thread::sleep(FOREIGN_DEVICE_RETRY);
                continue;
            }
            if last_mode_check.elapsed() >= MODE_RECHECK {
                if claim_host_mode(mouse) {
                    // A wake/reconnect drops the device back to onboard mode.
                    // Re-claiming host mode also stops the button spy, so
                    // re-arm it and forget the old bitmap.
                    previous = 0;
                    arm_spy(mouse);
                }
                last_mode_check = Instant::now();
            }
            match mouse.poll_spy(previous, POLL_TIMEOUT) {
                Ok(Some(state)) => {
                    if state.bitmap != previous {
                        dispatch(&engine, &state);
                        previous = state.bitmap;
                    }
                }
                Ok(None) => {}
                Err(_) => failed = true,
            }
        }
        if failed {
            // Drop the shared handle; the next pass reopens and re-arms.
            if let Ok(mut guard) = runtime.mouse.lock() {
                *guard = None;
            }
            previous = 0;
            std::thread::sleep(ERROR_RETRY);
        } else {
            std::thread::sleep(IDLE_PAUSE);
        }
    }
}

fn dispatch(engine: &Engine, state: &SpyState) {
    for (control, down) in spy_transitions(state) {
        engine.inject_control(control, down);
    }
}

/// Control transitions for one spy bitmap change. Bits 0-2 are the OS-visible
/// primary buttons already handled by the low-level hook, so they are skipped.
pub(crate) fn spy_transitions(state: &SpyState) -> Vec<(&'static str, bool)> {
    let mut events = Vec::with_capacity(state.pressed_bits.len() + state.released_bits.len());
    for bit in &state.pressed_bits {
        if let Some(control) = g502_spy_bit_control(*bit) {
            events.push((control, true));
        }
    }
    for bit in &state.released_bits {
        if let Some(control) = g502_spy_bit_control(*bit) {
            events.push((control, false));
        }
    }
    events
}

/// Claims host mode and restores the native five-button table. Returns true
/// when the device was moved into host mode by this call.
fn claim_host_mode(mouse: &mut Mouse) -> bool {
    let before = mouse.read_onboard_mode();
    let after = mouse.ensure_host_mode();
    let claimed = before != Some(0x02) && matches!(after, Ok(Some(0x02)));
    if let Err(error) = mouse.ensure_native_buttons() {
        eprintln!("[hy4flash] spy: native button table check failed: {error}");
    }
    if claimed {
        eprintln!("[hy4flash] spy: host mode claimed (was {before:?})");
    }
    claimed
}

fn arm_spy(mouse: &mut Mouse) {
    match mouse.start_spy() {
        Ok(info) => eprintln!(
            "[hy4flash] spy: armed buttons={} mode={}",
            info.button_count, info.mode
        ),
        Err(error) => eprintln!("[hy4flash] spy: arm failed: {error}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skips_primary_buttons_and_maps_firmware_buttons() {
        let state = SpyState {
            bitmap: 0x0128,
            pressed_bits: vec![0, 5, 8],
            released_bits: vec![1, 3],
        };
        assert_eq!(
            spy_transitions(&state),
            vec![
                ("mouse.sniper", true),
                ("mouse.profile", true),
                ("mouse.back", false),
            ]
        );
    }

    #[test]
    fn maps_every_spy_only_g502_button() {
        let state = SpyState {
            bitmap: 0x07e0,
            pressed_bits: vec![5, 6, 7, 8, 9, 10],
            released_bits: Vec::new(),
        };
        let controls: Vec<&str> = spy_transitions(&state)
            .into_iter()
            .map(|(control, _)| control)
            .collect();
        assert_eq!(
            controls,
            vec![
                "mouse.sniper",
                "mouse.dpi_down",
                "mouse.dpi_up",
                "mouse.profile",
                "wheel.right",
                "wheel.left",
            ]
        );
    }
}
