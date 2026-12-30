use serde::{Deserialize, Serialize};

/// A Python script stored with the configuration and launched by a control.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Script {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub code: String,
}
