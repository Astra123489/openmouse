//! Line-delimited JSON IPC between the resident driver and the on-demand UI.
//!
//! Transport: Windows named pipe `\\.\pipe\hy4flash` (implemented in Phase 2).
//! The driver never depends on the UI being connected; the UI is a subscriber
//! that connects only while the user has the config window open.

use serde::{Deserialize, Serialize};
use crate::{DetectedDevice, health::HookHealth};

pub const PIPE_NAME: &str = r"\\.\pipe\hy4flash";
pub const PROTOCOL_VERSION: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ClientMessage {
    Hello { protocol_version: u32 },
    GetState,
    GetConfig,
    SelectProfile { device_id: String, profile_id: String },
    SetSuspended { suspended: bool },
    /// Temporarily pass raw physical mouse buttons through (30 s) so a game's
    /// rebinder sees the real button instead of an injected keyboard shortcut.
    StartRebindMode,
    SetProfileLocked { locked: bool },
    UpdateConfig { config: serde_json::Value },
    DeviceCommand {
        device_id: String,
        command: String,
        value: serde_json::Value,
    },
    /// Test-only: accepted solely when HY4FLASH_TEST_HOOK_LOSS=1 is set at driver
    /// startup. Posts WM_QUIT to the hook thread so the watchdog recovery path
    /// can be verified against a real hook teardown.
    SimulateHookLoss,
    Ping,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ServerMessage {
    Hello {
        protocol_version: u32,
        driver_version: String,
        registry_version: String,
    },
    State {
        devices: Vec<DetectedDevice>,
        active_profile_id: Option<String>,
        health: HookHealth,
    },
    DevicesChanged {
        devices: Vec<DetectedDevice>,
    },
    HookHealth {
        health: HookHealth,
    },
    Config {
        config: serde_json::Value,
    },
    DeviceResult {
        device_id: String,
        command: String,
        data: serde_json::Value,
    },
    Pong,
    Error {
        code: String,
        message: String,
    },
}

pub fn encode<T: Serialize>(message: &T) -> Result<String, serde_json::Error> {
    let mut line = serde_json::to_string(message)?;
    line.push('\n');
    Ok(line)
}

pub fn decode_client(line: &str) -> Result<ClientMessage, serde_json::Error> {
    serde_json::from_str(line.trim_end_matches('\n'))
}

pub fn decode_server(line: &str) -> Result<ServerMessage, serde_json::Error> {
    serde_json::from_str(line.trim_end_matches('\n'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_client_message() {
        let line = encode(&ClientMessage::GetState).unwrap();
        assert!(matches!(decode_client(&line).unwrap(), ClientMessage::GetState));
    }
}
