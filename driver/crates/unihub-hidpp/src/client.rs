use std::collections::{HashMap, HashSet, VecDeque};
use std::time::{Duration, Instant};

use anyhow::{Context, Result, bail};
use hidapi::{HidApi, HidDevice};

use crate::frame::{self, Parsed};
use crate::{HIDPP_LONG_USAGE, HIDPP_USAGE_PAGE, LOGITECH_VENDOR_ID};

const REQUEST_TIMEOUT: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Notification {
    pub feature_index: u8,
    pub function: u8,
    pub data: Vec<u8>,
}

pub struct HidppDevice {
    device: HidDevice,
    features: HashMap<u16, u8>,
    absent_features: HashSet<u16>,
    notifications: VecDeque<Notification>,
    pub product: Option<String>,
    pub manufacturer: Option<String>,
    pub serial: Option<String>,
    pub vendor_id: u16,
    pub product_id: u16,
}

impl HidppDevice {
    pub fn open_first() -> Result<Self> {
        let api = HidApi::new().context("initializing hidapi")?;
        let info = api
            .device_list()
            .find(|info| {
                info.vendor_id() == LOGITECH_VENDOR_ID
                    && info.usage_page() == HIDPP_USAGE_PAGE
                    && info.usage() == HIDPP_LONG_USAGE
            })
            .context("no Logitech HID++ long-report interface found")?;

        let vendor_id = info.vendor_id();
        let product_id = info.product_id();
        let product = info.product_string().map(str::to_owned);
        let manufacturer = info.manufacturer_string().map(str::to_owned);
        let serial = info.serial_number().map(str::to_owned);
        let device = info.open_device(&api).context("opening HID++ interface")?;
        Ok(Self {
            device,
            features: HashMap::new(),
            absent_features: HashSet::new(),
            notifications: VecDeque::new(),
            product,
            manufacturer,
            serial,
            vendor_id,
            product_id,
        })
    }

    fn read_raw(&self, timeout: Duration) -> Result<Option<Vec<u8>>> {
        let mut buffer = [0u8; 64];
        match self
            .device
            .read_timeout(&mut buffer, timeout.as_millis() as i32)
        {
            Ok(0) => Ok(None),
            Ok(len) => Ok(Some(buffer[..len].to_vec())),
            Err(error) => {
                if error.to_string().to_lowercase().contains("timeout") {
                    Ok(None)
                } else {
                    Err(error).context("HID++ read failed")
                }
            }
        }
    }

    pub fn request(&mut self, feature_index: u8, function: u8, params: &[u8]) -> Result<Vec<u8>> {
        let report = frame::build_long(feature_index, function, params)?;
        let function_swid = (function << 4) | crate::SWID;
        self.device
            .write(&report)
            .context("HID++ long report write failed")?;

        let deadline = Instant::now() + REQUEST_TIMEOUT;
        while Instant::now() < deadline {
            let remaining = deadline.saturating_duration_since(Instant::now());
            let Some(raw) = self.read_raw(remaining.min(Duration::from_millis(150)))? else {
                continue;
            };
            let Some(incoming) = frame::parse(&raw) else {
                continue;
            };
            match incoming.parsed {
                Parsed::Notification {
                    feature_index,
                    function,
                    data,
                    ..
                } => {
                    self.notifications.push_back(Notification {
                        feature_index,
                        function,
                        data,
                    });
                }
                Parsed::Error {
                    feature_index: error_feature,
                    function_swid: error_function,
                    code,
                    ..
                } => {
                    if error_feature == feature_index && error_function == function_swid {
                        bail!(
                            "HID++ error for feature {feature_index:#04x} function {function:#x}: {code:#04x}"
                        );
                    }
                }
                Parsed::Response {
                    feature_index: response_feature,
                    function: response_function,
                    swid,
                    data,
                    ..
                } => {
                    if response_feature == feature_index
                        && response_function == function
                        && swid == crate::SWID
                    {
                        return Ok(data);
                    }
                }
            }
        }
        bail!(
            "HID++ timeout for feature {feature_index:#04x} function {function:#x} params {:02x?}",
            params
        )
    }

    pub fn request_feature(
        &mut self,
        feature_id: u16,
        function: u8,
        params: &[u8],
    ) -> Result<Vec<u8>> {
        let index = self
            .feature_index(feature_id)?
            .with_context(|| format!("feature {feature_id:#06x} is not supported"))?;
        self.request(index, function, params)
    }

    pub fn feature_index(&mut self, feature_id: u16) -> Result<Option<u8>> {
        if let Some(index) = self.features.get(&feature_id) {
            return Ok(Some(*index));
        }
        if self.absent_features.contains(&feature_id) {
            return Ok(None);
        }
        let data = self.request(0x00, 0x00, &feature_id.to_be_bytes())?;
        let index = data.first().copied().unwrap_or(0);
        if index == 0 {
            self.absent_features.insert(feature_id);
            Ok(None)
        } else {
            let kind = data.get(1).copied().unwrap_or(0);
            let version = data.get(2).copied().unwrap_or(0);
            let _ = (kind, version);
            self.features.insert(feature_id, index);
            Ok(Some(index))
        }
    }

    pub fn has_feature(&mut self, feature_id: u16) -> Result<bool> {
        Ok(self.feature_index(feature_id)?.is_some())
    }

    pub fn pop_notification(&mut self) -> Option<Notification> {
        self.notifications.pop_front()
    }

    pub fn read_notification(&mut self, timeout: Duration) -> Result<Option<Notification>> {
        if let Some(notification) = self.notifications.pop_front() {
            return Ok(Some(notification));
        }
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            let remaining = deadline.saturating_duration_since(Instant::now());
            let Some(raw) = self.read_raw(remaining.min(Duration::from_millis(150)))? else {
                continue;
            };
            let Some(incoming) = frame::parse(&raw) else {
                continue;
            };
            match incoming.parsed {
                Parsed::Notification {
                    feature_index,
                    function,
                    data,
                    ..
                } => {
                    return Ok(Some(Notification {
                        feature_index,
                        function,
                        data,
                    }));
                }
                _ => {}
            }
        }
        Ok(None)
    }
}
