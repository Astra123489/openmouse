use std::time::Duration;

use anyhow::{Context, Result, bail};
use unihub_core::{
    ControlDescriptor, ControlGroup, DeviceCapabilities, DeviceDescriptor, DpiRange,
    LightingEffect, LightingZoneDescriptor, builtin_controls,
};

use crate::client::{HidppDevice, Notification};

pub const FEATURE_DPI: u16 = 0x2201;
pub const FEATURE_REPORT_RATE: u16 = 0x8060;
pub const FEATURE_COLOR_LEDS: u16 = 0x8070;
pub const FEATURE_ONBOARD_PROFILES: u16 = 0x8100;
pub const FEATURE_BUTTON_SPY: u16 = 0x8110;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DpiInfo {
    pub sensor_count: u8,
    pub current: u16,
    pub default: u16,
    pub min: u16,
    pub max: u16,
    pub step: u16,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReportRateInfo {
    pub current_hz: u16,
    pub supported_hz: Vec<u16>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EffectInfo {
    pub slot: u8,
    pub effect_id: u16,
    pub name: String,
    pub effect: Option<LightingEffect>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LightingZoneInfo {
    pub index: u8,
    pub key: String,
    pub label: String,
    pub effects: Vec<EffectInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LightingInfo {
    pub zones: Vec<LightingZoneInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SpyInfo {
    pub button_count: u8,
    /// Response byte from the start call; 0 on the G502 HERO.
    pub mode: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SpyState {
    pub bitmap: u16,
    pub pressed_bits: Vec<u8>,
    pub released_bits: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardInfo {
    pub raw: Vec<u8>,
    pub memory_model: u8,
    pub profile_format: u8,
    pub macro_format: u8,
    pub profile_count: u8,
    pub profile_count_oob: u8,
    pub button_count: u8,
    pub sector_count: u8,
    pub sector_size: u16,
    pub flags: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardSector {
    pub sector: u16,
    pub enabled: bool,
    pub data: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardSnapshot {
    pub mode: Option<u8>,
    pub info: OnboardInfo,
    pub header_storage: Option<u8>,
    pub header_error: Option<String>,
    pub headers: Vec<(u16, bool)>,
    pub profiles: Vec<OnboardSector>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardButton {
    pub behavior: u8,
    pub mapping_type: Option<u8>,
    pub value: Option<u16>,
    pub function: Option<u8>,
    pub raw: [u8; 4],
}

impl OnboardButton {
    pub fn from_raw(raw: [u8; 4]) -> Self {
        decode_onboard_button(raw)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardProfile {
    pub sector: u16,
    pub enabled: bool,
    pub report_rate_ms: u8,
    pub default_dpi_index: u8,
    pub shift_dpi_index: u8,
    pub dpi_levels: [u16; 5],
    pub color: [u8; 3],
    pub power_mode: u8,
    pub angle_snap: u8,
    pub write_count: u16,
    pub ps_timeout: u16,
    pub po_timeout: u16,
    pub buttons: Vec<OnboardButton>,
    pub gbuttons: Vec<OnboardButton>,
    pub name: String,
    pub lighting_raw: Vec<u8>,
    pub crc_valid: bool,
    pub raw: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OnboardWriteResult {
    pub sector: u16,
    pub before: Vec<u8>,
    pub after: Vec<u8>,
    pub verified: bool,
}

pub struct Mouse {
    device: HidppDevice,
}

impl Mouse {
    pub fn open() -> Result<Self> {
        Ok(Self {
            device: HidppDevice::open_first()?,
        })
    }

    pub fn product(&self) -> Option<&str> {
        self.device.product.as_deref()
    }

    pub fn serial(&self) -> Option<&str> {
        self.device.serial.as_deref()
    }

    pub fn vendor_id(&self) -> u16 {
        self.device.vendor_id
    }

    pub fn product_id(&self) -> u16 {
        self.device.product_id
    }

    pub fn read_notification(&mut self, timeout: Duration) -> Result<Option<Notification>> {
        self.device.read_notification(timeout)
    }

    pub fn read_dpi(&mut self) -> Result<DpiInfo> {
        if !self.device.has_feature(FEATURE_DPI)? {
            bail!("device does not expose ADJUSTABLE_DPI");
        }
        let sensor_count = self
            .device
            .request_feature(FEATURE_DPI, 0x00, &[])?
            .first()
            .copied()
            .unwrap_or(0);
        let current = self.device.request_feature(FEATURE_DPI, 0x02, &[0x00])?;
        if current.len() < 5 {
            bail!("short DPI response: {:02x?}", current);
        }
        let current_dpi = u16::from_be_bytes([current[1], current[2]]);
        let default_dpi = u16::from_be_bytes([current[3], current[4]]);

        let list = self
            .device
            .request_feature(FEATURE_DPI, 0x01, &[0x00, 0x00, 0x00])?;
        let (min, max, step) = parse_dpi_support(&list)?;
        Ok(DpiInfo {
            sensor_count,
            current: current_dpi,
            default: default_dpi,
            min,
            max,
            step,
        })
    }

    pub fn set_dpi(&mut self, dpi: u16) -> Result<DpiInfo> {
        let info = self.read_dpi()?;
        let dpi = normalize_dpi(dpi, info.min, info.max, info.step);
        self.device.request_feature(
            FEATURE_DPI,
            0x03,
            &[0x00, dpi.to_be_bytes()[0], dpi.to_be_bytes()[1]],
        )?;
        self.read_dpi()
    }

    pub fn read_report_rate(&mut self) -> Result<ReportRateInfo> {
        if !self.device.has_feature(FEATURE_REPORT_RATE)? {
            bail!("device does not expose REPORT_RATE");
        }
        let capabilities = self
            .device
            .request_feature(FEATURE_REPORT_RATE, 0x00, &[])?;
        let mask = capabilities.first().copied().unwrap_or(0);
        let mut supported_hz = Vec::new();
        for bit in 0..8u8 {
            if mask & (1 << bit) != 0 {
                let interval = u16::from(bit) + 1;
                supported_hz.push(1000 / interval);
            }
        }
        supported_hz.sort_unstable_by(|a, b| b.cmp(a));
        let current = self
            .device
            .request_feature(FEATURE_REPORT_RATE, 0x01, &[])?;
        let interval = current.first().copied().unwrap_or(1).max(1);
        Ok(ReportRateInfo {
            current_hz: 1000 / u16::from(interval),
            supported_hz,
        })
    }

    pub fn set_report_rate(&mut self, hz: u16) -> Result<ReportRateInfo> {
        let info = self.read_report_rate()?;
        let interval = supported_hz_to_interval(hz).filter(|interval| {
            let hz = 1000 / interval;
            info.supported_hz.contains(&hz)
        });
        let Some(interval) = interval else {
            bail!("{hz} Hz is not supported by this device");
        };
        self.device
            .request_feature(FEATURE_REPORT_RATE, 0x02, &[interval as u8])?;
        self.read_report_rate()
    }

    pub fn list_lighting(&mut self) -> Result<LightingInfo> {
        if !self.device.has_feature(FEATURE_COLOR_LEDS)? {
            bail!("device does not expose COLOR_LED_EFFECTS");
        }
        let info = self.device.request_feature(FEATURE_COLOR_LEDS, 0x00, &[])?;
        let zone_count = info.first().copied().unwrap_or(0);
        let mut zones = Vec::new();
        for zone_index in 0..zone_count {
            let zone = match self.list_zone(zone_index) {
                Ok(zone) => zone,
                Err(_) => continue,
            };
            zones.push(zone);
        }
        Ok(LightingInfo { zones })
    }

    fn list_zone(&mut self, zone_index: u8) -> Result<LightingZoneInfo> {
        let info =
            self.device
                .request_feature(FEATURE_COLOR_LEDS, 0x01, &[zone_index, 0xff, 0x00])?;
        if info.len() < 4 {
            bail!("short LED zone response: {:02x?}", info);
        }
        let location = u16::from_be_bytes([info[1], info[2]]);
        let effect_count = info[3];
        let key = zone_key(location, zone_index);
        let label = zone_label(location, zone_index);
        let mut effects = Vec::new();
        for slot in 0..effect_count {
            let Ok(effect) =
                self.device
                    .request_feature(FEATURE_COLOR_LEDS, 0x02, &[zone_index, slot, 0x00])
            else {
                continue;
            };
            if effect.len() < 8 {
                continue;
            }
            let effect_id = u16::from_be_bytes([effect[2], effect[3]]);
            let effect_kind = lighting_effect_from_id(effect_id);
            effects.push(EffectInfo {
                slot,
                effect_id,
                name: effect_name(effect_id),
                effect: effect_kind,
            });
        }
        Ok(LightingZoneInfo {
            index: zone_index,
            key,
            label,
            effects,
        })
    }

    pub fn read_zone_state(&mut self, zone_index: u8) -> Result<Vec<u8>> {
        self.device
            .request_feature(FEATURE_COLOR_LEDS, 0x0e, &[zone_index])
    }

    /// Apply a lighting effect. HID++ writes on this device are volatile.
    pub fn set_lighting(
        &mut self,
        zone_key: &str,
        effect: LightingEffect,
        color: [u8; 3],
        brightness: u8,
        rate_ms: u16,
    ) -> Result<()> {
        let lighting = self.list_lighting()?;
        let zone = lighting
            .zones
            .iter()
            .find(|zone| zone.key == zone_key)
            .or_else(|| lighting.zones.first())
            .ok_or_else(|| anyhow::anyhow!("no lighting zones on this device"))?;
        let slot = zone
            .effects
            .iter()
            .find(|entry| entry.effect == Some(effect))
            .map(|entry| entry.slot)
            .ok_or_else(|| anyhow::anyhow!("effect {effect:?} is not supported by this zone"))?;

        // Claim the LED pipeline so firmware animations do not race our writes.
        let _ = self
            .device
            .request_feature(FEATURE_COLOR_LEDS, 0x08, &[0x01, 0x01]);

        let payload = effect_payload(effect, color, brightness, rate_ms);
        let mut params = vec![zone.index, slot];
        params.extend_from_slice(&payload);
        params.push(0x00);
        self.device
            .request_feature(FEATURE_COLOR_LEDS, 0x03, &params)?;
        Ok(())
    }

    /// Function 0x01 of MouseButtonSpy. Starts raw button reporting; the
    /// feature is not persistent across device sleep, reconnect, or mode
    /// changes, so callers must arm it again after those events.
    pub fn start_spy(&mut self) -> Result<SpyInfo> {
        if !self.device.has_feature(FEATURE_BUTTON_SPY)? {
            bail!("device does not expose MOUSE_BUTTON_SPY");
        }
        let count = self.device.request_feature(FEATURE_BUTTON_SPY, 0x00, &[])?;
        let mode = self.device.request_feature(FEATURE_BUTTON_SPY, 0x01, &[])?;
        Ok(SpyInfo {
            button_count: count.first().copied().unwrap_or(0),
            mode: mode.first().copied().unwrap_or(0),
        })
    }

    pub fn read_button_remapping(&mut self) -> Result<Vec<u8>> {
        self.device.request_feature(FEATURE_BUTTON_SPY, 0x03, &[])
    }

    /// Host-mode Logitech software can zero 0x8110 entries for buttons it
    /// handles itself. Those buttons then never reach Windows as HID buttons
    /// (the G502's Back/Forward are zeroed after G HUB runs). Restore entries
    /// 1-5 so the first five buttons stay physical; UniHub still remaps them
    /// above the device.
    pub fn ensure_native_buttons(&mut self) -> Result<bool> {
        if !self.device.has_feature(FEATURE_BUTTON_SPY)? {
            return Ok(false);
        }
        let count = self
            .device
            .request_feature(FEATURE_BUTTON_SPY, 0x00, &[])?
            .first()
            .copied()
            .unwrap_or(0);
        let native = usize::from(count).min(5);
        if native == 0 {
            return Ok(false);
        }
        let data = self.read_button_remapping()?;
        if data.len() < 16 {
            bail!("short button remapping table: {} bytes", data.len());
        }
        let mut table = [0u8; 16];
        table.copy_from_slice(&data[..16]);
        if !set_native_buttons(&mut table, native) {
            return Ok(false);
        }
        self.device
            .request_feature(FEATURE_BUTTON_SPY, 0x04, &table)?;
        let verify = self.read_button_remapping()?;
        if verify.len() < 16 || verify[..native] != table[..native] {
            bail!("button remapping table did not verify");
        }
        Ok(true)
    }

    pub fn poll_spy(&mut self, previous: u16, timeout: Duration) -> Result<Option<SpyState>> {
        let feature_index = self
            .device
            .feature_index(FEATURE_BUTTON_SPY)?
            .ok_or_else(|| anyhow::anyhow!("device does not expose MOUSE_BUTTON_SPY"))?;
        let Some(notification) = self.device.read_notification(timeout)? else {
            return Ok(None);
        };
        if notification.feature_index != feature_index || notification.function != 0 {
            return Ok(None);
        }
        let bitmap = u16::from_be_bytes([
            notification.data.first().copied().unwrap_or(0),
            notification.data.get(1).copied().unwrap_or(0),
        ]);
        Ok(Some(spy_state(previous, bitmap)))
    }

    pub fn read_onboard_mode(&mut self) -> Option<u8> {
        if !self.device.has_feature(FEATURE_ONBOARD_PROFILES).ok()? {
            return None;
        }
        self.device
            .request_feature(FEATURE_ONBOARD_PROFILES, 0x02, &[])
            .ok()
            .and_then(|data| data.first().copied())
    }

    pub fn set_host_mode(&mut self) -> Result<()> {
        self.set_onboard_mode(0x02)
    }

    pub fn set_onboard_mode(&mut self, mode: u8) -> Result<()> {
        self.device
            .request_feature(FEATURE_ONBOARD_PROFILES, 0x01, &[mode])?;
        Ok(())
    }

    pub fn ensure_host_mode(&mut self) -> Result<Option<u8>> {
        if !self.device.has_feature(FEATURE_ONBOARD_PROFILES)? {
            return Ok(None);
        }
        let current = self.read_onboard_mode();
        if current == Some(0x02) {
            return Ok(current);
        }
        self.set_host_mode()?;
        Ok(self.read_onboard_mode())
    }

    pub fn read_onboard_info(&mut self) -> Result<OnboardInfo> {
        if !self.device.has_feature(FEATURE_ONBOARD_PROFILES)? {
            bail!("device does not expose ONBOARD_PROFILES");
        }
        let raw = self
            .device
            .request_feature(FEATURE_ONBOARD_PROFILES, 0x00, &[])?;
        if raw.len() < 10 {
            bail!(
                "short ONBOARD_PROFILES info: {} bytes ({raw:02x?})",
                raw.len()
            );
        }
        Ok(OnboardInfo {
            memory_model: raw[0],
            profile_format: raw[1],
            macro_format: raw[2],
            profile_count: raw[3],
            profile_count_oob: raw[4],
            button_count: raw[5],
            sector_count: raw[6],
            sector_size: u16::from_be_bytes([raw[7], raw[8]]),
            flags: raw[9],
            raw,
        })
    }

    pub fn read_onboard_headers(&mut self) -> Result<(u8, Vec<(u16, bool)>)> {
        if !self.device.has_feature(FEATURE_ONBOARD_PROFILES)? {
            bail!("device does not expose ONBOARD_PROFILES");
        }
        let mut storage = 0u8;
        let mut chunk =
            self.device
                .request_feature(FEATURE_ONBOARD_PROFILES, 0x05, &[0, 0, 0, 0])?;
        if chunk.len() >= 4
            && (chunk[..4].iter().all(|byte| *byte == 0)
                || chunk[..4].iter().all(|byte| *byte == 0xff))
        {
            storage = 1;
            chunk = self
                .device
                .request_feature(FEATURE_ONBOARD_PROFILES, 0x05, &[1, 0, 0, 0])?;
        }

        let mut entries = Vec::new();
        let mut offset = 0u16;
        loop {
            if chunk.len() < 3 {
                break;
            }
            let sector = u16::from_be_bytes([chunk[0], chunk[1]]);
            if sector == 0xffff {
                break;
            }
            entries.push((sector, chunk[2] != 0));
            if entries.len() >= 16 {
                break;
            }
            offset = offset.saturating_add(4);
            chunk = self.device.request_feature(
                FEATURE_ONBOARD_PROFILES,
                0x05,
                &[storage, 0, (offset >> 8) as u8, offset as u8],
            )?;
        }
        Ok((storage, entries))
    }

    pub fn read_onboard_sector(&mut self, sector: u16, size: usize) -> Result<Vec<u8>> {
        if !(16..=8192).contains(&size) {
            bail!("invalid onboard sector size: {size}");
        }
        let mut data = Vec::with_capacity(size);
        let mut offset = 0usize;
        while offset + 16 <= size {
            let chunk = self.read_onboard_chunk(sector, offset)?;
            if chunk.len() < 16 {
                bail!(
                    "short onboard chunk sector {sector} offset {offset}: {} bytes",
                    chunk.len()
                );
            }
            data.extend_from_slice(&chunk[..16]);
            offset += 16;
        }
        if data.len() < size {
            let last = size - 16;
            let chunk = self.read_onboard_chunk(sector, last)?;
            let skip = data.len().saturating_sub(last);
            if skip < chunk.len() {
                let take = (size - data.len()).min(chunk.len() - skip);
                data.extend_from_slice(&chunk[skip..skip + take]);
            }
        }
        if data.len() < size {
            bail!(
                "short onboard sector {sector}: {} of {size} bytes",
                data.len()
            );
        }
        Ok(data)
    }

    pub fn read_onboard_snapshot(&mut self, profile_limit: usize) -> Result<OnboardSnapshot> {
        let mode = self.read_onboard_mode();
        let info = self.read_onboard_info()?;
        let size = usize::from(info.sector_size);
        if !(16..=8192).contains(&size) {
            bail!("invalid onboard sector size: {size}");
        }
        let (header_storage, headers, header_error) = match self.read_onboard_headers() {
            Ok((storage, headers)) => (Some(storage), headers, None),
            Err(error) => (None, Vec::new(), Some(error.to_string())),
        };

        let mut profiles = Vec::new();
        for &(sector, enabled) in headers.iter().take(profile_limit) {
            if sector >= u16::from(info.sector_count) {
                continue;
            }
            let data = self.read_onboard_sector(sector, size)?;
            profiles.push(OnboardSector {
                sector,
                enabled,
                data,
            });
        }

        Ok(OnboardSnapshot {
            mode,
            info,
            header_storage,
            header_error,
            headers,
            profiles,
        })
    }

    fn read_onboard_chunk(&mut self, sector: u16, offset: usize) -> Result<Vec<u8>> {
        self.device.request_feature(
            FEATURE_ONBOARD_PROFILES,
            0x05,
            &[
                (sector >> 8) as u8,
                sector as u8,
                (offset >> 8) as u8,
                offset as u8,
            ],
        )
    }

    pub fn descriptor(&mut self) -> Result<DeviceDescriptor> {
        let product_id = self.product_id();
        let vendor_id = self.vendor_id();
        let name = self
            .product()
            .map(str::to_owned)
            .unwrap_or_else(|| "Logitech Mouse".to_string());
        let is_g502 = product_id == 0xc08b || name.to_ascii_uppercase().contains("G502");

        let dpi = self.read_dpi().ok();
        let rates = self.read_report_rate().ok();
        let lighting = self
            .list_lighting()
            .unwrap_or(LightingInfo { zones: Vec::new() });
        let controls = if is_g502 {
            g502_controls()
        } else {
            builtin_controls()
        };
        let lighting_zones = lighting
            .zones
            .iter()
            .map(|zone| LightingZoneDescriptor {
                id: zone.key.clone(),
                label: zone.label.clone(),
            })
            .collect();

        Ok(DeviceDescriptor {
            id: self
                .serial()
                .filter(|serial| !serial.trim().is_empty())
                .map(|serial| format!("logitech-{serial}"))
                .unwrap_or_else(|| format!("logitech-{vendor_id:04x}-{product_id:04x}")),
            name,
            vendor: "Logitech".into(),
            vendor_id,
            product_id,
            serial: self.serial().map(str::to_owned),
            transport: "USB".into(),
            capabilities: DeviceCapabilities {
                dpi: dpi.is_some(),
                lighting: !lighting.zones.is_empty(),
                report_rate: rates.is_some(),
                battery: false,
                hidpp: true,
                dpi_range: dpi.as_ref().map(|info| DpiRange {
                    min: info.min,
                    max: info.max,
                    step: info.step,
                }),
                report_rates_hz: rates.map(|info| info.supported_hz).unwrap_or_default(),
            },
            controls,
            lighting_zones,
            battery: None,
            firmware: None,
        })
    }
}

fn g502_controls() -> Vec<ControlDescriptor> {
    use ControlGroup::*;
    vec![
        ControlDescriptor::new("mouse.left", "Primary Click", Primary),
        ControlDescriptor::new("mouse.right", "Secondary Click", Primary),
        ControlDescriptor::new("mouse.middle", "Middle Click", Primary),
        ControlDescriptor::new("mouse.back", "Back", Side),
        ControlDescriptor::new("mouse.forward", "Forward", Side),
        ControlDescriptor::new("wheel.left", "Scroll Left", Wheel),
        ControlDescriptor::new("wheel.right", "Scroll Right", Wheel),
        ControlDescriptor::new("mouse.sniper", "Sniper / DPI Shift", Dpi),
        ControlDescriptor::new("mouse.dpi_up", "DPI Up", Dpi),
        ControlDescriptor::new("mouse.dpi_down", "DPI Down", Dpi),
        ControlDescriptor::new("mouse.profile", "Onboard Profile Cycle", Custom),
    ]
}

/// G502 HERO onboard profile button indices, verified against the live device:
/// 1-5 mouse buttons, 6 shift DPI, 7 previous DPI, 8 next DPI, 9 cycle profile,
/// 10 tilt right, 11 tilt left.
pub const G502_ONBOARD_BUTTONS: [(&str, u8); 11] = [
    ("mouse.left", 1),
    ("mouse.right", 2),
    ("mouse.middle", 3),
    ("mouse.back", 4),
    ("mouse.forward", 5),
    ("mouse.sniper", 6),
    ("mouse.dpi_down", 7),
    ("mouse.dpi_up", 8),
    ("mouse.profile", 9),
    ("wheel.right", 10),
    ("wheel.left", 11),
];

pub fn g502_onboard_button_index(control: &str) -> Option<u8> {
    G502_ONBOARD_BUTTONS
        .iter()
        .find(|(id, _)| *id == control)
        .map(|(_, index)| *index)
}

pub fn g502_control_for_onboard_button(index: u8) -> Option<&'static str> {
    G502_ONBOARD_BUTTONS
        .iter()
        .find(|(_, button_index)| *button_index == index)
        .map(|(control, _)| *control)
}

/// The G502 HERO control captured by each MouseButtonSpy bit. Bits 0-2 are
/// OS-visible primary buttons handled by the input hook. The remaining buttons
/// are mirrored here because some Logitech configurations consume their OS
/// reports before the input hook sees them.
pub fn g502_spy_bit_control(bit: u8) -> Option<&'static str> {
    match bit {
        3 => Some("mouse.back"),
        4 => Some("mouse.forward"),
        5 => Some("mouse.sniper"),
        6 => Some("mouse.dpi_down"),
        7 => Some("mouse.dpi_up"),
        8 => Some("mouse.profile"),
        9 => Some("wheel.right"),
        10 => Some("wheel.left"),
        _ => None,
    }
}

pub fn normalize_dpi(value: u16, min: u16, max: u16, step: u16) -> u16 {
    let step = step.max(1);
    let clamped = value.clamp(min, max);
    let offset = clamped - min;
    let rounded = min + ((offset + step / 2) / step) * step;
    rounded.clamp(min, max)
}

pub fn parse_dpi_support(data: &[u8]) -> Result<(u16, u16, u16)> {
    if data.len() < 3 {
        bail!("short DPI list: {:02x?}", data);
    }
    let values = &data[1..];
    let mut list: Vec<u16> = Vec::new();
    let mut index = 0usize;
    while index + 2 <= values.len() {
        let value = u16::from_be_bytes([values[index], values[index + 1]]);
        if value == 0 {
            break;
        }
        if value >> 13 == 0b111 {
            let step = value & 0x1fff;
            if index + 4 > values.len() {
                break;
            }
            let last = u16::from_be_bytes([values[index + 2], values[index + 3]]);
            if let Some(previous) = list.last().copied() {
                if step > 0 && last > previous {
                    let mut next = previous.saturating_add(step);
                    while next <= last {
                        list.push(next);
                        next = next.saturating_add(step);
                    }
                }
            }
            index += 4;
        } else {
            list.push(value);
            index += 2;
        }
    }
    let min = *list.first().context("empty DPI list")?;
    let max = *list.last().context("empty DPI list")?;
    let step = if list.len() >= 2 {
        list[1].saturating_sub(list[0]).max(1)
    } else {
        50
    };
    Ok((min, max, step))
}

fn supported_hz_to_interval(hz: u16) -> Option<u16> {
    if hz == 0 {
        return None;
    }
    let interval = 1000 / hz;
    if interval == 0 || 1000 % hz != 0 {
        return None;
    }
    Some(interval)
}

fn zone_key(location: u16, index: u8) -> String {
    match location {
        1 => "primary".into(),
        2 => "logo".into(),
        _ => format!("zone{index}"),
    }
}

fn zone_label(location: u16, index: u8) -> String {
    match location {
        1 => "Primary".into(),
        2 => "Logo".into(),
        3 => "Left Side".into(),
        4 => "Right Side".into(),
        5 => "Combined".into(),
        _ => format!("Zone {}", index + 1),
    }
}

fn lighting_effect_from_id(id: u16) -> Option<LightingEffect> {
    match id {
        0x00 => Some(LightingEffect::Off),
        0x01 => Some(LightingEffect::Fixed),
        0x0a => Some(LightingEffect::Breathing),
        0x03 => Some(LightingEffect::ColorCycle),
        _ => None,
    }
}

fn effect_name(id: u16) -> String {
    match id {
        0x00 => "Off".into(),
        0x01 => "Fixed".into(),
        0x0a => "Breathing".into(),
        0x03 => "Color Cycle".into(),
        other => format!("Effect {other:#04x}"),
    }
}

fn effect_payload(
    effect: LightingEffect,
    color: [u8; 3],
    brightness: u8,
    rate_ms: u16,
) -> [u8; 10] {
    let brightness = brightness.min(100);
    let [period_hi, period_lo] = rate_ms.to_be_bytes();
    let mut payload = [0u8; 10];
    match effect {
        LightingEffect::Off => {}
        LightingEffect::Fixed => {
            payload[0..3].copy_from_slice(&color);
            payload[3] = 0x02;
        }
        LightingEffect::Breathing => {
            payload[0..3].copy_from_slice(&color);
            payload[3] = period_hi;
            payload[4] = period_lo;
            payload[5] = 0x00;
            payload[6] = brightness;
        }
        LightingEffect::ColorCycle => {
            payload[5] = period_hi;
            payload[6] = period_lo;
            payload[7] = brightness;
        }
    }
    payload
}

/// Entry N of the 0x8110 table is the HID action for physical button N+1.
/// Values 1-5 are the standard mouse buttons; 0 makes a button spy-only.
fn set_native_buttons(table: &mut [u8; 16], count: usize) -> bool {
    let mut changed = false;
    for (index, entry) in table.iter_mut().take(count.min(5)).enumerate() {
        let native = (index + 1) as u8;
        if *entry != native {
            *entry = native;
            changed = true;
        }
    }
    changed
}

fn spy_state(previous: u16, current: u16) -> SpyState {
    let pressed = current & !previous;
    let released = previous & !current;
    SpyState {
        bitmap: current,
        pressed_bits: bits(pressed),
        released_bits: bits(released),
    }
}

fn bits(bitmap: u16) -> Vec<u8> {
    (0..11).filter(|bit| bitmap & (1 << bit) != 0).collect()
}

pub fn parse_onboard_profile(info: &OnboardInfo, sector: &OnboardSector) -> Result<OnboardProfile> {
    if info.profile_format != 2 {
        bail!("unsupported onboard profile format {}", info.profile_format);
    }
    let data = &sector.data;
    if data.len() < 256 {
        bail!(
            "short onboard profile sector {}: {} bytes",
            sector.sector,
            data.len()
        );
    }

    let button_count = usize::from(info.button_count).min(16);
    let gbutton_count = if info.flags & 0x03 == 0x02 {
        button_count
    } else {
        0
    };
    let dpi_levels: [u16; 5] =
        std::array::from_fn(|index| u16::from_le_bytes([data[3 + index * 2], data[4 + index * 2]]));
    let buttons = (0..button_count)
        .map(|index| {
            let offset = 32 + index * 4;
            decode_onboard_button([
                data[offset],
                data[offset + 1],
                data[offset + 2],
                data[offset + 3],
            ])
        })
        .collect();
    let gbuttons = (0..gbutton_count)
        .map(|index| {
            let offset = 96 + index * 4;
            decode_onboard_button([
                data[offset],
                data[offset + 1],
                data[offset + 2],
                data[offset + 3],
            ])
        })
        .collect();
    let stored_crc = u16::from_be_bytes([data[data.len() - 2], data[data.len() - 1]]);
    let crc_valid = crc16_ccitt(&data[..data.len() - 2]) == stored_crc;

    Ok(OnboardProfile {
        sector: sector.sector,
        enabled: sector.enabled,
        report_rate_ms: data[0],
        default_dpi_index: data[1],
        shift_dpi_index: data[2],
        dpi_levels,
        color: [data[13], data[14], data[15]],
        power_mode: data[16],
        angle_snap: data[17],
        write_count: u16::from_le_bytes([data[18], data[19]]),
        ps_timeout: u16::from_le_bytes([data[28], data[29]]),
        po_timeout: u16::from_le_bytes([data[30], data[31]]),
        buttons,
        gbuttons,
        name: decode_onboard_name(&data[160..208]),
        lighting_raw: data[208..252].to_vec(),
        crc_valid,
        raw: data.clone(),
    })
}

fn decode_onboard_button(raw: [u8; 4]) -> OnboardButton {
    let behavior = raw[0] >> 4;
    let (mapping_type, value, function) = match behavior {
        0x08 => (
            Some(raw[1]),
            Some(u16::from_be_bytes([raw[2], raw[3]])),
            None,
        ),
        0x09 => (None, Some(u16::from(raw[3])), Some(raw[1])),
        _ => (None, None, None),
    };
    OnboardButton {
        behavior,
        mapping_type,
        value,
        function,
        raw,
    }
}

fn decode_onboard_name(bytes: &[u8]) -> String {
    let mut units = Vec::new();
    for chunk in bytes.chunks_exact(2) {
        let unit = u16::from_le_bytes([chunk[0], chunk[1]]);
        if unit == 0 || unit == 0xffff {
            break;
        }
        units.push(unit);
    }
    String::from_utf16_lossy(&units)
}

pub(crate) fn crc16_ccitt(data: &[u8]) -> u16 {
    let mut crc = 0xffffu16;
    for byte in data {
        crc ^= u16::from(*byte) << 8;
        for _ in 0..8 {
            crc = if crc & 0x8000 != 0 {
                (crc << 1) ^ 0x1021
            } else {
                crc << 1
            };
        }
    }
    crc
}

impl OnboardProfile {
    pub fn encode(&self) -> Result<Vec<u8>> {
        let mut data = self.raw.clone();
        if data.len() < 256 {
            bail!("cannot encode a short profile sector: {} bytes", data.len());
        }

        data[0] = self.report_rate_ms;
        data[1] = self.default_dpi_index;
        data[2] = self.shift_dpi_index;
        for (index, level) in self.dpi_levels.iter().enumerate() {
            let offset = 3 + index * 2;
            data[offset..offset + 2].copy_from_slice(&level.to_le_bytes());
        }
        data[13..16].copy_from_slice(&self.color);
        data[16] = self.power_mode;
        data[17] = self.angle_snap;
        data[18..20].copy_from_slice(&self.write_count.to_le_bytes());
        data[28..30].copy_from_slice(&self.ps_timeout.to_le_bytes());
        data[30..32].copy_from_slice(&self.po_timeout.to_le_bytes());

        for (index, button) in self.buttons.iter().take(16).enumerate() {
            let offset = 32 + index * 4;
            data[offset..offset + 4].copy_from_slice(&button.raw);
        }
        for (index, button) in self.gbuttons.iter().take(16).enumerate() {
            let offset = 96 + index * 4;
            data[offset..offset + 4].copy_from_slice(&button.raw);
        }

        if decode_onboard_name(&data[160..208]) != self.name {
            data[160..208].copy_from_slice(&encode_onboard_name(&self.name));
        }
        if self.lighting_raw.len() == 44 {
            data[208..252].copy_from_slice(&self.lighting_raw);
        }

        let crc_offset = data.len() - 2;
        let crc = crc16_ccitt(&data[..crc_offset]);
        data[crc_offset..].copy_from_slice(&crc.to_be_bytes());
        Ok(data)
    }
}

fn encode_onboard_name(name: &str) -> [u8; 48] {
    let mut bytes = [0xffu8; 48];
    if !name.is_empty() {
        bytes.fill(0);
        let mut offset = 0;
        for unit in name.encode_utf16().take(24) {
            bytes[offset..offset + 2].copy_from_slice(&unit.to_le_bytes());
            offset += 2;
        }
    }
    bytes
}

impl Mouse {
    pub fn write_onboard_profile(
        &mut self,
        profile: &OnboardProfile,
    ) -> Result<OnboardWriteResult> {
        if profile.sector == 0 {
            bail!("refusing to write the onboard control sector");
        }
        if profile.raw.len() < 256 {
            bail!(
                "cannot write a short profile sector: {} bytes",
                profile.raw.len()
            );
        }

        let size = profile.raw.len();
        let before = self.read_onboard_sector(profile.sector, size)?;
        let encoded = profile.encode()?;
        self.write_onboard_sector(profile.sector, &encoded)?;
        let after = self.read_onboard_sector(profile.sector, size)?;

        let crc_offset = after.len().saturating_sub(2);
        let stored_crc = u16::from_be_bytes([after[crc_offset], after[crc_offset + 1]]);
        let crc_valid = crc16_ccitt(&after[..crc_offset]) == stored_crc;
        let verified = after.len() == encoded.len()
            && crc_valid
            && after
                .iter()
                .zip(encoded.iter())
                .enumerate()
                .all(|(index, (left, right))| {
                    index == 18 || index == 19 || index >= crc_offset || left == right
                });

        if !verified {
            let restore = self.write_onboard_sector(profile.sector, &before);
            bail!(
                "onboard sector {} verification failed (restore: {:?})",
                profile.sector,
                restore
            );
        }

        Ok(OnboardWriteResult {
            sector: profile.sector,
            before,
            after,
            verified,
        })
    }

    fn write_onboard_sector(&mut self, sector: u16, data: &[u8]) -> Result<()> {
        if !(16..=8192).contains(&data.len()) {
            bail!("invalid onboard write length: {}", data.len());
        }
        let size = data.len();
        self.device.request_feature(
            FEATURE_ONBOARD_PROFILES,
            0x06,
            &[
                (sector >> 8) as u8,
                sector as u8,
                0,
                0,
                (size >> 8) as u8,
                size as u8,
            ],
        )?;
        for chunk in data.chunks(16) {
            let mut payload = [0xffu8; 16];
            payload[..chunk.len()].copy_from_slice(chunk);
            self.device
                .request_feature(FEATURE_ONBOARD_PROFILES, 0x07, &payload)?;
        }
        self.device
            .request_feature(FEATURE_ONBOARD_PROFILES, 0x08, &[])?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_the_observed_g502_dpi_list() {
        let data = [0x00, 0x00, 0x64, 0xe0, 0x32, 0x64, 0x00, 0x00];
        let (min, max, step) = parse_dpi_support(&data).unwrap();
        assert_eq!(min, 100);
        assert_eq!(max, 25_600);
        assert_eq!(step, 50);
    }

    #[test]
    fn normalizes_dpi_to_step() {
        assert_eq!(normalize_dpi(1_234, 100, 25_600, 50), 1_250);
        assert_eq!(normalize_dpi(30, 100, 25_600, 50), 100);
        assert_eq!(normalize_dpi(60_000, 100, 25_600, 50), 25_600);
    }

    #[test]
    fn parses_a_rate_mask() {
        assert_eq!(supported_hz_to_interval(1000), Some(1));
        assert_eq!(supported_hz_to_interval(500), Some(2));
        assert_eq!(supported_hz_to_interval(125), Some(8));
        assert_eq!(supported_hz_to_interval(333), None);
    }

    #[test]
    fn builds_effect_payloads() {
        let fixed = effect_payload(LightingEffect::Fixed, [0x11, 0x22, 0x33], 100, 8000);
        assert_eq!(&fixed[0..4], &[0x11, 0x22, 0x33, 0x02]);

        let breathe = effect_payload(LightingEffect::Breathing, [1, 2, 3], 80, 5000);
        assert_eq!(&breathe[0..3], &[1, 2, 3]);
        assert_eq!(&breathe[3..5], &[0x13, 0x88]);
        assert_eq!(breathe[6], 80);

        let cycle = effect_payload(LightingEffect::ColorCycle, [0, 0, 0], 70, 8000);
        assert_eq!(&cycle[5..7], &[0x1f, 0x40]);
        assert_eq!(cycle[7], 70);
    }

    #[test]
    fn decodes_spy_transitions() {
        let state = spy_state(0x0020, 0x0040);
        assert_eq!(state.pressed_bits, vec![6]);
        assert_eq!(state.released_bits, vec![5]);
        assert_eq!(state.bitmap, 0x0040);
    }

    #[test]
    fn restores_the_first_five_native_buttons_without_touching_the_rest() {
        let mut table = [0u8; 16];
        table[6] = 7;
        assert!(set_native_buttons(&mut table, 11));
        assert_eq!(
            &table[..7],
            &[1, 2, 3, 4, 5, 0, 7],
            "buttons 1-5 become native; spy-only and later entries stay"
        );
        assert!(
            !set_native_buttons(&mut table, 11),
            "a native table is stable"
        );

        let mut three = [0u8; 16];
        assert!(set_native_buttons(&mut three, 3));
        assert_eq!(&three[..4], &[1, 2, 3, 0]);
    }

    #[test]
    fn maps_zone_locations() {
        assert_eq!(zone_key(1, 0), "primary");
        assert_eq!(zone_key(2, 1), "logo");
        assert_eq!(zone_label(1, 0), "Primary");
        assert_eq!(zone_label(2, 1), "Logo");
    }

    #[test]
    fn maps_spy_bits_to_controls() {
        assert_eq!(g502_spy_bit_control(3), Some("mouse.back"));
        assert_eq!(g502_spy_bit_control(4), Some("mouse.forward"));
        assert_eq!(g502_spy_bit_control(5), Some("mouse.sniper"));
        assert_eq!(g502_spy_bit_control(6), Some("mouse.dpi_down"));
        assert_eq!(g502_spy_bit_control(7), Some("mouse.dpi_up"));
        assert_eq!(g502_spy_bit_control(8), Some("mouse.profile"));
        assert_eq!(g502_spy_bit_control(9), Some("wheel.right"));
        assert_eq!(g502_spy_bit_control(10), Some("wheel.left"));
        assert_eq!(g502_spy_bit_control(0), None);
    }

    #[test]
    fn maps_g502_controls_to_onboard_button_indices() {
        let expected = [
            ("mouse.left", 1),
            ("mouse.right", 2),
            ("mouse.middle", 3),
            ("mouse.back", 4),
            ("mouse.forward", 5),
            ("mouse.sniper", 6),
            ("mouse.dpi_down", 7),
            ("mouse.dpi_up", 8),
            ("mouse.profile", 9),
            ("wheel.right", 10),
            ("wheel.left", 11),
        ];
        for (control, index) in expected {
            assert_eq!(g502_onboard_button_index(control), Some(index));
            assert_eq!(g502_control_for_onboard_button(index), Some(control));
        }

        let mut indices: Vec<u8> = G502_ONBOARD_BUTTONS
            .iter()
            .map(|(_, index)| *index)
            .collect();
        indices.sort_unstable();
        assert_eq!(indices, (1..=11).collect::<Vec<u8>>());
        assert_eq!(g502_onboard_button_index("mouse.unknown"), None);
        assert_eq!(g502_control_for_onboard_button(0), None);
    }

    #[test]
    fn parses_a_format_2_onboard_profile() {
        let mut data = vec![0u8; 256];
        data[0] = 1;
        data[1] = 1;
        data[2] = 0;
        for (index, level) in [1200u16, 2400, 3200, 6400, 0].iter().enumerate() {
            data[3 + index * 2..5 + index * 2].copy_from_slice(&level.to_le_bytes());
        }
        data[32..36].copy_from_slice(&[0x80, 0x01, 0x00, 0x01]);
        data[96..100].copy_from_slice(&[0x90, 0x07, 0xff, 0xff]);
        for (index, unit) in "Test".encode_utf16().enumerate() {
            data[160 + index * 2..162 + index * 2].copy_from_slice(&unit.to_le_bytes());
        }
        let crc = crc16_ccitt(&data[..254]);
        data[254..256].copy_from_slice(&crc.to_be_bytes());

        let info = OnboardInfo {
            raw: Vec::new(),
            memory_model: 1,
            profile_format: 2,
            macro_format: 1,
            profile_count: 5,
            profile_count_oob: 5,
            button_count: 2,
            sector_count: 16,
            sector_size: 256,
            flags: 0x02,
        };
        let sector = OnboardSector {
            sector: 1,
            enabled: true,
            data,
        };
        let profile = parse_onboard_profile(&info, &sector).unwrap();

        assert_eq!(profile.report_rate_ms, 1);
        assert_eq!(profile.dpi_levels, [1200, 2400, 3200, 6400, 0]);
        assert_eq!(profile.buttons[0].behavior, 0x08);
        assert_eq!(profile.buttons[0].mapping_type, Some(0x01));
        assert_eq!(profile.buttons[0].value, Some(1));
        assert_eq!(profile.gbuttons[0].function, Some(0x07));
        assert_eq!(profile.name, "Test");
        assert!(profile.crc_valid);

        let encoded = profile.encode().unwrap();
        assert_eq!(encoded, sector.data);

        let mut changed = profile.clone();
        changed.dpi_levels[0] = 800;
        let encoded = changed.encode().unwrap();
        assert_ne!(encoded, sector.data);
        let reparsed = parse_onboard_profile(
            &info,
            &OnboardSector {
                sector: 1,
                enabled: true,
                data: encoded,
            },
        )
        .unwrap();
        assert_eq!(reparsed.dpi_levels[0], 800);
        assert!(reparsed.crc_valid);
    }
}
