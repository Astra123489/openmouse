//! HY 4.1 Flash resident driver core.
//!
//! Design contract: see ../../vault/Stability-Contract.md and
//! ../../vault/Architecture-Decision.md.
//!
//! This crate is the foundation for Phase 2. It currently implements the shared
//! data model, the auto-detection registry and the IPC wire protocol. The
//! Windows hook thread, HID backends and watchdog are implemented in Phase 2.

pub mod backends;
pub mod detect;
pub mod health;
pub mod ipc;
pub mod ipc_win;
pub mod registry;
pub mod runtime;
pub mod spy;
pub mod tray;

use serde::{Deserialize, Serialize};

/// Stable identifier for a physically detected mouse.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct DeviceId(pub String);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Connection {
    Usb,
    Receiver2_4G,
    Bluetooth,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SupportLevel {
    Verified,
    Experimental,
    ReadOnly,
    Unsupported,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Capabilities {
    pub dpi: bool,
    pub polling_rate: bool,
    pub lighting: bool,
    pub button_remap: bool,
    pub macros: bool,
    pub onboard_profiles: bool,
    pub battery: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ButtonInfo {
    pub id: String,
    pub label: String,
    pub group: String,
    pub supported: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DetectedDevice {
    pub id: DeviceId,
    pub name: String,
    pub vendor: String,
    pub vid: u16,
    pub pid: u16,
    pub usage_page: u16,
    pub usage: u16,
    pub connection: Connection,
    pub support: SupportLevel,
    pub capabilities: Capabilities,
    pub buttons: Vec<ButtonInfo>,
    pub battery: Option<u8>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn support_level_serializes_snake_case() {
        assert_eq!(
            serde_json::to_string(&SupportLevel::ReadOnly).unwrap(),
            "\"read_only\""
        );
    }
}
