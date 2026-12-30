pub mod action;
pub mod config;
pub mod controls;
pub mod device;
pub mod macros;
pub mod profile;
pub mod scripts;
pub mod wheel;

pub use action::{
    Action, DpiCommand, Key, MediaCommand, Modifier, MouseButton, PressMode, ProfileTarget,
    SystemCommand,
};
pub use config::{AppSettings, Config, ConfigError, SCHEMA_VERSION};
pub use device::{
    BatteryState, ControlDescriptor, ControlGroup, DeviceCapabilities, DeviceDescriptor, DpiRange,
    LightingZoneDescriptor, RuntimeSnapshot, builtin_controls,
};
pub use macros::{Macro, MacroEvent, MacroPhase, MacroPlayback, MacroSequences, MacroStep};
pub use profile::{
    AppLink, Application, Assignments, DESKTOP_APPLICATION_ID, DpiSettings, LightingEffect,
    LightingSettings, LightingZone, Profile,
};
pub use scripts::Script;
pub use wheel::{
    MAX_CATEGORY_COMMANDS, MAX_WHEEL_SLICES, MIN_CATEGORY_COMMANDS, MIN_WHEEL_SLICES,
    WHEEL_SLICE_COUNT, WheelPlacement, WheelSettings, WheelSlice, WheelSliceKind, WheelWing,
};
