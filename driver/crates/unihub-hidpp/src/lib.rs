mod client;
mod frame;
mod mouse;
mod onboard_action;
mod onboard_assignments;

pub use client::{HidppDevice, Notification};
pub use frame::{Incoming, Parsed};
pub use mouse::{
    DpiInfo, EffectInfo, G502_ONBOARD_BUTTONS, LightingInfo, LightingZoneInfo, Mouse,
    OnboardButton, OnboardInfo, OnboardProfile, OnboardSector, OnboardSnapshot, OnboardWriteResult,
    ReportRateInfo, SpyInfo, SpyState, g502_control_for_onboard_button, g502_onboard_button_index,
    g502_spy_bit_control, parse_onboard_profile,
};
pub use onboard_action::{OnboardActionError, encode_onboard_action, vk_to_hid_usage};
pub use onboard_assignments::{
    OnboardAssignmentError, OnboardAssignmentPatch, patch_g502_format2_assignments,
};

pub const LOGITECH_VENDOR_ID: u16 = 0x046d;
pub const HIDPP_USAGE_PAGE: u16 = 0xff00;
pub const HIDPP_LONG_USAGE: u16 = 0x0002;
pub const SWID: u8 = 0x0b;
