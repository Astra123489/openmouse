use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

use crate::action::Action;
use crate::macros::Macro;
use crate::profile::{
    AppLink, Application, Assignments, DESKTOP_APPLICATION_ID, DpiSettings, LightingSettings,
    Profile,
};
use crate::scripts::Script;

pub const SCHEMA_VERSION: u32 = 2;
const LEGACY_SCHEMA_VERSION: u32 = 1;
const MIN_DPI: u16 = 50;
const MAX_DPI: u16 = 25_600;
const MAX_DPI_LEVELS: usize = 5;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AppSettings {
    #[serde(default)]
    pub start_with_windows: bool,
    #[serde(default = "default_true")]
    pub start_minimized: bool,
    #[serde(default = "default_true")]
    pub close_to_tray: bool,
    #[serde(default = "default_true")]
    pub show_notifications: bool,
    /// Optional user-selected python.exe for scripts; None uses the bundled runtime.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub script_python_path: Option<String>,
    /// Config window visual skin: "unihub" (classic dark/cyan) or "nori" (matte dark/leaf green).
    #[serde(default = "default_ui_skin")]
    pub ui_skin: String,
}

fn default_true() -> bool {
    true
}

fn default_ui_skin() -> String {
    "unihub".to_string()
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            start_with_windows: false,
            start_minimized: true,
            close_to_tray: true,
            show_notifications: true,
            script_python_path: None,
            ui_skin: default_ui_skin(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Config {
    pub schema_version: u32,
    #[serde(default)]
    pub applications: Vec<Application>,
    pub profiles: Vec<Profile>,
    #[serde(default)]
    pub macros: Vec<Macro>,
    #[serde(default)]
    pub scripts: Vec<Script>,
    #[serde(default)]
    pub settings: AppSettings,
}

impl Default for Config {
    fn default() -> Self {
        let profile = Profile::desktop();
        let mut desktop = Application::desktop();
        desktop.active_profile_id = profile.id.clone();
        desktop.default_profile_id = profile.id.clone();
        Self {
            schema_version: SCHEMA_VERSION,
            applications: vec![desktop],
            profiles: vec![profile],
            macros: Vec::new(),
            scripts: Vec::new(),
            settings: AppSettings::default(),
        }
    }
}

impl Config {
    pub fn from_json(json: &str) -> Result<Self, ConfigError> {
        let value: serde_json::Value =
            serde_json::from_str(json).map_err(|err| ConfigError::Json(err.to_string()))?;
        let version = value
            .get("schema_version")
            .and_then(serde_json::Value::as_u64)
            .unwrap_or(0) as u32;
        let config = match version {
            LEGACY_SCHEMA_VERSION => {
                let legacy: ConfigV1 = serde_json::from_value(value)
                    .map_err(|err| ConfigError::Json(err.to_string()))?;
                migrate_v1(legacy)
            }
            SCHEMA_VERSION => {
                serde_json::from_value(value).map_err(|err| ConfigError::Json(err.to_string()))?
            }
            found => {
                return Err(ConfigError::UnsupportedSchema {
                    found,
                    supported: SCHEMA_VERSION,
                });
            }
        };
        config.validate()?;
        Ok(config)
    }

    pub fn to_json_pretty(&self) -> Result<String, ConfigError> {
        self.validate()?;
        serde_json::to_string_pretty(self).map_err(|err| ConfigError::Json(err.to_string()))
    }

    pub fn application(&self, id: &str) -> Option<&Application> {
        self.applications.iter().find(|app| app.id == id)
    }

    pub fn desktop_application(&self) -> Option<&Application> {
        self.application(DESKTOP_APPLICATION_ID)
    }

    pub fn profile(&self, id: &str) -> Option<&Profile> {
        self.profiles.iter().find(|profile| profile.id == id)
    }

    pub fn profiles_for_application(&self, application_id: &str) -> Vec<&Profile> {
        self.profiles
            .iter()
            .filter(|profile| profile.application_id == application_id)
            .collect()
    }

    pub fn desktop_profile(&self) -> Option<&Profile> {
        let app = self.desktop_application()?;
        self.profile(&app.active_profile_id)
    }

    pub fn macro_by_id(&self, id: &str) -> Option<&Macro> {
        self.macros.iter().find(|mac| mac.id == id)
    }

    pub fn script_by_id(&self, id: &str) -> Option<&Script> {
        self.scripts.iter().find(|script| script.id == id)
    }

    /// The desktop application is the fallback when no application matches.
    pub fn resolve_application(
        &self,
        process_path: &str,
        window_title: &str,
    ) -> Option<&Application> {
        self.applications
            .iter()
            .find(|app| app.matches(process_path, window_title))
            .or_else(|| self.desktop_application())
    }

    pub fn resolve_profile(&self, process_path: &str, window_title: &str) -> Option<&Profile> {
        let app = self.resolve_application(process_path, window_title)?;
        self.profile(&app.active_profile_id)
    }

    pub fn validate(&self) -> Result<(), ConfigError> {
        if self.schema_version != SCHEMA_VERSION {
            return Err(ConfigError::UnsupportedSchema {
                found: self.schema_version,
                supported: SCHEMA_VERSION,
            });
        }
        if self.applications.is_empty() {
            return Err(ConfigError::NoApplications);
        }
        if self.profiles.is_empty() {
            return Err(ConfigError::NoProfiles);
        }

        let mut application_ids = HashSet::new();
        let mut desktop_count = 0;
        let mut matchers = HashMap::new();
        for app in &self.applications {
            if app.id.trim().is_empty() {
                return Err(ConfigError::EmptyApplicationId);
            }
            if app.name.trim().is_empty() {
                return Err(ConfigError::EmptyApplicationName(app.id.clone()));
            }
            if !application_ids.insert(app.id.as_str()) {
                return Err(ConfigError::DuplicateApplicationId(app.id.clone()));
            }
            if app.is_desktop() {
                desktop_count += 1;
                continue;
            }
            if app.process.trim().is_empty() {
                return Err(ConfigError::EmptyAppProcess {
                    application: app.name.clone(),
                });
            }
            let key = (
                app.process.trim().to_ascii_lowercase(),
                app.title_contains
                    .as_ref()
                    .map(|title| title.trim().to_ascii_lowercase())
                    .filter(|title| !title.is_empty()),
            );
            if let Some(existing) = matchers.insert(key, app.name.clone()) {
                return Err(ConfigError::DuplicateApplicationMatcher {
                    application: app.name.clone(),
                    existing,
                    process: app.process.clone(),
                });
            }
        }
        if desktop_count != 1 {
            return Err(ConfigError::MissingDesktopApplication);
        }

        let mut profile_ids = HashSet::new();
        let mut profiles_per_app: HashMap<&str, usize> = HashMap::new();
        for profile in &self.profiles {
            if profile.name.trim().is_empty() {
                return Err(ConfigError::EmptyProfileName(profile.id.clone()));
            }
            if !profile_ids.insert(profile.id.as_str()) {
                return Err(ConfigError::DuplicateProfileId(profile.id.clone()));
            }
            if self.application(&profile.application_id).is_none() {
                return Err(ConfigError::MissingApplication {
                    profile: profile.name.clone(),
                    application: profile.application_id.clone(),
                });
            }
            *profiles_per_app
                .entry(profile.application_id.as_str())
                .or_default() += 1;
            validate_dpi(profile)?;
            let mut actions: Vec<&Action> = profile
                .assignments
                .default_layer
                .values()
                .chain(profile.assignments.shift_layer.values())
                .collect();
            actions.extend(profile.wheel.actions());
            for action in actions {
                if let Action::Macro { macro_id } = action {
                    if self.macro_by_id(macro_id).is_none() {
                        return Err(ConfigError::MissingMacro {
                            profile: profile.name.clone(),
                            macro_id: macro_id.clone(),
                        });
                    }
                }
                if let Action::RunScript { script_id } = action {
                    if self.script_by_id(script_id).is_none() {
                        return Err(ConfigError::MissingScript {
                            profile: profile.name.clone(),
                            script_id: script_id.clone(),
                        });
                    }
                }
            }
        }

        for app in &self.applications {
            if profiles_per_app.get(app.id.as_str()).copied().unwrap_or(0) == 0 {
                return Err(ConfigError::MissingApplicationProfile {
                    application: app.name.clone(),
                });
            }
            for (role, profile_id) in [
                ("active", &app.active_profile_id),
                ("default", &app.default_profile_id),
            ] {
                match self.profile(profile_id) {
                    Some(profile) if profile.application_id == app.id => {}
                    _ => {
                        return Err(ConfigError::InvalidApplicationProfile {
                            application: app.name.clone(),
                            role,
                            profile: profile_id.clone(),
                        });
                    }
                }
            }
        }

        let mut macro_ids = HashSet::new();
        for mac in &self.macros {
            if mac.name.trim().is_empty() {
                return Err(ConfigError::EmptyMacroName(mac.id.clone()));
            }
            if !macro_ids.insert(mac.id.as_str()) {
                return Err(ConfigError::DuplicateMacroId(mac.id.clone()));
            }
        }

        let mut script_ids = HashSet::new();
        for script in &self.scripts {
            if script.id.trim().is_empty() {
                return Err(ConfigError::EmptyScriptId);
            }
            if script.name.trim().is_empty() {
                return Err(ConfigError::EmptyScriptName(script.id.clone()));
            }
            if !script_ids.insert(script.id.as_str()) {
                return Err(ConfigError::DuplicateScriptId(script.id.clone()));
            }
        }

        Ok(())
    }
}

fn validate_dpi(profile: &Profile) -> Result<(), ConfigError> {
    let dpi = &profile.dpi;
    if dpi.levels.is_empty() || dpi.levels.len() > MAX_DPI_LEVELS {
        return Err(ConfigError::InvalidDpi {
            profile: profile.name.clone(),
            reason: format!("must have 1-{MAX_DPI_LEVELS} levels"),
        });
    }
    if dpi
        .levels
        .iter()
        .any(|value| !(MIN_DPI..=MAX_DPI).contains(value))
    {
        return Err(ConfigError::InvalidDpi {
            profile: profile.name.clone(),
            reason: format!("levels must be between {MIN_DPI} and {MAX_DPI}"),
        });
    }
    if usize::from(dpi.active) >= dpi.levels.len() {
        return Err(ConfigError::InvalidDpi {
            profile: profile.name.clone(),
            reason: "active level is out of range".into(),
        });
    }
    if usize::from(dpi.shift) >= dpi.levels.len() {
        return Err(ConfigError::InvalidDpi {
            profile: profile.name.clone(),
            reason: "shift level is out of range".into(),
        });
    }
    if let Some(rate) = profile.report_rate {
        if !(125..=8000).contains(&rate) {
            return Err(ConfigError::InvalidReportRate {
                profile: profile.name.clone(),
                rate,
            });
        }
    }
    if profile.lighting.zones.is_empty() {
        return Err(ConfigError::InvalidLighting {
            profile: profile.name.clone(),
        });
    }
    for (zone_id, zone) in &profile.lighting.zones {
        if zone_id.trim().is_empty()
            || zone.brightness > 100
            || !(100..=20_000).contains(&zone.rate_ms)
        {
            return Err(ConfigError::InvalidLighting {
                profile: profile.name.clone(),
            });
        }
    }
    Ok(())
}

#[derive(Debug, Deserialize)]
struct ConfigV1 {
    #[serde(default)]
    #[allow(dead_code)]
    schema_version: u32,
    #[serde(default)]
    default_profile_id: String,
    #[serde(default)]
    profiles: Vec<ProfileV1>,
    #[serde(default)]
    macros: Vec<Macro>,
    #[serde(default)]
    settings: AppSettings,
}

#[derive(Debug, Clone, Deserialize)]
struct ProfileV1 {
    #[serde(default)]
    id: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    apps: Vec<AppLink>,
    #[serde(default)]
    assignments: Assignments,
    #[serde(default)]
    dpi: DpiSettings,
    #[serde(default)]
    lighting: LightingSettings,
    #[serde(default)]
    report_rate: Option<u16>,
}

impl ProfileV1 {
    fn into_profile(self, id: String, application_id: String) -> Profile {
        Profile {
            id,
            name: if self.name.trim().is_empty() {
                "Profile".to_string()
            } else {
                self.name
            },
            application_id,
            assignments: self.assignments,
            dpi: self.dpi,
            lighting: self.lighting,
            wheel: crate::wheel::WheelSettings::default(),
            report_rate: self.report_rate,
        }
    }
}

/// Schema v1 had one global profile list and profiles could link many apps.
/// Schema v2 makes applications own profiles, so every app link becomes an
/// app with its own copies of the profiles that pointed at it.
fn migrate_v1(v1: ConfigV1) -> Config {
    let ConfigV1 {
        default_profile_id,
        profiles: legacy_profiles,
        macros,
        settings,
        ..
    } = v1;

    let scripts = Vec::new();
    let mut applications: Vec<Application> = Vec::new();
    let mut app_profile_ids: Vec<Vec<String>> = Vec::new();
    let mut app_preferred: Vec<Option<String>> = Vec::new();
    let mut app_keys: HashMap<(String, Option<String>), usize> = HashMap::new();
    let mut profiles: Vec<Profile> = Vec::new();
    let mut used_profile_ids: HashSet<String> = HashSet::new();
    let mut desktop_candidates: Vec<ProfileV1> = Vec::new();

    for source in &legacy_profiles {
        if source.apps.is_empty() {
            desktop_candidates.push(source.clone());
            continue;
        }
        for link in &source.apps {
            let process = link.process.trim();
            if process.is_empty() {
                continue;
            }
            let title = link
                .title_contains
                .as_ref()
                .map(|value| value.trim())
                .filter(|value| !value.is_empty())
                .map(str::to_string);
            let key = (
                process.to_ascii_lowercase(),
                title.as_ref().map(|value| value.to_ascii_lowercase()),
            );
            let index = if let Some(&index) = app_keys.get(&key) {
                index
            } else {
                applications.push(Application {
                    id: Uuid::new_v4().to_string(),
                    name: application_name(process),
                    process: process.to_string(),
                    title_contains: title,
                    active_profile_id: String::new(),
                    default_profile_id: String::new(),
                    native_controls: Vec::new(),
                });
                app_profile_ids.push(Vec::new());
                app_preferred.push(None);
                app_keys.insert(key, applications.len() - 1);
                applications.len() - 1
            };
            let application_id = applications[index].id.clone();
            let profile_id = unique_profile_id(&mut used_profile_ids, &source.id);
            profiles.push(
                source
                    .clone()
                    .into_profile(profile_id.clone(), application_id),
            );
            app_profile_ids[index].push(profile_id.clone());
            if source.id == default_profile_id && app_preferred[index].is_none() {
                app_preferred[index] = Some(profile_id);
            }
        }
    }

    let desktop_has_default = desktop_candidates
        .iter()
        .any(|profile| profile.id == default_profile_id);
    let mut desktop_profiles = Vec::new();
    for source in &desktop_candidates {
        let id = unique_profile_id(&mut used_profile_ids, &source.id);
        desktop_profiles.push(
            source
                .clone()
                .into_profile(id, DESKTOP_APPLICATION_ID.into()),
        );
    }
    if !desktop_has_default {
        let source = legacy_profiles
            .iter()
            .find(|profile| profile.id == default_profile_id)
            .or_else(|| legacy_profiles.first());
        if let Some(source) = source {
            let id = unique_profile_id(&mut used_profile_ids, "desktop");
            desktop_profiles.push(
                source
                    .clone()
                    .into_profile(id, DESKTOP_APPLICATION_ID.into()),
            );
        }
    }
    if desktop_profiles.is_empty() {
        let profile = Profile::desktop();
        used_profile_ids.insert(profile.id.clone());
        desktop_profiles.push(profile);
    }
    let desktop_active = if desktop_has_default {
        desktop_profiles
            .iter()
            .find(|profile| profile.id == default_profile_id)
            .map(|profile| profile.id.clone())
    } else {
        None
    }
    .or_else(|| desktop_profiles.first().map(|profile| profile.id.clone()))
    .unwrap_or_default();
    profiles.extend(desktop_profiles);

    for (index, app) in applications.iter_mut().enumerate() {
        let active = app_preferred[index]
            .clone()
            .or_else(|| app_profile_ids[index].first().cloned())
            .unwrap_or_default();
        app.active_profile_id = active.clone();
        app.default_profile_id = active;
    }

    let mut desktop = Application::desktop();
    desktop.active_profile_id = desktop_active.clone();
    desktop.default_profile_id = desktop_active;
    applications.push(desktop);

    Config {
        schema_version: SCHEMA_VERSION,
        applications,
        profiles,
        macros,
        scripts,
        settings,
    }
}

fn unique_profile_id(used: &mut HashSet<String>, preferred: &str) -> String {
    let preferred = preferred.trim();
    if !preferred.is_empty() && used.insert(preferred.to_string()) {
        return preferred.to_string();
    }
    let id = Uuid::new_v4().to_string();
    used.insert(id.clone());
    id
}

fn application_name(process: &str) -> String {
    let file = process.rsplit(['\\', '/']).next().unwrap_or(process).trim();
    let lower = file.to_ascii_lowercase();
    let stem = if lower.ends_with(".exe") {
        file[..file.len() - 4].trim()
    } else {
        file
    };
    if stem.is_empty() {
        "Application".to_string()
    } else {
        stem.to_string()
    }
}

#[derive(Debug, Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("unsupported schema version {found}; this build supports {supported}")]
    UnsupportedSchema { found: u32, supported: u32 },
    #[error("no applications configured")]
    NoApplications,
    #[error("no profiles configured")]
    NoProfiles,
    #[error("desktop application is missing")]
    MissingDesktopApplication,
    #[error("application id is empty")]
    EmptyApplicationId,
    #[error("application name is empty: {0}")]
    EmptyApplicationName(String),
    #[error("duplicate application id: {0}")]
    DuplicateApplicationId(String),
    #[error("applications '{application}' and '{existing}' both match {process}")]
    DuplicateApplicationMatcher {
        application: String,
        existing: String,
        process: String,
    },
    #[error("application '{application}' has no profiles")]
    MissingApplicationProfile { application: String },
    #[error("application '{application}' has invalid {role} profile '{profile}'")]
    InvalidApplicationProfile {
        application: String,
        role: &'static str,
        profile: String,
    },
    #[error("profile '{profile}' references missing application {application}")]
    MissingApplication {
        profile: String,
        application: String,
    },
    #[error("duplicate profile id: {0}")]
    DuplicateProfileId(String),
    #[error("duplicate macro id: {0}")]
    DuplicateMacroId(String),
    #[error("profile name is empty: {0}")]
    EmptyProfileName(String),
    #[error("macro name is empty: {0}")]
    EmptyMacroName(String),
    #[error("application '{application}' has an empty executable")]
    EmptyAppProcess { application: String },
    #[error("profile '{profile}' has invalid DPI settings: {reason}")]
    InvalidDpi { profile: String, reason: String },
    #[error("profile '{profile}' has invalid report rate: {rate}")]
    InvalidReportRate { profile: String, rate: u16 },
    #[error("profile '{profile}' has invalid lighting settings")]
    InvalidLighting { profile: String },
    #[error("profile '{profile}' references missing macro {macro_id}")]
    MissingMacro { profile: String, macro_id: String },
    #[error("profile '{profile}' references missing script {script_id}")]
    MissingScript { profile: String, script_id: String },
    #[error("duplicate script id: {0}")]
    DuplicateScriptId(String),
    #[error("script id is empty")]
    EmptyScriptId,
    #[error("script name is empty: {0}")]
    EmptyScriptName(String),
    #[error("invalid config json: {0}")]
    Json(String),
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::action::Action;
    use crate::profile::DpiSettings;
    use std::collections::BTreeMap;

    fn add_app(config: &mut Config, id: &str, name: &str, process: &str) -> String {
        let mut profile = Profile::new(id, "Default");
        profile.id = format!("{id}-profile");
        let profile_id = profile.id.clone();
        config.profiles.push(profile);
        config.applications.push(Application {
            id: id.into(),
            name: name.into(),
            process: process.into(),
            title_contains: None,
            active_profile_id: profile_id.clone(),
            default_profile_id: profile_id.clone(),
            native_controls: Vec::new(),
        });
        profile_id
    }

    #[test]
    fn default_config_is_valid_and_round_trips() {
        let config = Config::default();
        config.validate().unwrap();
        let json = config.to_json_pretty().unwrap();
        let decoded = Config::from_json(&json).unwrap();
        assert_eq!(decoded, config);
        assert_eq!(decoded.schema_version, 2);
        assert_eq!(
            decoded.desktop_application().unwrap().active_profile_id,
            "desktop"
        );
    }

    #[test]
    fn rejects_invalid_application_references() {
        let mut config = Config::default();
        config.profiles[0].application_id = "nope".into();
        assert!(matches!(
            config.validate(),
            Err(ConfigError::MissingApplication { .. })
        ));

        let mut config = Config::default();
        config.applications[0].active_profile_id = "ghost".into();
        assert!(matches!(
            config.validate(),
            Err(ConfigError::InvalidApplicationProfile { .. })
        ));

        let mut config = Config::default();
        config.applications.clear();
        assert!(matches!(
            config.validate(),
            Err(ConfigError::NoApplications)
        ));
    }

    #[test]
    fn rejects_invalid_dpi() {
        let mut config = Config::default();
        config.profiles[0].dpi = DpiSettings {
            levels: vec![0, 800],
            active: 0,
            shift: 0,
        };
        assert!(matches!(
            config.validate(),
            Err(ConfigError::InvalidDpi { .. })
        ));

        config.profiles[0].dpi = DpiSettings {
            levels: vec![800, 1600],
            active: 3,
            shift: 0,
        };
        assert!(matches!(
            config.validate(),
            Err(ConfigError::InvalidDpi { .. })
        ));
    }

    #[test]
    fn rejects_assignment_to_missing_macro() {
        let mut config = Config::default();
        let mut assignments = BTreeMap::new();
        assignments.insert(
            "mouse.back".to_string(),
            Action::Macro {
                macro_id: "ghost".into(),
            },
        );
        config.profiles[0].assignments.default_layer = assignments;
        assert!(matches!(
            config.validate(),
            Err(ConfigError::MissingMacro { .. })
        ));
    }

    #[test]
    fn validates_scripts_and_their_assignments() {
        let mut config = Config::default();
        config.scripts.push(Script {
            id: "hello".into(),
            name: "Hello".into(),
            code: "print('hello')".into(),
        });
        config.profiles[0].assignments.default_layer.insert(
            "mouse.back".into(),
            Action::RunScript {
                script_id: "hello".into(),
            },
        );
        config.validate().unwrap();

        config.scripts.clear();
        assert!(matches!(
            config.validate(),
            Err(ConfigError::MissingScript { .. })
        ));

        config.profiles[0].assignments.default_layer.clear();
        config.scripts.push(Script {
            id: "hello".into(),
            name: "  ".into(),
            code: String::new(),
        });
        assert!(matches!(
            config.validate(),
            Err(ConfigError::EmptyScriptName(_))
        ));
    }

    #[test]
    fn resolves_each_app_active_profile_before_desktop() {
        let mut config = Config::default();
        let first = add_app(&mut config, "game", "Game", "game.exe");
        let mut second = Profile::new("game", "Raid");
        second.id = "game-raid".into();
        let second_id = second.id.clone();
        config.profiles.push(second);
        assert_eq!(first, "game-profile");
        config.applications.last_mut().unwrap().active_profile_id = second_id;

        let resolved = config
            .resolve_profile(r"C:\Games\game.exe", "Game")
            .unwrap();
        assert_eq!(resolved.name, "Raid");
        let fallback = config
            .resolve_profile(r"C:\Windows\explorer.exe", "")
            .unwrap();
        assert_eq!(fallback.name, "Default");
    }

    #[test]
    fn rejects_duplicate_application_matchers() {
        let mut config = Config::default();
        add_app(&mut config, "game", "Game", "game.exe");
        add_app(&mut config, "game2", "Game 2", "GAME.EXE");
        assert!(matches!(
            config.validate(),
            Err(ConfigError::DuplicateApplicationMatcher { .. })
        ));
    }

    #[test]
    fn migrates_legacy_app_links_into_app_owned_profiles() {
        let json = r#"{
          "schema_version": 1,
          "default_profile_id": "desktop",
          "profiles": [
            {"id":"desktop","name":"Desktop","apps":[],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[800],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000},
            {"id":"editing","name":"Editing","apps":[{"process":"Resolve.exe"}],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[1600],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000},
            {"id":"game","name":"Game","apps":[{"process":"game.exe"},{"process":"launcher.exe"}],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[3200],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000}
          ],
          "macros": [],
          "settings": {}
        }"#;
        let config = Config::from_json(json).unwrap();
        config.validate().unwrap();
        assert_eq!(config.applications.len(), 4);
        assert_eq!(config.profiles.len(), 4);
        assert_eq!(config.desktop_profile().unwrap().id, "desktop");
        assert_eq!(
            config
                .applications
                .iter()
                .find(|app| app.process == "game.exe")
                .unwrap()
                .active_profile_id,
            "game"
        );
        assert_eq!(
            config
                .profiles_for_application(
                    &config
                        .applications
                        .iter()
                        .find(|app| app.process == "launcher.exe")
                        .unwrap()
                        .id
                )
                .len(),
            1
        );
        let resolve = config
            .applications
            .iter()
            .find(|app| app.process == "Resolve.exe")
            .unwrap();
        assert_eq!(resolve.active_profile_id, "editing");
        assert_eq!(
            config
                .resolve_profile(r"C:\Program Files\Resolve.exe", "")
                .unwrap()
                .name,
            "Editing"
        );
    }

    #[test]
    fn migration_clones_a_linked_default_profile_for_desktop() {
        let json = r#"{
          "schema_version": 1,
          "default_profile_id": "editing",
          "profiles": [
            {"id":"editing","name":"Editing","apps":[{"process":"Resolve.exe"}],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[1600],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000}
          ],
          "macros": [],
          "settings": {}
        }"#;
        let config = Config::from_json(json).unwrap();
        assert_eq!(config.applications.len(), 2);
        let desktop = config.desktop_application().unwrap();
        assert_eq!(desktop.active_profile_id, "desktop");
        assert_eq!(config.desktop_profile().unwrap().name, "Editing");
        assert_eq!(
            config
                .profiles_for_application(
                    &config
                        .applications
                        .iter()
                        .find(|app| app.process == "Resolve.exe")
                        .unwrap()
                        .id
                )
                .len(),
            1
        );
    }

    #[test]
    fn migration_keeps_multiple_profiles_for_one_application() {
        let json = r#"{
          "schema_version": 1,
          "default_profile_id": "desktop",
          "profiles": [
            {"id":"desktop","name":"Desktop","apps":[],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[800],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000},
            {"id":"alpha","name":"Alpha","apps":[{"process":"game.exe"}],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[1600],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000},
            {"id":"beta","name":"Beta","apps":[{"process":"GAME.exe"}],"assignments":{"default_layer":{},"shift_layer":{}},"dpi":{"levels":[3200],"active":0,"shift":0},"lighting":{"zones":{"primary":{"effect":"fixed","color":[0,0,0],"brightness":100,"rate_ms":100}}},"report_rate":1000}
          ],
          "macros": [],
          "settings": {}
        }"#;
        let config = Config::from_json(json).unwrap();
        let game = config
            .applications
            .iter()
            .find(|app| app.process.eq_ignore_ascii_case("game.exe"))
            .unwrap();
        let profiles = config.profiles_for_application(&game.id);
        assert_eq!(profiles.len(), 2);
        assert_eq!(profiles[0].name, "Alpha");
        assert_eq!(profiles[1].name, "Beta");
        assert_eq!(game.active_profile_id, "alpha");
        assert_eq!(game.default_profile_id, "alpha");
    }

    #[test]
    fn rejects_unknown_schema() {
        let mut config = Config::default();
        config.schema_version = 99;
        assert!(matches!(
            config.validate(),
            Err(ConfigError::UnsupportedSchema { .. })
        ));

        let json = serde_json::to_string(&config).unwrap();
        assert!(matches!(
            Config::from_json(&json),
            Err(ConfigError::UnsupportedSchema { found: 99, .. })
        ));
    }
}
