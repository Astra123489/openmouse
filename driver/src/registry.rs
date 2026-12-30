//! Auto-detection registry generated from @openmouse/protocol's
//! SUPPORTED_HID_FILTERS (836 filters / 65 vendors as of protocol 0.95.0).
//! Filters without a `pid` are vendor-wide wildcards (Logitech HID++).
//!
//! Regenerate with: node tools/sync-registry.mjs

use serde::Deserialize;
use std::path::Path;

#[derive(Debug, Deserialize)]
pub struct RegistryFile {
    pub meta: Meta,
    #[serde(rename = "vendor")]
    pub vendors: Vec<Vendor>,
}

#[derive(Debug, Deserialize)]
pub struct Meta {
    pub source_package: String,
    pub source_version: String,
    pub filter_count: usize,
    pub vendor_count: usize,
}

#[derive(Debug, Deserialize)]
pub struct Vendor {
    pub vid: u16,
    pub filter_count: usize,
    pub products: Vec<Filter>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Filter {
    /// `None` is a wildcard: the filter matches any product ID for the vendor
    /// (used by Logitech HID++ filters, which are keyed by usage page/usage).
    #[serde(default)]
    pub pid: Option<u16>,
    pub usage_page: u16,
    /// 0 matches any usage on the collection.
    #[serde(default)]
    pub usage: u16,
}

#[derive(Debug)]
pub struct Registry {
    pub meta: Meta,
    vendors: Vec<Vendor>,
}

impl Registry {
    pub fn from_toml_str(input: &str) -> Result<Self, toml::de::Error> {
        let file: RegistryFile = toml::from_str(input)?;
        Ok(Self {
            meta: file.meta,
            vendors: file.vendors,
        })
    }

    pub fn load(path: impl AsRef<Path>) -> anyhow::Result<Self> {
        let text = std::fs::read_to_string(path)?;
        Ok(Self::from_toml_str(&text)?)
    }

    /// Look up a HID interface by VID/PID/usage page/usage.
    /// A filter PID of `None` matches any product; usage 0 matches any usage.
    pub fn lookup(&self, vid: u16, pid: u16, usage_page: u16, usage: u16) -> Option<Filter> {
        let vendor = self.vendors.iter().find(|v| v.vid == vid)?;
        vendor
            .products
            .iter()
            .copied()
            .find(|f| {
                f.pid.is_none_or(|p| p == pid)
                    && f.usage_page == usage_page
                    && (f.usage == 0 || usage == 0 || f.usage == usage)
            })
    }

    /// Fast rejection for devices whose vendor is not in the OpenMouse registry.
    pub fn knows_vendor(&self, vid: u16) -> bool {
        self.vendors.iter().any(|v| v.vid == vid)
    }

    pub fn vendor_count(&self) -> usize {
        self.vendors.len()
    }

    pub fn filter_count(&self) -> usize {
        self.meta.filter_count
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = r#"
[meta]
source_package = "@openmouse/protocol"
source_version = "0.95.0"
filter_count = 2
vendor_count = 1

[[vendor]]
vid = 0x046d
filter_count = 2
products = [
  { pid = 0xc08b, usage_page = 0xff00, usage = 0x0001 },
  { usage_page = 0xff43 },
]
"#;

    #[test]
    fn matches_exact_filter() {
        let reg = Registry::from_toml_str(SAMPLE).unwrap();
        assert_eq!(reg.vendor_count(), 1);
        assert_eq!(reg.filter_count(), 2);
        assert_eq!(
            reg.lookup(0x046d, 0xc08b, 0xff00, 0x0001),
            Some(Filter { pid: Some(0xc08b), usage_page: 0xff00, usage: 0x0001 })
        );
        assert_eq!(reg.lookup(0x046d, 0xc08b, 0xff00, 0x0099), None);
        assert!(!reg.knows_vendor(0x9999));
    }

    #[test]
    fn matches_wildcard_pid_and_usage() {
        let reg = Registry::from_toml_str(SAMPLE).unwrap();
        // Logitech-style filter with no pid: any product on that vendor page matches.
        assert_eq!(
            reg.lookup(0x046d, 0xc08b, 0xff43, 0x0202),
            Some(Filter { pid: None, usage_page: 0xff43, usage: 0 })
        );
        // usage 0 in the filter matches any usage on the page.
        assert_eq!(
            reg.lookup(0x046d, 0x1234, 0xff43, 0x0001),
            Some(Filter { pid: None, usage_page: 0xff43, usage: 0 })
        );
    }
}
