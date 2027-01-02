//! Hook health telemetry and watchdog thresholds.
//!
//! Every value is real measured data; no placeholder numbers are ever emitted.

use serde::{Deserialize, Serialize};

/// Hard cap for a WH_MOUSE_LL / WH_KEYBOARD_LL callback.
/// Windows removes a stuck low-level hook after LowLevelHooksTimeout (~300 ms).
pub const HOOK_CALLBACK_BUDGET_US: u64 = 1_000;
pub const WATCHDOG_INTERVAL_MS: u64 = 1_000;
pub const WATCHDOG_REINSTALL_TARGET_MS: u64 = 50;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct HookHealth {
    pub hook_installed: bool,
    pub hook_thread_alive: bool,
    pub callback_p99_us: Option<u64>,
    pub callback_max_us: Option<u64>,
    pub dropped_events: u64,
    pub watchdog_restarts: u64,
    pub uptime_sec: u64,
    pub driver_rss_kb: Option<u64>,
    pub last_hook_lost_at: Option<String>,
    /// True while Ctrl+Alt+Shift+R (or the Settings button) bypasses remapping.
    #[serde(default)]
    pub rebind_active: bool,
    /// True while the focused application has "Raw mouse buttons (game mode)" on.
    #[serde(default)]
    pub game_mode_active: bool,
}

impl HookHealth {
    /// True when the driver is meeting the Stability-Contract.md budget.
    pub fn is_healthy(&self) -> bool {
        self.hook_installed
            && self.hook_thread_alive
            && self.callback_p99_us.is_none_or(|p99| p99 <= HOOK_CALLBACK_BUDGET_US)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unhealthy_when_hook_missing() {
        assert!(!HookHealth::default().is_healthy());
        assert!(HookHealth {
            hook_installed: true,
            hook_thread_alive: true,
            callback_p99_us: Some(80),
            ..Default::default()
        }
        .is_healthy());
    }
}
