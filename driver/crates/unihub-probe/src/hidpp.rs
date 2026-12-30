use anyhow::{Context, Result, bail};
use hidapi::{HidApi, HidDevice};
use std::time::{Duration, Instant};

const LOGITECH_VID: u16 = 0x046d;
const HIDPP_USAGE_PAGE: u16 = 0xff00;
const HIDPP_SHORT_USAGE: u16 = 0x0001;
const HIDPP_LONG_USAGE: u16 = 0x0002;
const SW_ID: u8 = 0x0b;
const DEVICE_INDEX: u8 = 0xff;
const REQUEST_TIMEOUT: Duration = Duration::from_millis(2500);

pub fn hex(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<Vec<_>>()
        .join(" ")
}

fn find<'a>(api: &'a HidApi, usage: u16) -> Result<&'a hidapi::DeviceInfo> {
    api.device_list()
        .find(|info| {
            info.vendor_id() == LOGITECH_VID
                && info.usage_page() == HIDPP_USAGE_PAGE
                && info.usage() == usage
        })
        .with_context(|| format!("HID++ interface with usage {usage:#06x} not found"))
}

pub struct HidppDevice {
    short: HidDevice,
    long: HidDevice,
    pub product: Option<String>,
}

impl HidppDevice {
    pub fn open(api: &HidApi) -> Result<Self> {
        let short = find(api, HIDPP_SHORT_USAGE)?;
        let long = find(api, HIDPP_LONG_USAGE)?;
        let product = short.product_string().map(str::to_owned);
        Ok(Self {
            short: short.open_device(api)?,
            long: long.open_device(api)?,
            product,
        })
    }

    fn drain(&self) {
        let mut buf = [0u8; 64];
        for device in [&self.short, &self.long] {
            for _ in 0..16 {
                match device.read_timeout(&mut buf, 10) {
                    Ok(0) => break,
                    Ok(_) => continue,
                    Err(_) => break,
                }
            }
        }
    }

    /// HID++ 2.0 request. Short requests go to the short collection; the G502
    /// replies on the long collection, so both are polled for the matching reply.
    pub fn request(&self, feature: u8, function: u8, params: &[u8]) -> Result<Vec<u8>> {
        let function_swid = (function << 4) | SW_ID;
        let mut payload = vec![feature, function_swid];
        payload.extend_from_slice(params);

        let (handle, report_id, frame_len) = if payload.len() <= 5 {
            (&self.short, 0x10u8, 7usize)
        } else {
            (&self.long, 0x11u8, 20usize)
        };
        if payload.len() > 18 {
            bail!("HID++ request payload too long: {}", payload.len());
        }

        let mut frame = vec![report_id, DEVICE_INDEX];
        frame.extend_from_slice(&payload);
        frame.resize(frame_len, 0);

        self.drain();
        handle.write(&frame).context("HID++ write failed")?;

        let start = Instant::now();
        let mut buf = [0u8; 64];
        while start.elapsed() < REQUEST_TIMEOUT {
            for (iface, device) in [("long", &self.long), ("short", &self.short)] {
                match device.read_timeout(&mut buf, 100) {
                    Ok(0) => continue,
                    Ok(len) => {
                        let raw = &buf[..len];
                        if raw.len() < 4 || raw[1] != DEVICE_INDEX {
                            continue;
                        }
                        if raw[2] == 0xff {
                            if raw.get(3) == Some(&feature) && raw.get(4) == Some(&function_swid) {
                                let code = raw.get(5).copied().unwrap_or(0);
                                bail!(
                                    "HID++ error: feature {feature:#04x} function {function:#x} code {code:#04x} (rx[{iface}] {})",
                                    hex(raw)
                                );
                            }
                            continue;
                        }
                        if raw[2] == feature && raw[3] == function_swid {
                            return Ok(raw[4..].to_vec());
                        }
                    }
                    Err(err) => {
                        if !err.to_string().to_lowercase().contains("timeout") {
                            bail!("HID++ read failed on {iface}: {err}");
                        }
                    }
                }
            }
        }
        bail!(
            "HID++ timeout: feature {feature:#04x} function {function:#x} params {}",
            hex(params)
        )
    }

    pub fn get_feature(&self, feature_id: u16) -> Result<Option<(u8, u8, u8)>> {
        let data = self.request(0x00, 0x00, &feature_id.to_be_bytes())?;
        if data.len() < 3 || data[0] == 0 {
            return Ok(None);
        }
        Ok(Some((data[0], data[1], data[2])))
    }
}
