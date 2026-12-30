use serde::{Deserialize, Serialize};

use crate::action::Action;

/// The full ring, and the default for a new wheel.
pub const MAX_WHEEL_SLICES: usize = 8;
/// The smallest ring the editor offers.
pub const MIN_WHEEL_SLICES: usize = 3;
pub const WHEEL_SLICE_COUNT: usize = MAX_WHEEL_SLICES;
pub const MIN_CATEGORY_COMMANDS: usize = 2;
pub const MAX_CATEGORY_COMMANDS: usize = 16;

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum WheelPlacement {
    #[default]
    Pointer,
    Center,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WheelWing {
    pub id: String,
    #[serde(default)]
    pub label: String,
    pub action: Action,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum WheelSliceKind {
    Empty,
    Command { action: Action },
    Category { commands: Vec<WheelWing> },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WheelSlice {
    pub id: String,
    #[serde(default)]
    pub label: String,
    pub kind: WheelSliceKind,
}

impl WheelSlice {
    pub fn empty() -> Self {
        Self {
            id: uuid::Uuid::new_v4().to_string(),
            label: String::new(),
            kind: WheelSliceKind::Empty,
        }
    }

    pub fn command(action: Action) -> Self {
        Self {
            label: String::new(),
            kind: WheelSliceKind::Command { action },
            ..Self::empty()
        }
    }

    /// The action this slice would run on release, if it holds one directly.
    ///
    /// A category runs nothing; it only opens its fan.
    pub fn action(&self) -> Option<&Action> {
        match &self.kind {
            WheelSliceKind::Command { action } => Some(action),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct WheelSettings {
    #[serde(default)]
    pub placement: WheelPlacement,
    #[serde(default = "default_scale")]
    pub scale: f64,
    #[serde(default = "default_slices")]
    pub slices: Vec<WheelSlice>,
}

fn default_scale() -> f64 {
    1.0
}

fn default_slices() -> Vec<WheelSlice> {
    (0..WHEEL_SLICE_COUNT)
        .map(|_| WheelSlice::empty())
        .collect()
}

impl Default for WheelSettings {
    fn default() -> Self {
        Self {
            placement: WheelPlacement::default(),
            scale: default_scale(),
            slices: default_slices(),
        }
    }
}

impl WheelSettings {
    pub fn normalized_scale(&self) -> f64 {
        if self.scale.is_finite() && (0.8..=2.0).contains(&self.scale) {
            self.scale
        } else {
            1.0
        }
    }

    /// Every action the wheel can run, in ring order.
    pub fn actions(&self) -> Vec<&Action> {
        self.slices
            .iter()
            .flat_map(|slice| match &slice.kind {
                WheelSliceKind::Command { action } => vec![action],
                WheelSliceKind::Category { commands } => {
                    commands.iter().map(|wing| &wing.action).collect()
                }
                WheelSliceKind::Empty => Vec::new(),
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::action::Action;

    #[test]
    fn a_default_wheel_reserves_eight_empty_slices() {
        let wheel = WheelSettings::default();
        assert_eq!(wheel.slices.len(), WHEEL_SLICE_COUNT);
        assert!(
            wheel
                .slices
                .iter()
                .all(|slice| matches!(slice.kind, WheelSliceKind::Empty))
        );
        assert_eq!(wheel.placement, WheelPlacement::Pointer);
        assert_eq!(wheel.normalized_scale(), 1.0);
    }

    #[test]
    fn wire_shape_is_tagged_like_the_frontend_types() {
        let slice = WheelSlice::command(Action::Wheel);
        let json = serde_json::to_value(&slice).unwrap();
        assert_eq!(json["kind"]["type"], "command");
        assert_eq!(json["kind"]["action"]["type"], "wheel");
        let back: WheelSlice = serde_json::from_value(json).unwrap();
        assert_eq!(back, slice);
    }

    #[test]
    fn wheel_actions_include_category_wings_but_not_categories() {
        let wheel = WheelSettings {
            slices: vec![
                WheelSlice::command(Action::Wheel),
                WheelSlice {
                    id: "category".into(),
                    label: "Editing".into(),
                    kind: WheelSliceKind::Category {
                        commands: vec![
                            WheelWing {
                                id: "cut".into(),
                                label: "Cut".into(),
                                action: Action::System {
                                    command: crate::action::SystemCommand::Cut,
                                },
                            },
                            WheelWing {
                                id: "copy".into(),
                                label: "Copy".into(),
                                action: Action::System {
                                    command: crate::action::SystemCommand::Copy,
                                },
                            },
                        ],
                    },
                },
            ],
            ..WheelSettings::default()
        };

        assert_eq!(wheel.actions().len(), 3);
    }

    #[test]
    fn a_meaningless_scale_is_treated_as_one() {
        for scale in [0.0, 0.5, 2.5, f64::NAN, f64::INFINITY] {
            let wheel = WheelSettings {
                scale,
                ..WheelSettings::default()
            };
            assert_eq!(wheel.normalized_scale(), 1.0, "scale {scale}");
        }
    }
}
