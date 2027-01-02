//! Stable identifiers for physical controls.
//!
//! Built-in controls are shared by every mouse. Vendor controls use the
//! `hidpp.<4 hex digits>` form so profiles stay portable.

pub const MOUSE_LEFT: &str = "mouse.left";
pub const MOUSE_RIGHT: &str = "mouse.right";
pub const MOUSE_MIDDLE: &str = "mouse.middle";
pub const MOUSE_BACK: &str = "mouse.back";
pub const MOUSE_FORWARD: &str = "mouse.forward";
pub const WHEEL_UP: &str = "wheel.up";
pub const WHEEL_DOWN: &str = "wheel.down";
pub const WHEEL_LEFT: &str = "wheel.left";
pub const WHEEL_RIGHT: &str = "wheel.right";

pub const HIDPP_PREFIX: &str = "hidpp.";

/// Physical buttons that Windows delivers as native mouse button events and
/// that a game's rebinder can therefore capture directly. Firmware-only
/// controls (DPI Up/Down, DPI Shift, Profile Cycle, tilt) have no native
/// Windows event and cannot be passed through to a game.
pub const NATIVE_BUTTON_CONTROLS: &[&str] = &[
    MOUSE_LEFT,
    MOUSE_RIGHT,
    MOUSE_MIDDLE,
    MOUSE_BACK,
    MOUSE_FORWARD,
];

pub fn is_native_button(id: &str) -> bool {
    NATIVE_BUTTON_CONTROLS.contains(&id)
}


pub fn hidpp_control(control_id: u16) -> String {
    format!("{HIDPP_PREFIX}{control_id:04x}")
}

pub fn parse_hidpp_control(id: &str) -> Option<u16> {
    let raw = id.strip_prefix(HIDPP_PREFIX)?;
    u16::from_str_radix(raw, 16).ok()
}

pub fn is_builtin(id: &str) -> bool {
    matches!(
        id,
        MOUSE_LEFT
            | MOUSE_RIGHT
            | MOUSE_MIDDLE
            | MOUSE_BACK
            | MOUSE_FORWARD
            | WHEEL_UP
            | WHEEL_DOWN
            | WHEEL_LEFT
            | WHEEL_RIGHT
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hidpp_ids_round_trip() {
        let id = hidpp_control(0x0053);
        assert_eq!(id, "hidpp.0053");
        assert_eq!(parse_hidpp_control(&id), Some(0x0053));
        assert_eq!(parse_hidpp_control("hidpp.zzzz"), None);
        assert_eq!(parse_hidpp_control("mouse.back"), None);
    }
}
