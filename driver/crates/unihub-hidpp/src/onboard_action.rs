use std::fmt;

use unihub_core::{
    Action, DpiCommand, MediaCommand, Modifier, MouseButton, ProfileTarget, SystemCommand,
};

const NO_ACTION: [u8; 4] = [0x80, 0x00, 0xff, 0xff];

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum OnboardActionError {
    Unsupported(&'static str),
    UnsupportedKey(u16),
    UnsupportedSystem(SystemCommand),
}

impl fmt::Display for OnboardActionError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Unsupported(reason) => {
                write!(
                    formatter,
                    "not representable in an onboard profile: {reason}"
                )
            }
            Self::UnsupportedKey(vk) => {
                write!(
                    formatter,
                    "key VK {vk:#04x} is not representable in an onboard profile"
                )
            }
            Self::UnsupportedSystem(command) => {
                write!(
                    formatter,
                    "system action {command:?} is not representable in an onboard profile"
                )
            }
        }
    }
}

impl std::error::Error for OnboardActionError {}

pub fn encode_onboard_action(action: &Action) -> Result<[u8; 4], OnboardActionError> {
    match action {
        Action::None => Ok(NO_ACTION),
        Action::Mouse { button, .. } => Ok(send_button(match button {
            MouseButton::Left => 0x0001,
            MouseButton::Right => 0x0002,
            MouseButton::Middle => 0x0004,
            MouseButton::Back => 0x0008,
            MouseButton::Forward => 0x0010,
        })),
        Action::Key { key, modifiers, .. } => {
            if let Some(code) = media_vk(key.vk) {
                if !modifiers.is_empty() {
                    return Err(OnboardActionError::Unsupported("media key with modifiers"));
                }
                return Ok(send_consumer(code));
            }
            let hid = vk_to_hid_usage(key.vk).ok_or(OnboardActionError::UnsupportedKey(key.vk))?;
            Ok(send_chord(hid, modifiers))
        }
        Action::Media { command } => Ok(send_consumer(media_code(*command))),
        Action::System { command } => {
            let Some((vk, modifiers)) = system_chord(*command) else {
                return Err(OnboardActionError::UnsupportedSystem(*command));
            };
            let hid = vk_to_hid_usage(vk).ok_or(OnboardActionError::UnsupportedKey(vk))?;
            Ok(send_chord(hid, &modifiers))
        }
        Action::Profile { target } => match target {
            ProfileTarget::Next => Ok(function(0x08)),
            ProfileTarget::Previous => Ok(function(0x09)),
            ProfileTarget::Activate { .. } => Err(OnboardActionError::Unsupported(
                "activate a specific profile requires a slot index",
            )),
        },
        Action::Dpi { command } => match command {
            DpiCommand::NextLevel => Ok(function(0x03)),
            DpiCommand::PreviousLevel => Ok(function(0x04)),
            DpiCommand::Shift { .. } => Ok(function(0x07)),
            DpiCommand::SetLevel { .. } => {
                Err(OnboardActionError::Unsupported("set a specific DPI level"))
            }
        },
        Action::Scroll { dx, dy } => {
            if *dx != 0 {
                return Err(OnboardActionError::Unsupported("horizontal scroll"));
            }
            if *dy > 0 {
                Ok(function(0x11))
            } else if *dy < 0 {
                Ok(function(0x10))
            } else {
                Err(OnboardActionError::Unsupported("zero scroll"))
            }
        }
        Action::ShiftLayer => Ok(function(0x0b)),
        Action::Wheel => Err(OnboardActionError::Unsupported("Macro Wheel")),
        Action::Macro { .. } => Err(OnboardActionError::Unsupported("onboard macros")),
        Action::Launch { .. } => Err(OnboardActionError::Unsupported("launch program")),
        Action::Text { .. } => Err(OnboardActionError::Unsupported("text output")),
        Action::RunScript { .. } => Err(OnboardActionError::Unsupported("Python script")),
    }
}

pub fn vk_to_hid_usage(vk: u16) -> Option<u8> {
    Some(match vk {
        0x41..=0x5a => (vk - 0x41) as u8 + 0x04,
        0x31..=0x39 => (vk - 0x31) as u8 + 0x1e,
        0x30 => 0x27,
        0x70..=0x7b => (vk - 0x70) as u8 + 0x3a,
        0x0d => 0x28,
        0x1b => 0x29,
        0x08 => 0x2a,
        0x09 => 0x2b,
        0x20 => 0x2c,
        0xba => 0x33,
        0xbb => 0x2e,
        0xbc => 0x36,
        0xbd => 0x2d,
        0xbe => 0x37,
        0xbf => 0x38,
        0xc0 => 0x35,
        0xdb => 0x2f,
        0xdc => 0x31,
        0xdd => 0x30,
        0xde => 0x34,
        0x2d => 0x49,
        0x2e => 0x4c,
        0x24 => 0x4a,
        0x23 => 0x4d,
        0x21 => 0x4b,
        0x22 => 0x4e,
        0x25 => 0x50,
        0x26 => 0x52,
        0x27 => 0x4f,
        0x28 => 0x51,
        0x14 => 0x39,
        0x90 => 0x53,
        0x91 => 0x47,
        0x2c => 0x46,
        0x13 => 0x48,
        0x60 => 0x62,
        0x61..=0x69 => (vk - 0x61) as u8 + 0x59,
        0x6a => 0x55,
        0x6b => 0x57,
        0x6d => 0x56,
        0x6e => 0x63,
        0x6f => 0x54,
        _ => return None,
    })
}

fn media_vk(vk: u16) -> Option<u16> {
    Some(match vk {
        0xad => 0xe2,
        0xae => 0xea,
        0xaf => 0xe9,
        0xb0 => 0xb5,
        0xb1 => 0xb6,
        0xb2 => 0xb7,
        0xb3 => 0xcd,
        _ => return None,
    })
}

fn media_code(command: MediaCommand) -> u16 {
    match command {
        MediaCommand::PlayPause => 0xcd,
        MediaCommand::NextTrack => 0xb5,
        MediaCommand::PreviousTrack => 0xb6,
        MediaCommand::Stop => 0xb7,
        MediaCommand::Mute => 0xe2,
        MediaCommand::VolumeUp => 0xe9,
        MediaCommand::VolumeDown => 0xea,
    }
}

fn system_chord(command: SystemCommand) -> Option<(u16, Vec<Modifier>)> {
    let (vk, modifiers): (u16, &[Modifier]) = match command {
        SystemCommand::Copy => (0x43, &[Modifier::Control]),
        SystemCommand::Cut => (0x58, &[Modifier::Control]),
        SystemCommand::Paste => (0x56, &[Modifier::Control]),
        SystemCommand::Undo => (0x5a, &[Modifier::Control]),
        SystemCommand::Redo => (0x59, &[Modifier::Control]),
        SystemCommand::SelectAll => (0x41, &[Modifier::Control]),
        SystemCommand::Save => (0x53, &[Modifier::Control]),
        SystemCommand::Print => (0x50, &[Modifier::Control]),
        SystemCommand::BrowserBack => (0x25, &[Modifier::Alt]),
        SystemCommand::BrowserForward => (0x27, &[Modifier::Alt]),
        SystemCommand::BrowserRefresh => (0x74, &[]),
        SystemCommand::BrowserHome => (0x24, &[Modifier::Alt]),
        SystemCommand::Search => (0x53, &[Modifier::Meta]),
        SystemCommand::ShowDesktop => (0x44, &[Modifier::Meta]),
        SystemCommand::TaskView => (0x09, &[Modifier::Meta]),
        SystemCommand::Lock => (0x4c, &[Modifier::Meta]),
        SystemCommand::FileExplorer => (0x45, &[Modifier::Meta]),
        SystemCommand::Sleep => return None,
    };
    Some((vk, modifiers.to_vec()))
}

fn modifier_bits(modifiers: &[Modifier]) -> u8 {
    modifiers.iter().fold(0, |bits, modifier| {
        bits | match modifier {
            Modifier::Control => 0x01,
            Modifier::Shift => 0x02,
            Modifier::Alt => 0x04,
            Modifier::Meta => 0x08,
        }
    })
}

fn send_button(value: u16) -> [u8; 4] {
    [0x80, 0x01, (value >> 8) as u8, value as u8]
}

fn send_chord(key: u8, modifiers: &[Modifier]) -> [u8; 4] {
    [0x80, 0x02, modifier_bits(modifiers), key]
}

fn send_consumer(value: u16) -> [u8; 4] {
    [0x80, 0x03, (value >> 8) as u8, value as u8]
}

fn function(code: u8) -> [u8; 4] {
    [0x90, code, 0xff, 0xff]
}

#[cfg(test)]
mod tests {
    use super::*;
    use unihub_core::{Key, PressMode};

    fn key(vk: u16) -> Key {
        Key { vk, label: None }
    }

    fn key_action(vk: u16, modifiers: &[Modifier]) -> Action {
        Action::Key {
            key: key(vk),
            modifiers: modifiers.to_vec(),
            mode: PressMode::Tap,
        }
    }

    #[test]
    fn encodes_none_and_mouse_buttons() {
        assert_eq!(
            encode_onboard_action(&Action::None).unwrap(),
            [0x80, 0x00, 0xff, 0xff]
        );
        for (button, value) in [
            (MouseButton::Left, 0x01),
            (MouseButton::Right, 0x02),
            (MouseButton::Middle, 0x04),
            (MouseButton::Back, 0x08),
            (MouseButton::Forward, 0x10),
        ] {
            let action = Action::Mouse {
                button,
                mode: PressMode::Tap,
            };
            assert_eq!(
                encode_onboard_action(&action).unwrap(),
                [0x80, 0x01, 0x00, value]
            );
        }
    }

    #[test]
    fn encodes_key_chords_and_media() {
        assert_eq!(
            encode_onboard_action(&key_action(0x43, &[Modifier::Control])).unwrap(),
            [0x80, 0x02, 0x01, 0x06]
        );
        assert_eq!(
            encode_onboard_action(&key_action(0x09, &[Modifier::Control, Modifier::Shift]))
                .unwrap(),
            [0x80, 0x02, 0x03, 0x2b]
        );
        assert_eq!(
            encode_onboard_action(&key_action(0x45, &[Modifier::Meta])).unwrap(),
            [0x80, 0x02, 0x08, 0x08]
        );
        assert_eq!(
            encode_onboard_action(&Action::Media {
                command: MediaCommand::Mute
            })
            .unwrap(),
            [0x80, 0x03, 0x00, 0xe2]
        );
        assert_eq!(
            encode_onboard_action(&key_action(0xad, &[])).unwrap(),
            [0x80, 0x03, 0x00, 0xe2]
        );
        assert!(matches!(
            encode_onboard_action(&key_action(0xad, &[Modifier::Control])),
            Err(OnboardActionError::Unsupported(_))
        ));
        assert_eq!(
            encode_onboard_action(&key_action(0xff, &[])),
            Err(OnboardActionError::UnsupportedKey(0xff))
        );
    }

    #[test]
    fn encodes_system_chords() {
        assert_eq!(
            encode_onboard_action(&Action::System {
                command: SystemCommand::Copy
            })
            .unwrap(),
            [0x80, 0x02, 0x01, 0x06]
        );
        assert_eq!(
            encode_onboard_action(&Action::System {
                command: SystemCommand::BrowserBack
            })
            .unwrap(),
            [0x80, 0x02, 0x04, 0x50]
        );
        assert_eq!(
            encode_onboard_action(&Action::System {
                command: SystemCommand::Lock
            })
            .unwrap(),
            [0x80, 0x02, 0x08, 0x0f]
        );
        assert_eq!(
            encode_onboard_action(&Action::System {
                command: SystemCommand::Sleep
            }),
            Err(OnboardActionError::UnsupportedSystem(SystemCommand::Sleep))
        );
    }

    #[test]
    fn encodes_dpi_profile_scroll_and_shift() {
        assert_eq!(
            encode_onboard_action(&Action::Profile {
                target: ProfileTarget::Next
            })
            .unwrap(),
            [0x90, 0x08, 0xff, 0xff]
        );
        assert_eq!(
            encode_onboard_action(&Action::Profile {
                target: ProfileTarget::Previous
            })
            .unwrap(),
            [0x90, 0x09, 0xff, 0xff]
        );
        for (command, code) in [
            (DpiCommand::NextLevel, 0x03),
            (DpiCommand::PreviousLevel, 0x04),
            (DpiCommand::Shift { index: 0 }, 0x07),
        ] {
            assert_eq!(
                encode_onboard_action(&Action::Dpi { command }).unwrap(),
                [0x90, code, 0xff, 0xff]
            );
        }
        assert_eq!(
            encode_onboard_action(&Action::Scroll { dx: 0, dy: 1 }).unwrap(),
            [0x90, 0x11, 0xff, 0xff]
        );
        assert_eq!(
            encode_onboard_action(&Action::Scroll { dx: 0, dy: -1 }).unwrap(),
            [0x90, 0x10, 0xff, 0xff]
        );
        assert_eq!(
            encode_onboard_action(&Action::ShiftLayer).unwrap(),
            [0x90, 0x0b, 0xff, 0xff]
        );
        assert!(matches!(
            encode_onboard_action(&Action::Scroll { dx: 1, dy: 0 }),
            Err(OnboardActionError::Unsupported(_))
        ));
    }

    #[test]
    fn rejects_actions_without_onboard_encoding() {
        assert!(matches!(
            encode_onboard_action(&Action::Macro {
                macro_id: "m".into()
            }),
            Err(OnboardActionError::Unsupported(_))
        ));
        assert!(matches!(
            encode_onboard_action(&Action::Dpi {
                command: DpiCommand::SetLevel { index: 1 }
            }),
            Err(OnboardActionError::Unsupported(_))
        ));
        assert!(matches!(
            encode_onboard_action(&Action::Profile {
                target: ProfileTarget::Activate {
                    profile_id: "p".into()
                }
            }),
            Err(OnboardActionError::Unsupported(_))
        ));
    }

    #[test]
    fn maps_virtual_keys_to_hid_usages() {
        assert_eq!(vk_to_hid_usage(0x41), Some(0x04));
        assert_eq!(vk_to_hid_usage(0x5a), Some(0x1d));
        assert_eq!(vk_to_hid_usage(0x31), Some(0x1e));
        assert_eq!(vk_to_hid_usage(0x30), Some(0x27));
        assert_eq!(vk_to_hid_usage(0x74), Some(0x3e));
        assert_eq!(vk_to_hid_usage(0x09), Some(0x2b));
        assert_eq!(vk_to_hid_usage(0x25), Some(0x50));
        assert_eq!(vk_to_hid_usage(0x60), Some(0x62));
        assert_eq!(vk_to_hid_usage(0x69), Some(0x61));
        assert_eq!(vk_to_hid_usage(0xff), None);
    }
}
