use serde::{Deserialize, Serialize};

use crate::action::{DpiCommand, MediaCommand, MouseButton, ProfileTarget, SystemCommand};

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MacroPlayback {
    #[default]
    Once,
    RepeatCount {
        count: u32,
    },
    Loop,
    WhileHeld,
    Toggle,
    /// G HUB's advanced Sequence type: separate press, hold, and release phases.
    Sequence,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MacroPhase {
    Simple,
    Held,
    Toggle,
    Press,
    Release,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum MacroEvent {
    Key {
        vk: u16,
        down: bool,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        label: Option<String>,
    },
    MouseButton {
        button: MouseButton,
        down: bool,
    },
    MouseMove {
        dx: i32,
        dy: i32,
    },
    Wheel {
        dx: i32,
        dy: i32,
    },
    /// A pure pause; the step's delay is the duration.
    Delay,
    Text {
        text: String,
    },
    Launch {
        path: String,
        #[serde(default)]
        args: Vec<String>,
    },
    System {
        command: SystemCommand,
    },
    Media {
        command: MediaCommand,
    },
    MouseClick {
        button: MouseButton,
    },
    Profile {
        target: ProfileTarget,
    },
    Dpi {
        command: DpiCommand,
    },
}

/// A recorded or hand-built step. `delay_ms` is the pause after `event`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct MacroStep {
    pub delay_ms: u32,
    pub event: MacroEvent,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct MacroSequences {
    #[serde(default)]
    pub simple: Vec<MacroStep>,
    #[serde(default)]
    pub held: Vec<MacroStep>,
    #[serde(default)]
    pub toggle: Vec<MacroStep>,
    #[serde(default)]
    pub press: Vec<MacroStep>,
    #[serde(default)]
    pub release: Vec<MacroStep>,
}

impl MacroSequences {
    pub fn is_empty(&self) -> bool {
        self.simple.is_empty()
            && self.held.is_empty()
            && self.toggle.is_empty()
            && self.press.is_empty()
            && self.release.is_empty()
    }

    pub fn slot(&self, phase: MacroPhase) -> &[MacroStep] {
        match phase {
            MacroPhase::Simple => &self.simple,
            MacroPhase::Held => &self.held,
            MacroPhase::Toggle => &self.toggle,
            MacroPhase::Press => &self.press,
            MacroPhase::Release => &self.release,
        }
    }

    pub fn slot_mut(&mut self, phase: MacroPhase) -> &mut Vec<MacroStep> {
        match phase {
            MacroPhase::Simple => &mut self.simple,
            MacroPhase::Held => &mut self.held,
            MacroPhase::Toggle => &mut self.toggle,
            MacroPhase::Press => &mut self.press,
            MacroPhase::Release => &mut self.release,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Macro {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub playback: MacroPlayback,
    #[serde(default)]
    pub sequences: MacroSequences,
    /// Flat steps from pre-0.3 configs. Used as a fallback until migrated.
    #[serde(default)]
    pub steps: Vec<MacroStep>,
    #[serde(default = "default_delay")]
    pub default_delay_ms: u32,
    #[serde(default = "default_true")]
    pub use_standard_delay: bool,
    #[serde(default = "default_true")]
    pub show_key_events: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default)]
    pub onboardable: bool,
}

fn default_delay() -> u32 {
    50
}

fn default_true() -> bool {
    true
}

impl Macro {
    pub fn new(name: impl Into<String>) -> Self {
        Self {
            id: uuid::Uuid::new_v4().to_string(),
            name: name.into(),
            playback: MacroPlayback::Once,
            sequences: MacroSequences::default(),
            steps: Vec::new(),
            default_delay_ms: default_delay(),
            use_standard_delay: true,
            show_key_events: true,
            color: None,
            onboardable: true,
        }
    }

    pub fn phase_for_playback(&self) -> MacroPhase {
        match self.playback {
            MacroPlayback::Once | MacroPlayback::RepeatCount { .. } => MacroPhase::Simple,
            MacroPlayback::Loop | MacroPlayback::WhileHeld => MacroPhase::Held,
            MacroPlayback::Toggle => MacroPhase::Toggle,
            MacroPlayback::Sequence => MacroPhase::Press,
        }
    }

    pub fn steps_for_phase(&self, phase: MacroPhase) -> &[MacroStep] {
        let sequence = self.sequences.slot(phase);
        if !sequence.is_empty() {
            return sequence;
        }
        if self.sequences.is_empty() && !self.steps.is_empty() {
            return &self.steps;
        }
        sequence
    }

    /// Applies G HUB's standard-delay behavior: when enabled, explicit delay
    /// steps are dropped and the default delay follows every other action.
    pub fn effective_steps(&self, phase: MacroPhase) -> Vec<MacroStep> {
        let source = self.steps_for_phase(phase);
        if self.use_standard_delay {
            let mut steps: Vec<MacroStep> = source
                .iter()
                .filter(|step| !matches!(step.event, MacroEvent::Delay))
                .map(|step| MacroStep {
                    delay_ms: self.default_delay_ms,
                    event: step.event.clone(),
                })
                .collect();
            if let Some(last) = steps.last_mut() {
                last.delay_ms = 0;
            }
            steps
        } else {
            source.to_vec()
        }
    }

    pub fn duration_ms(&self) -> u64 {
        self.effective_steps(self.phase_for_playback())
            .iter()
            .map(|step| u64::from(step.delay_ms))
            .sum()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn key_step(vk: u16, down: bool, delay_ms: u32) -> MacroStep {
        MacroStep {
            delay_ms,
            event: MacroEvent::Key {
                vk,
                down,
                label: Some(format!("VK {vk}")),
            },
        }
    }

    #[test]
    fn legacy_flat_steps_are_used_until_migrated() {
        let mut macro_def = Macro::new("Legacy");
        macro_def.steps = vec![key_step(65, true, 10), key_step(65, false, 0)];
        macro_def.use_standard_delay = false;
        assert_eq!(macro_def.steps_for_phase(MacroPhase::Simple).len(), 2);
        assert_eq!(
            macro_def.effective_steps(MacroPhase::Simple),
            macro_def.steps
        );
    }

    #[test]
    fn standard_delay_drops_explicit_delays_and_spaces_every_action() {
        let mut macro_def = Macro::new("Standard");
        macro_def.default_delay_ms = 75;
        macro_def.sequences.simple = vec![
            key_step(65, true, 10),
            MacroStep {
                delay_ms: 500,
                event: MacroEvent::Delay,
            },
            key_step(65, false, 10),
        ];
        let effective = macro_def.effective_steps(MacroPhase::Simple);
        assert_eq!(effective.len(), 2);
        assert_eq!(effective[0].delay_ms, 75);
        assert_eq!(effective[1].delay_ms, 0);
    }

    #[test]
    fn sequences_are_selected_by_phase_and_type() {
        let mut macro_def = Macro::new("Phases");
        macro_def.playback = MacroPlayback::Sequence;
        macro_def.sequences.press = vec![key_step(65, true, 0)];
        macro_def.sequences.held = vec![key_step(66, true, 50)];
        macro_def.sequences.release = vec![key_step(65, false, 0)];
        assert_eq!(macro_def.phase_for_playback(), MacroPhase::Press);
        assert_eq!(macro_def.steps_for_phase(MacroPhase::Held).len(), 1);
        assert_eq!(macro_def.steps_for_phase(MacroPhase::Release).len(), 1);
    }

    #[test]
    fn text_launch_and_system_events_round_trip() {
        let steps = vec![
            MacroStep {
                delay_ms: 0,
                event: MacroEvent::Text {
                    text: "Hello 👋".into(),
                },
            },
            MacroStep {
                delay_ms: 0,
                event: MacroEvent::Launch {
                    path: r"C:\Windows\notepad.exe".into(),
                    args: vec!["--test".into()],
                },
            },
            MacroStep {
                delay_ms: 0,
                event: MacroEvent::System {
                    command: SystemCommand::Lock,
                },
            },
        ];
        let json = serde_json::to_string(&steps).unwrap();
        let decoded: Vec<MacroStep> = serde_json::from_str(&json).unwrap();
        assert_eq!(decoded, steps);
    }

    #[test]
    fn defaults_round_trip() {
        let macro_def = Macro::new("Round trip");
        let json = serde_json::to_string(&macro_def).unwrap();
        let decoded: Macro = serde_json::from_str(&json).unwrap();
        assert_eq!(decoded, macro_def);
        assert!(decoded.use_standard_delay);
        assert!(decoded.show_key_events);
        assert_eq!(decoded.default_delay_ms, 50);
        assert!(decoded.onboardable);
    }

    #[test]
    fn legacy_json_defaults_new_fields() {
        let json = r#"{
          "id": "m1",
          "name": "Old",
          "playback": "once",
          "steps": [
            {"delay_ms": 0, "event": {"type": "key", "vk": 65, "down": true, "label": "A"}}
          ]
        }"#;
        let decoded: Macro = serde_json::from_str(json).unwrap();
        assert!(decoded.sequences.is_empty());
        assert!(decoded.use_standard_delay);
        assert!(decoded.show_key_events);
        assert_eq!(decoded.steps_for_phase(MacroPhase::Simple).len(), 1);
    }
}
