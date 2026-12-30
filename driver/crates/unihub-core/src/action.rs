use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Modifier {
    Control,
    Shift,
    Alt,
    Meta,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Key {
    pub vk: u16,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
}

impl Key {
    pub fn new(vk: u16, label: impl Into<String>) -> Self {
        Self {
            vk,
            label: Some(label.into()),
        }
    }
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PressMode {
    #[default]
    Hold,
    Tap,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MouseButton {
    Left,
    Right,
    Middle,
    Back,
    Forward,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MediaCommand {
    PlayPause,
    NextTrack,
    PreviousTrack,
    Stop,
    Mute,
    VolumeUp,
    VolumeDown,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SystemCommand {
    Copy,
    Cut,
    Paste,
    Undo,
    Redo,
    SelectAll,
    Save,
    Print,
    BrowserBack,
    BrowserForward,
    BrowserRefresh,
    BrowserHome,
    Search,
    ShowDesktop,
    TaskView,
    Lock,
    Sleep,
    FileExplorer,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ProfileTarget {
    Next,
    Previous,
    Activate { profile_id: String },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DpiCommand {
    NextLevel,
    PreviousLevel,
    SetLevel { index: u8 },
    Shift { index: u8 },
}

/// What a physical control does when pressed.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Action {
    None,
    Key {
        key: Key,
        #[serde(default)]
        modifiers: Vec<Modifier>,
        #[serde(default)]
        mode: PressMode,
    },
    Mouse {
        button: MouseButton,
        #[serde(default)]
        mode: PressMode,
    },
    Macro {
        macro_id: String,
    },
    Media {
        command: MediaCommand,
    },
    System {
        command: SystemCommand,
    },
    Profile {
        target: ProfileTarget,
    },
    Dpi {
        command: DpiCommand,
    },
    Scroll {
        dx: i32,
        dy: i32,
    },
    Launch {
        path: String,
        #[serde(default)]
        args: Vec<String>,
    },
    Text {
        text: String,
    },
    /// Launch a Python script from the bundled runtime.
    RunScript {
        script_id: String,
    },
    /// Hold this control to use the G-Shift assignment layer.
    ShiftLayer,
    /// Hold this control to open the Macro Wheel; release to run the slice.
    Wheel,
}

impl Default for Action {
    fn default() -> Self {
        Self::None
    }
}

impl Action {
    pub fn references_macro(&self, macro_id: &str) -> bool {
        matches!(self, Action::Macro { macro_id: id } if id == macro_id)
    }

    pub fn references_script(&self, script_id: &str) -> bool {
        matches!(self, Action::RunScript { script_id: id } if id == script_id)
    }
}
