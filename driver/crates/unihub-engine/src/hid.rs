//! Read-only HID inventory used to establish what Windows actually exposes
//! before any extra-button remapping is attempted.

use std::collections::{BTreeMap, BTreeSet};

use anyhow::{Context, Result};
use hidapi::HidApi;
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct HidUsage {
    pub page: u16,
    pub usage: u16,
}

#[derive(Debug, Clone, Serialize)]
pub struct HidInterfaceInfo {
    pub path: String,
    pub interface_number: i32,
    pub usage_page: u16,
    pub usage: u16,
    pub is_mouse_collection: bool,
    pub standard_buttons: usize,
    pub button_usages: Vec<u16>,
    pub consumer_controls: usize,
    pub vendor_pages: Vec<u16>,
    pub top_level_usages: Vec<HidUsage>,
    pub descriptor_bytes: usize,
    pub descriptor_error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct HidDeviceInfo {
    pub vendor_id: u16,
    pub product_id: u16,
    pub manufacturer: Option<String>,
    pub product: Option<String>,
    pub serial: Option<String>,
    pub is_mouse: bool,
    pub interfaces: Vec<HidInterfaceInfo>,
}

#[derive(Debug, Clone, Serialize)]
pub struct HidButtonField {
    pub report_id: Option<u8>,
    pub bit_offset: u32,
    pub bit_count: u32,
    pub report_count: u32,
    pub report_size: u32,
    pub usages: Vec<u16>,
}

#[derive(Debug, Default, Clone)]
struct DescriptorSummary {
    buttons: usize,
    button_usages: Vec<u16>,
    button_fields: Vec<HidButtonField>,
    consumers: usize,
    vendor_pages: BTreeSet<u16>,
    top_level_usages: Vec<HidUsage>,
}

#[derive(Debug, Clone, Copy)]
struct GlobalState {
    usage_page: u16,
    report_count: u32,
    report_size: u32,
    report_id: u8,
}

impl Default for GlobalState {
    fn default() -> Self {
        Self {
            usage_page: 0,
            report_count: 0,
            report_size: 0,
            report_id: 0,
        }
    }
}

#[derive(Debug, Default, Clone)]
struct LocalState {
    usages: Vec<HidUsage>,
    usage_min: Option<HidUsage>,
    usage_max: Option<HidUsage>,
}

fn read_uint(bytes: &[u8], position: &mut usize, size: usize) -> u32 {
    let mut value = 0u32;
    for index in 0..size {
        if let Some(byte) = bytes.get(*position + index) {
            value |= u32::from(*byte) << (index * 8);
        }
    }
    *position += size;
    value
}

fn usage_from_raw(raw: u32, page: u16, size: usize) -> HidUsage {
    if size == 4 {
        HidUsage {
            page: (raw >> 16) as u16,
            usage: (raw & 0xffff) as u16,
        }
    } else {
        HidUsage {
            page,
            usage: raw as u16,
        }
    }
}

/// Parses the button and consumer collections of a HID report descriptor.
fn parse_report_descriptor(bytes: &[u8]) -> DescriptorSummary {
    let mut summary = DescriptorSummary::default();
    let mut global = GlobalState::default();
    let mut global_stack: Vec<GlobalState> = Vec::new();
    let mut local = LocalState::default();
    let mut input_offsets: BTreeMap<u8, u32> = BTreeMap::new();
    let mut collection_depth = 0usize;
    let mut position = 0usize;

    while position < bytes.len() {
        let prefix = bytes[position];
        position += 1;
        let size_code = prefix & 0x03;
        let size = if size_code == 3 {
            4
        } else {
            size_code as usize
        };
        let tag = prefix >> 4;
        let kind = (prefix >> 2) & 0x03;
        let raw = read_uint(bytes, &mut position, size);

        match kind {
            0 => {
                match tag {
                    0x8 => {
                        // Input
                        let count = (global.report_count as usize).min(1024);
                        let field_bits = (count as u32).saturating_mul(global.report_size);
                        let field_offset = *input_offsets.get(&global.report_id).unwrap_or(&0);
                        let page = local
                            .usages
                            .first()
                            .copied()
                            .or(local.usage_min)
                            .map(|usage| usage.page)
                            .unwrap_or(global.usage_page);
                        let usages: Vec<u16> = if !local.usages.is_empty() {
                            local.usages.iter().map(|usage| usage.usage).collect()
                        } else if let Some(min) = local.usage_min {
                            (0..count)
                                .map(|offset| min.usage.saturating_add(offset as u16))
                                .collect()
                        } else {
                            (1..=count as u16).collect()
                        };

                        if raw & 0x01 == 0 {
                            match page {
                                0x09 => {
                                    summary.buttons = summary.buttons.saturating_add(count);
                                    for usage in &usages {
                                        if !summary.button_usages.contains(usage) {
                                            summary.button_usages.push(*usage);
                                        }
                                    }
                                    summary.button_fields.push(HidButtonField {
                                        report_id: (global.report_id != 0)
                                            .then_some(global.report_id),
                                        bit_offset: field_offset,
                                        bit_count: field_bits,
                                        report_count: count as u32,
                                        report_size: global.report_size,
                                        usages,
                                    });
                                }
                                0x0c => {
                                    summary.consumers = summary.consumers.saturating_add(count);
                                }
                                page if page >= 0xff00 => {
                                    summary.vendor_pages.insert(page);
                                }
                                _ => {}
                            }
                        }
                        input_offsets
                            .insert(global.report_id, field_offset.saturating_add(field_bits));
                        local = LocalState::default();
                    }
                    0xa => {
                        // Collection
                        if collection_depth == 0 {
                            let usage =
                                local.usages.first().copied().or(local.usage_min).unwrap_or(
                                    HidUsage {
                                        page: global.usage_page,
                                        usage: 0,
                                    },
                                );
                            if !summary.top_level_usages.contains(&usage) {
                                summary.top_level_usages.push(usage);
                            }
                        }
                        collection_depth = collection_depth.saturating_add(1);
                        local = LocalState::default();
                    }
                    0xb => {
                        // End Collection
                        collection_depth = collection_depth.saturating_sub(1);
                        local = LocalState::default();
                    }
                    _ => {
                        // Output / Feature are irrelevant to button inventory.
                        local = LocalState::default();
                    }
                }
            }
            1 => match tag {
                0x0 => global.usage_page = raw as u16,
                0x7 => global.report_size = raw,
                0x8 => global.report_id = raw as u8,
                0x9 => global.report_count = raw,
                0xa => global_stack.push(global),
                0xb => {
                    if let Some(previous) = global_stack.pop() {
                        global = previous;
                    }
                }
                _ => {}
            },
            2 => match tag {
                0x0 => local
                    .usages
                    .push(usage_from_raw(raw, global.usage_page, size)),
                0x1 => local.usage_min = Some(usage_from_raw(raw, global.usage_page, size)),
                0x2 => local.usage_max = Some(usage_from_raw(raw, global.usage_page, size)),
                _ => {}
            },
            _ => {}
        }
    }

    summary.button_usages.sort_unstable();
    summary.button_usages.dedup();
    summary
}

fn group_key(info: &hidapi::DeviceInfo) -> String {
    let identity = info.serial_number().unwrap_or("");
    let product = info.product_string().unwrap_or("");
    let manufacturer = info.manufacturer_string().unwrap_or("");
    format!(
        "{:04x}:{:04x}:{manufacturer}:{product}:{identity}",
        info.vendor_id(),
        info.product_id()
    )
}

/// Enumerates HID mice and their sibling interfaces. Read-only: no remapping,
/// no raw input registration, and no vendor protocol claims.
pub fn inventory() -> Result<Vec<HidDeviceInfo>> {
    let api = HidApi::new().context("initializing HID API")?;
    let mut groups: BTreeMap<String, HidDeviceInfo> = BTreeMap::new();
    let mut mouse_groups: BTreeSet<String> = BTreeSet::new();

    for info in api.device_list() {
        let key = group_key(info);
        let is_mouse_collection = info.usage_page() == 0x01 && info.usage() == 0x02;
        if is_mouse_collection {
            mouse_groups.insert(key.clone());
        }
        groups.entry(key).or_insert_with(|| HidDeviceInfo {
            vendor_id: info.vendor_id(),
            product_id: info.product_id(),
            manufacturer: info.manufacturer_string().map(str::to_owned),
            product: info.product_string().map(str::to_owned),
            serial: info.serial_number().map(str::to_owned),
            is_mouse: false,
            interfaces: Vec::new(),
        });
    }

    for info in api.device_list() {
        let key = group_key(info);
        if !mouse_groups.contains(&key) {
            continue;
        }
        let is_mouse_collection = info.usage_page() == 0x01 && info.usage() == 0x02;
        let mut descriptor_bytes = 0usize;
        let mut descriptor_error = None;
        let mut summary = DescriptorSummary::default();

        match info.open_device(&api) {
            Ok(device) => {
                let mut buffer = [0u8; 8192];
                match device.get_report_descriptor(&mut buffer) {
                    Ok(length) => {
                        descriptor_bytes = length;
                        summary = parse_report_descriptor(&buffer[..length]);
                    }
                    Err(error) => descriptor_error = Some(format!("descriptor: {error}")),
                }
            }
            Err(error) => descriptor_error = Some(format!("open: {error}")),
        }

        if let Some(group) = groups.get_mut(&key) {
            group.is_mouse |= is_mouse_collection;
            group.interfaces.push(HidInterfaceInfo {
                path: info.path().to_string_lossy().into_owned(),
                interface_number: info.interface_number(),
                usage_page: info.usage_page(),
                usage: info.usage(),
                is_mouse_collection,
                standard_buttons: summary.buttons,
                button_usages: summary.button_usages,
                consumer_controls: summary.consumers,
                vendor_pages: summary.vendor_pages.into_iter().collect(),
                top_level_usages: summary.top_level_usages,
                descriptor_bytes,
                descriptor_error,
            });
        }
    }

    let mut devices: Vec<HidDeviceInfo> = groups
        .into_values()
        .filter(|device| device.is_mouse)
        .collect();
    for device in &mut devices {
        device.interfaces.sort_by_key(|interface| {
            (
                interface.interface_number,
                interface.usage_page,
                interface.usage,
            )
        });
    }
    devices.sort_by(|left, right| {
        left.product
            .cmp(&right.product)
            .then(left.vendor_id.cmp(&right.vendor_id))
            .then(left.product_id.cmp(&right.product_id))
    });
    Ok(devices)
}

#[cfg(test)]
fn extract_field_bits(payload: &[u8], field: &HidButtonField) -> Option<u32> {
    let bit_count = field.bit_count.min(32);
    let mut value = 0u32;
    for bit in 0..bit_count {
        let absolute = field.bit_offset.saturating_add(bit);
        let byte = payload.get((absolute / 8) as usize)?;
        if byte & (1u8 << (absolute % 8)) != 0 {
            value |= 1u32 << bit;
        }
    }
    Some(value)
}

#[cfg(test)]
fn pressed_fields<'a>(
    fields: &'a [HidButtonField],
    report: &[u8],
) -> Vec<(&'a HidButtonField, u32)> {
    let mut pressed = Vec::new();
    for field in fields {
        let payload = match field.report_id {
            Some(id) if report.first() == Some(&id) => &report[1..],
            Some(_) => continue,
            None => report,
        };
        if let Some(bits) = extract_field_bits(payload, field) {
            if bits != 0 {
                pressed.push((field, bits));
            }
        }
    }
    if pressed.is_empty() && fields.iter().any(|field| field.report_id.is_some()) {
        for field in fields {
            if let Some(bits) = extract_field_bits(report, field) {
                if bits != 0 {
                    pressed.push((field, bits));
                }
            }
        }
    }
    pressed
}

#[cfg(test)]
mod tests {
    use super::*;

    const THREE_BUTTON_MOUSE: &[u8] = &[
        0x05, 0x01, 0x09, 0x02, 0xa1, 0x01, 0x09, 0x01, 0xa1, 0x00, 0x05, 0x09, 0x19, 0x01, 0x29,
        0x03, 0x15, 0x00, 0x25, 0x01, 0x95, 0x03, 0x75, 0x01, 0x81, 0x02, 0x95, 0x01, 0x75, 0x05,
        0x81, 0x03, 0xc0, 0xc0,
    ];

    #[test]
    fn counts_buttons_and_top_level_usage() {
        let summary = parse_report_descriptor(THREE_BUTTON_MOUSE);
        assert_eq!(summary.buttons, 3);
        assert_eq!(summary.button_usages, vec![1, 2, 3]);
        assert_eq!(
            summary.top_level_usages,
            vec![HidUsage { page: 1, usage: 2 }]
        );
    }

    #[test]
    fn counts_consumer_and_vendor_collections() {
        let mut descriptor = THREE_BUTTON_MOUSE.to_vec();
        descriptor.extend_from_slice(&[
            0x05, 0x0c, 0x09, 0xe9, 0x95, 0x01, 0x75, 0x01, 0x81, 0x02, 0x06, 0x00, 0xff, 0x09,
            0x01, 0x95, 0x04, 0x75, 0x08, 0x81, 0x02,
        ]);
        let summary = parse_report_descriptor(&descriptor);
        assert_eq!(summary.buttons, 3);
        assert_eq!(summary.consumers, 1);
        assert!(summary.vendor_pages.contains(&0xff00));
    }

    #[test]
    fn constant_padding_does_not_add_buttons() {
        let summary = parse_report_descriptor(THREE_BUTTON_MOUSE);
        // The trailing 0x81 0x03 padding item is constant.
        assert_eq!(summary.buttons, 3);
    }

    #[test]
    fn tracks_button_field_geometry() {
        let summary = parse_report_descriptor(THREE_BUTTON_MOUSE);
        assert_eq!(summary.button_fields.len(), 1);
        let field = &summary.button_fields[0];
        assert_eq!(field.report_id, None);
        assert_eq!(field.bit_offset, 0);
        assert_eq!(field.bit_count, 3);
        assert_eq!(field.usages, vec![1, 2, 3]);
    }

    #[test]
    fn tracks_report_id_and_button_offset() {
        let descriptor = [
            0x05, 0x01, 0x09, 0x02, 0xa1, 0x01, 0x85, 0x02, 0x05, 0x01, 0x09, 0x30, 0x15, 0x00,
            0x26, 0xff, 0x00, 0x95, 0x01, 0x75, 0x08, 0x81, 0x03, 0x05, 0x09, 0x19, 0x01, 0x29,
            0x02, 0x95, 0x02, 0x75, 0x01, 0x81, 0x02, 0xc0,
        ];
        let summary = parse_report_descriptor(&descriptor);
        let field = &summary.button_fields[0];
        assert_eq!(field.report_id, Some(2));
        assert_eq!(field.bit_offset, 8);
        assert_eq!(field.bit_count, 2);
        assert_eq!(field.usages, vec![1, 2]);
    }

    #[test]
    fn extracts_button_bits_without_report_id() {
        let field = HidButtonField {
            report_id: None,
            bit_offset: 0,
            bit_count: 16,
            report_count: 16,
            report_size: 1,
            usages: (1..=16).collect(),
        };
        let bits = extract_field_bits(&[0x05, 0x80], &field).unwrap();
        assert_eq!(bits, 0x8005);
        assert_eq!(pressed_fields(&[field], &[0x05, 0x80]).len(), 1);
    }

    #[test]
    fn extracts_button_bits_with_report_id() {
        let field = HidButtonField {
            report_id: Some(2),
            bit_offset: 8,
            bit_count: 2,
            report_count: 2,
            report_size: 1,
            usages: vec![7, 8],
        };
        let bits = extract_field_bits(&[0x00, 0x02], &field).unwrap();
        assert_eq!(bits, 2);
        assert_eq!(pressed_fields(&[field], &[0x02, 0x00, 0x02]).len(), 1);
    }

    #[test]
    fn extended_usage_page_is_recorded() {
        let descriptor = [
            0x05, 0x01, 0x09, 0x02, 0xa1, 0x01, 0x06, 0x00, 0xff, 0x09, 0x01, 0x95, 0x01, 0x75,
            0x08, 0x81, 0x02, 0xc0,
        ];
        let summary = parse_report_descriptor(&descriptor);
        assert!(summary.vendor_pages.contains(&0xff00));
        assert_eq!(summary.buttons, 0);
    }
}
