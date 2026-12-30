//! Hardware protocol backends.
//!
//! Safety rule (from OpenMouse): only send known commands to known hardware.
//! Unknown devices are identified via the registry and remain read-only; no
//! speculative writes are ever sent.

use std::sync::Mutex;

use serde_json::{Value, json};
use unihub_hidpp::Mouse;

use crate::DetectedDevice;

pub const LOGITECH_VID: u16 = 0x046d;

pub fn supports_writes(device: &DetectedDevice) -> bool {
    device.vid == LOGITECH_VID && device.support != crate::SupportLevel::ReadOnly
}

/// Execute a verified device command. Returns real read-back data on success,
/// or a structured `codec_pending` error string for devices whose codec has
/// not been ported and hardware-verified yet.
///
/// `shared` is the single HID++ handle owned by the runtime: the button-spy
/// thread and commands take turns on it so HID++ responses are never consumed
/// by the wrong reader.
pub fn execute(
    device: &DetectedDevice,
    command: &str,
    value: &Value,
    shared: &Mutex<Option<Mouse>>,
) -> Result<Value, String> {
    if device.vid != LOGITECH_VID {
        return Err(format!(
            "codec_pending: {} ({:04x}:{:04x}) is registry-detected but its write codec is not yet ported and hardware-verified",
            device.name, device.vid, device.pid
        ));
    }

    let mut guard = shared
        .lock()
        .map_err(|_| "hidpp_busy: HID++ handle lock poisoned".to_string())?;
    if guard.is_none() {
        *guard = Some(Mouse::open().map_err(|e| format!("hidpp_open_failed: {e}"))?);
    }
    let result = match guard.as_mut() {
        Some(mouse) => run(mouse, command, value),
        None => Err("hidpp_open_failed: HID++ handle unavailable".into()),
    };
    if let Err(error) = &result {
        // Drop the shared handle on a HID++ failure so the next command and the
        // spy thread open a fresh connection (device sleep, reconnect, timeout).
        if error.starts_with("hidpp_") && !error.starts_with("hidpp_open_failed") {
            *guard = None;
        }
    }
    result
}

fn run(mouse: &mut Mouse, command: &str, value: &Value) -> Result<Value, String> {
    match command {
        "read_dpi" => {
            let info = mouse.read_dpi().map_err(|e| format!("hidpp_read_dpi: {e}"))?;
            Ok(json!({
                "dpi": info.current,
                "min": info.min,
                "max": info.max,
                "step": info.step,
                "default": info.default
            }))
        }
        "set_dpi" => {
            let dpi = value
                .get("dpi")
                .and_then(|v| v.as_u64())
                .ok_or("invalid_dpi: expected integer dpi")? as u16;
            let info = mouse.set_dpi(dpi).map_err(|e| format!("hidpp_set_dpi: {e}"))?;
            Ok(json!({
                "dpi": info.current,
                "min": info.min,
                "max": info.max,
                "step": info.step,
                "default": info.default
            }))
        }
        "read_report_rate" => {
            let info = mouse
                .read_report_rate()
                .map_err(|e| format!("hidpp_read_report_rate: {e}"))?;
            Ok(json!({
                "hz": info.current_hz,
                "supported_hz": info.supported_hz
            }))
        }
        "set_report_rate" => {
            let hz = value
                .get("hz")
                .and_then(|v| v.as_u64())
                .ok_or("invalid_rate: expected integer hz")? as u16;
            let info = mouse
                .set_report_rate(hz)
                .map_err(|e| format!("hidpp_set_report_rate: {e}"))?;
            Ok(json!({
                "hz": info.current_hz,
                "supported_hz": info.supported_hz
            }))
        }
        "read_lighting" => {
            let info = mouse
                .list_lighting()
                .map_err(|e| format!("hidpp_read_lighting: {e}"))?;
            let zones: Vec<Value> = info
                .zones
                .iter()
                .map(|z| {
                    json!({
                        "index": z.index,
                        "key": z.key,
                        "label": z.label,
                        "effects": z.effects.iter().map(|e| json!({
                            "slot": e.slot,
                            "effect_id": e.effect_id,
                            "name": e.name
                        })).collect::<Vec<_>>()
                    })
                })
                .collect();
            Ok(json!({ "zones": zones }))
        }
        _ => Err(format!("unknown_command: {command}")),
    }
}
