use serde::{Deserialize, Serialize};

use crate::controls::{self, WHEEL_DOWN, WHEEL_LEFT, WHEEL_RIGHT, WHEEL_UP};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ControlGroup {
    Primary,
    Side,
    Wheel,
    Dpi,
    Custom,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ControlDescriptor {
    pub id: String,
    pub label: String,
    pub group: ControlGroup,
}

impl ControlDescriptor {
    pub fn new(id: impl Into<String>, label: impl Into<String>, group: ControlGroup) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            group,
        }
    }
}

pub fn builtin_controls() -> Vec<ControlDescriptor> {
    use ControlGroup::*;
    vec![
        ControlDescriptor::new(controls::MOUSE_LEFT, "Left Click", Primary),
        ControlDescriptor::new(controls::MOUSE_RIGHT, "Right Click", Primary),
        ControlDescriptor::new(controls::MOUSE_MIDDLE, "Middle Click", Primary),
        ControlDescriptor::new(controls::MOUSE_BACK, "Back", Side),
        ControlDescriptor::new(controls::MOUSE_FORWARD, "Forward", Side),
        ControlDescriptor::new(WHEEL_UP, "Scroll Up", Wheel),
        ControlDescriptor::new(WHEEL_DOWN, "Scroll Down", Wheel),
        ControlDescriptor::new(WHEEL_LEFT, "Scroll Left", Wheel),
        ControlDescriptor::new(WHEEL_RIGHT, "Scroll Right", Wheel),
    ]
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct BatteryState {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub percent: Option<u8>,
    pub charging: bool,
    pub wired: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub voltage_mv: Option<u16>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct DpiRange {
    pub min: u16,
    pub max: u16,
    pub step: u16,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct DeviceCapabilities {
    pub dpi: bool,
    pub lighting: bool,
    pub report_rate: bool,
    pub battery: bool,
    pub hidpp: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dpi_range: Option<DpiRange>,
    #[serde(default)]
    pub report_rates_hz: Vec<u16>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LightingZoneDescriptor {
    pub id: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DeviceDescriptor {
    pub id: String,
    pub name: String,
    pub vendor: String,
    pub vendor_id: u16,
    pub product_id: u16,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub serial: Option<String>,
    pub transport: String,
    pub capabilities: DeviceCapabilities,
    pub controls: Vec<ControlDescriptor>,
    #[serde(default)]
    pub lighting_zones: Vec<LightingZoneDescriptor>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub battery: Option<BatteryState>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub firmware: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RuntimeSnapshot {
    pub agent_version: String,
    pub devices: Vec<DeviceDescriptor>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub active_device_id: Option<String>,
    pub active_profile_id: String,
    pub profile_locked: bool,
    pub suspended: bool,
    pub agent_elevated: bool,
    pub ghub_running: bool,
}
