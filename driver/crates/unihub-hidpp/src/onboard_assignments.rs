use std::fmt;

use unihub_core::{Action, Assignments};

use crate::mouse::{OnboardButton, OnboardProfile, g502_onboard_button_index};
use crate::onboard_action::encode_onboard_action;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardAssignmentPatch {
    pub profile: OnboardProfile,
    pub skipped_controls: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardAssignmentError {
    pub control: String,
    pub reason: String,
}

impl fmt::Display for OnboardAssignmentError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "control '{}': {}", self.control, self.reason)
    }
}

impl std::error::Error for OnboardAssignmentError {}

/// Patch the G502 default (buttons) and G-Shift (gbuttons) layers from UniHub
/// assignments. Controls absent from a layer keep their existing mapping.
pub fn patch_g502_format2_assignments(
    profile: &OnboardProfile,
    assignments: &Assignments,
) -> Result<OnboardAssignmentPatch, OnboardAssignmentError> {
    let mut patched = profile.clone();
    let mut skipped = Vec::new();

    for (control, action) in &assignments.default_layer {
        patch_layer(&mut patched.buttons, control, action, &mut skipped)?;
    }
    for (control, action) in &assignments.shift_layer {
        patch_layer(&mut patched.gbuttons, control, action, &mut skipped)?;
    }
    skipped.sort();
    skipped.dedup();

    let encoded = patched.encode().map_err(|error| OnboardAssignmentError {
        control: "<profile>".into(),
        reason: error.to_string(),
    })?;
    patched.raw = encoded;
    patched.crc_valid = true;

    Ok(OnboardAssignmentPatch {
        profile: patched,
        skipped_controls: skipped,
    })
}

fn patch_layer(
    buttons: &mut [OnboardButton],
    control: &str,
    action: &Action,
    skipped: &mut Vec<String>,
) -> Result<(), OnboardAssignmentError> {
    let Some(index) = g502_onboard_button_index(control) else {
        skipped.push(control.to_string());
        return Ok(());
    };
    let Some(slot) = buttons.get_mut(usize::from(index) - 1) else {
        return Err(OnboardAssignmentError {
            control: control.to_string(),
            reason: format!(
                "onboard button index {index} is outside the profile's {} slots",
                buttons.len()
            ),
        });
    };
    let raw = encode_onboard_action(action).map_err(|error| OnboardAssignmentError {
        control: control.to_string(),
        reason: error.to_string(),
    })?;
    *slot = OnboardButton::from_raw(raw);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mouse::{OnboardInfo, OnboardSector, parse_onboard_profile};
    use unihub_core::{DpiCommand, Key, Modifier, MouseButton, PressMode, ProfileTarget};

    fn info() -> OnboardInfo {
        OnboardInfo {
            raw: Vec::new(),
            memory_model: 1,
            profile_format: 2,
            macro_format: 1,
            profile_count: 5,
            profile_count_oob: 5,
            button_count: 11,
            sector_count: 16,
            sector_size: 256,
            flags: 0x02,
        }
    }

    fn base_profile() -> OnboardProfile {
        let mut data = vec![0u8; 256];
        data[0] = 1;
        for (index, level) in [800u16, 1600, 0, 0, 0].iter().enumerate() {
            data[3 + index * 2..5 + index * 2].copy_from_slice(&level.to_le_bytes());
        }
        for index in 0..16 {
            data[32 + index * 4..36 + index * 4].fill(0xff);
            data[96 + index * 4..100 + index * 4].fill(0xff);
        }
        data[32..36].copy_from_slice(&[0x80, 0x01, 0x00, 0x01]);
        for (index, unit) in "Base".encode_utf16().enumerate() {
            data[160 + index * 2..162 + index * 2].copy_from_slice(&unit.to_le_bytes());
        }
        let sector = OnboardSector {
            sector: 1,
            enabled: true,
            data,
        };
        let crc = crate::mouse::crc16_ccitt(&sector.data[..254]);
        let mut sector = sector;
        sector.data[254..256].copy_from_slice(&crc.to_be_bytes());
        parse_onboard_profile(&info(), &sector).unwrap()
    }

    fn key_action(vk: u16, modifiers: &[Modifier]) -> Action {
        Action::Key {
            key: Key { vk, label: None },
            modifiers: modifiers.to_vec(),
            mode: PressMode::Tap,
        }
    }

    #[test]
    fn patches_default_and_shift_layers() {
        let base = base_profile();
        let mut assignments = Assignments::default();
        assignments
            .default_layer
            .insert("mouse.back".into(), key_action(0x43, &[Modifier::Control]));
        assignments.default_layer.insert(
            "mouse.sniper".into(),
            Action::Dpi {
                command: DpiCommand::Shift { index: 0 },
            },
        );
        assignments
            .default_layer
            .insert("wheel.right".into(), key_action(0x56, &[Modifier::Control]));
        assignments.default_layer.insert(
            "wheel.up".into(),
            Action::Media {
                command: unihub_core::MediaCommand::Mute,
            },
        );
        assignments.shift_layer.insert(
            "mouse.back".into(),
            Action::Profile {
                target: ProfileTarget::Next,
            },
        );
        assignments.shift_layer.insert(
            "mouse.forward".into(),
            Action::Mouse {
                button: MouseButton::Forward,
                mode: PressMode::Tap,
            },
        );

        let patch = patch_g502_format2_assignments(&base, &assignments).unwrap();
        assert_eq!(patch.skipped_controls, vec!["wheel.up"]);
        assert_eq!(patch.profile.buttons[3].raw, [0x80, 0x02, 0x01, 0x06]);
        assert_eq!(patch.profile.buttons[5].raw, [0x90, 0x07, 0xff, 0xff]);
        assert_eq!(patch.profile.buttons[9].raw, [0x80, 0x02, 0x01, 0x19]);
        assert_eq!(patch.profile.gbuttons[3].raw, [0x90, 0x08, 0xff, 0xff]);
        assert_eq!(patch.profile.gbuttons[4].raw, [0x80, 0x01, 0x00, 0x10]);
        assert_eq!(patch.profile.buttons[0].raw, [0x80, 0x01, 0x00, 0x01]);
        assert!(patch.profile.crc_valid);

        let sector = OnboardSector {
            sector: 1,
            enabled: true,
            data: patch.profile.encode().unwrap(),
        };
        let reparsed = parse_onboard_profile(&info(), &sector).unwrap();
        assert!(reparsed.crc_valid);
        assert_eq!(reparsed.dpi_levels, [800, 1600, 0, 0, 0]);
        assert_eq!(reparsed.name, "Base");
        assert_eq!(reparsed.buttons[3].raw, [0x80, 0x02, 0x01, 0x06]);
        assert_eq!(reparsed.gbuttons[4].raw, [0x80, 0x01, 0x00, 0x10]);
    }

    #[test]
    fn reports_unsupported_actions() {
        let base = base_profile();
        let mut assignments = Assignments::default();
        assignments.default_layer.insert(
            "mouse.back".into(),
            Action::Macro {
                macro_id: "m".into(),
            },
        );

        let error = patch_g502_format2_assignments(&base, &assignments).unwrap_err();
        assert_eq!(error.control, "mouse.back");
        assert!(error.reason.contains("onboard macros"));
    }
}
