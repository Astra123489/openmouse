use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::action::Action;
use crate::wheel::WheelSettings;

pub const DESKTOP_APPLICATION_ID: &str = "desktop";

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct AppLink {
    /// Executable file name or full path, matched case-insensitively.
    pub process: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title_contains: Option<String>,
}

impl AppLink {
    pub fn new(process: impl Into<String>) -> Self {
        Self {
            process: process.into(),
            title_contains: None,
        }
    }

    pub fn matches(&self, process_path: &str, window_title: &str) -> bool {
        if self.process.trim().is_empty() {
            return false;
        }
        let process_matches = if self.process.contains('\\') || self.process.contains('/') {
            self.process.eq_ignore_ascii_case(process_path)
        } else {
            file_name(process_path).eq_ignore_ascii_case(self.process.trim())
        };
        if !process_matches {
            return false;
        }
        match &self.title_contains {
            Some(filter) => window_title
                .to_ascii_lowercase()
                .contains(&filter.to_ascii_lowercase()),
            None => true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Application {
    pub id: String,
    pub name: String,
    /// Executable file name or full path. Empty for the desktop fallback.
    #[serde(default)]
    pub process: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title_contains: Option<String>,
    pub active_profile_id: String,
    pub default_profile_id: String,
    /// "Buttons left native for this app": physical mouse buttons passed
    /// straight through while this app is focused so its rebinder sees the
    /// real button instead of our injected shortcut. Other controls keep their
    /// UniHub assignments.
    #[serde(default)]
    pub native_controls: Vec<String>,
}

impl Application {
    pub fn desktop() -> Self {
        Self {
            id: DESKTOP_APPLICATION_ID.to_string(),
            name: "Desktop".to_string(),
            process: String::new(),
            title_contains: None,
            active_profile_id: String::new(),
            default_profile_id: String::new(),
            native_controls: Vec::new(),
        }
    }

    pub fn is_desktop(&self) -> bool {
        self.id == DESKTOP_APPLICATION_ID
    }

    pub fn matches(&self, process_path: &str, window_title: &str) -> bool {
        if self.is_desktop() || self.process.trim().is_empty() {
            return false;
        }
        let process_matches = if self.process.contains('\\') || self.process.contains('/') {
            self.process.eq_ignore_ascii_case(process_path)
        } else {
            file_name(process_path).eq_ignore_ascii_case(self.process.trim())
        };
        if !process_matches {
            return false;
        }
        match &self.title_contains {
            Some(filter) => window_title
                .to_ascii_lowercase()
                .contains(&filter.to_ascii_lowercase()),
            None => true,
        }
    }
}

fn file_name(path: &str) -> &str {
    path.rsplit(['\\', '/']).next().unwrap_or(path)
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct Assignments {
    #[serde(default)]
    pub default_layer: BTreeMap<String, Action>,
    #[serde(default)]
    pub shift_layer: BTreeMap<String, Action>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DpiSettings {
    pub levels: Vec<u16>,
    pub active: u8,
    pub shift: u8,
}

impl Default for DpiSettings {
    fn default() -> Self {
        Self {
            levels: vec![400, 800, 1600, 3200],
            active: 1,
            shift: 0,
        }
    }
}

impl DpiSettings {
    pub fn active_dpi(&self) -> u16 {
        self.levels
            .get(usize::from(self.active))
            .copied()
            .unwrap_or(800)
    }

    pub fn shift_dpi(&self) -> u16 {
        self.levels
            .get(usize::from(self.shift))
            .copied()
            .unwrap_or(400)
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LightingEffect {
    Off,
    Fixed,
    Breathing,
    ColorCycle,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LightingZone {
    pub effect: LightingEffect,
    /// RGB channels, 0-255.
    pub color: [u8; 3],
    /// 0-100.
    pub brightness: u8,
    /// Effect period in milliseconds.
    pub rate_ms: u16,
}

impl Default for LightingZone {
    fn default() -> Self {
        Self {
            effect: LightingEffect::Fixed,
            color: [0x00, 0xb8, 0xfc],
            brightness: 100,
            rate_ms: 8000,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LightingSettings {
    /// Keyed by stable zone name (for a G502 HERO: "primary" and "logo").
    #[serde(default)]
    pub zones: BTreeMap<String, LightingZone>,
}

impl Default for LightingSettings {
    fn default() -> Self {
        let mut zones = BTreeMap::new();
        zones.insert("primary".into(), LightingZone::default());
        zones.insert("logo".into(), LightingZone::default());
        Self { zones }
    }
}

impl LightingSettings {
    pub fn zone(&self, id: &str) -> Option<&LightingZone> {
        self.zones.get(id)
    }

    pub fn zone_mut(&mut self, id: &str) -> Option<&mut LightingZone> {
        self.zones.get_mut(id)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Profile {
    pub id: String,
    pub name: String,
    /// Application that owns this profile. Every profile belongs to exactly one app.
    pub application_id: String,
    #[serde(default)]
    pub assignments: Assignments,
    #[serde(default)]
    pub dpi: DpiSettings,
    #[serde(default)]
    pub lighting: LightingSettings,
    #[serde(default)]
    pub wheel: WheelSettings,
    #[serde(default)]
    pub report_rate: Option<u16>,
}

impl Profile {
    pub fn new(application_id: impl Into<String>, name: impl Into<String>) -> Self {
        Self {
            id: uuid::Uuid::new_v4().to_string(),
            name: name.into(),
            application_id: application_id.into(),
            assignments: Assignments::default(),
            dpi: DpiSettings::default(),
            lighting: LightingSettings::default(),
            wheel: WheelSettings::default(),
            report_rate: Some(1000),
        }
    }

    pub fn desktop() -> Self {
        let mut profile = Self::new(DESKTOP_APPLICATION_ID, "Default");
        profile.id = "desktop".to_string();
        profile
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_links_match_by_exe_or_path() {
        assert!(AppLink::new("chrome.exe").matches(r"C:\Program Files\Chrome\chrome.exe", ""));
        assert!(!AppLink::new("chrome.exe").matches(r"C:\Program Files\Code\code.exe", ""));
        assert!(AppLink::new(r"c:\Games\Game.exe").matches(r"C:\Games\Game.exe", "Whatever"));
        let mut link = AppLink::new("game.exe");
        link.title_contains = Some("[LIVE]".into());
        assert!(link.matches(r"D:\game.exe", "Match [live] 1"));
        assert!(!link.matches(r"D:\game.exe", "Match replay"));
    }

    #[test]
    fn invalid_window_title_filter_never_matches_empty() {
        let mut link = AppLink::new("game.exe");
        link.title_contains = Some("level".into());
        assert!(!link.matches(r"D:\game.exe", ""));
    }

    #[test]
    fn applications_match_by_process_and_title_but_not_desktop() {
        let mut app = Application::desktop();
        app.id = "code".into();
        app.name = "Code".into();
        app.process = "Code.exe".into();
        assert!(app.matches(r"C:\Program Files\Microsoft VS Code\Code.exe", ""));
        assert!(!app.matches(r"C:\Games\Game.exe", ""));
        app.title_contains = Some("project".into());
        assert!(app.matches(r"C:\Code.exe", "project — Visual Studio Code"));
        assert!(!app.matches(r"C:\Code.exe", "welcome"));
        app.process = r"c:\games\game.exe".into();
        assert!(app.matches(r"C:\Games\Game.exe", "project"));
        assert!(!Application::desktop().matches(r"C:\Windows\explorer.exe", ""));
    }
}
