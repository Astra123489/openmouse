mod hidpp;

use anyhow::Result;
use hidapi::HidApi;
use hidpp::{HidppDevice, hex};

const LOGITECH_VID: u16 = 0x046d;

fn main() -> Result<()> {
    let mode = std::env::args().nth(1).unwrap_or_default();
    match mode.as_str() {
        "table" => feature_table(),
        "caps" => capabilities(),
        _ => enumerate(),
    }
}

fn try_get(dev: &HidppDevice, label: &str, feature: u8, function: u8, params: &[u8]) {
    match dev.request(feature, function, params) {
        Ok(data) => println!("{label}: {}", hex(&data)),
        Err(err) => println!("{label}: ERROR {err}"),
    }
}

fn feature_index(dev: &HidppDevice, id: u16, name: &str) -> Option<u8> {
    match dev.get_feature(id) {
        Ok(Some((index, kind, version))) => {
            println!("{name} ({id:#06x}) -> index={index} type={kind} version={version}");
            Some(index)
        }
        Ok(None) => {
            println!("{name} ({id:#06x}) -> not present");
            None
        }
        Err(err) => {
            println!("{name} ({id:#06x}) -> ERROR {err}");
            None
        }
    }
}

fn capabilities() -> Result<()> {
    let api = HidApi::new()?;
    let dev = HidppDevice::open(&api)?;
    println!("product: {:?}\n", dev.product);

    if let Some(dpi) = feature_index(&dev, 0x2201, "ADJUSTABLE_DPI") {
        try_get(&dev, "  sensor count", dpi, 0x00, &[]);
        try_get(&dev, "  dpi list page 0", dpi, 0x01, &[0, 0, 0]);
        try_get(&dev, "  current dpi sensor 0", dpi, 0x02, &[0]);
    }

    if let Some(rate) = feature_index(&dev, 0x8060, "REPORT_RATE") {
        try_get(&dev, "  supported rates flags", rate, 0x00, &[]);
        try_get(&dev, "  current rate interval", rate, 0x01, &[]);
    }

    if let Some(led) = feature_index(&dev, 0x8070, "COLOR_LED_EFFECTS") {
        match dev.request(led, 0x00, &[]) {
            Ok(info) => {
                println!("  led info: {}", hex(&info));
                let zone_count = info.first().copied().unwrap_or(0);
                let _ = dev
                    .request(led, 0x07, &[])
                    .map(|v| println!("  sw control: {}", hex(&v)));
                for zone in 0..zone_count.min(4) {
                    try_get(
                        &dev,
                        &format!("  led zone {zone}"),
                        led,
                        0x01,
                        &[zone, 0xff, 0x00],
                    );
                    for effect in 0..4u8 {
                        try_get(
                            &dev,
                            &format!("  led zone {zone} effect {effect}"),
                            led,
                            0x02,
                            &[zone, effect, 0x00],
                        );
                    }
                }
            }
            Err(err) => println!("  led info ERROR: {err}"),
        }
    }

    if let Some(spy) = feature_index(&dev, 0x8110, "MOUSE_BUTTON_SPY") {
        try_get(&dev, "  button count", spy, 0x00, &[]);
        try_get(&dev, "  spy mode", spy, 0x01, &[]);
        try_get(&dev, "  button mapping", spy, 0x03, &[]);
    }

    if let Some(fw) = feature_index(&dev, 0x0003, "DEVICE_FW_VERSION") {
        try_get(&dev, "  entity count", fw, 0x00, &[]);
        try_get(&dev, "  entity 0", fw, 0x01, &[0]);
    }

    if let Some(name) = feature_index(&dev, 0x0005, "DEVICE_NAME") {
        try_get(&dev, "  name count", name, 0x00, &[]);
        try_get(&dev, "  name length", name, 0x01, &[]);
    }

    Ok(())
}

fn enumerate() -> Result<()> {
    let api = HidApi::new()?;
    let mut shown = 0usize;

    for info in api.device_list() {
        let vendor = info.vendor_id();
        let usage_page = info.usage_page();
        if vendor != LOGITECH_VID && usage_page < 0xff00 {
            continue;
        }
        shown += 1;

        println!(
            "\n[{shown}] vid={:04x} pid={:04x} usage_page={:04x} usage={:04x} iface={} bus={:?}",
            vendor,
            info.product_id(),
            usage_page,
            info.usage(),
            info.interface_number(),
            info.bus_type(),
        );
        println!(
            "    product={:?} manufacturer={:?} serial={:?}",
            info.product_string(),
            info.manufacturer_string(),
            info.serial_number(),
        );
        println!("    path={:?}", info.path());

        let device = match info.open_device(&api) {
            Ok(device) => device,
            Err(err) => {
                println!("    open failed: {err}");
                continue;
            }
        };

        let mut descriptor = [0u8; 4096];
        match device.get_report_descriptor(&mut descriptor) {
            Ok(len) => {
                let descriptor = &descriptor[..len];
                let has_short = descriptor.windows(2).any(|w| w == [0x85, 0x10]);
                let has_long = descriptor.windows(2).any(|w| w == [0x85, 0x11]);
                println!(
                    "    report_descriptor={len} bytes hidpp_short={has_short} hidpp_long={has_long}"
                );
                println!("    descriptor={}", hex(descriptor));
            }
            Err(err) => println!("    descriptor failed: {err}"),
        }
    }

    println!("\n{shown} candidate interfaces");
    Ok(())
}

fn feature_table() -> Result<()> {
    let api = HidApi::new()?;
    let dev = HidppDevice::open(&api)?;
    println!("product: {:?}", dev.product);

    let candidates: &[(u16, &str)] = &[
        (0x0001, "FEATURE_SET"),
        (0x0002, "FEATURE_INFO"),
        (0x0003, "DEVICE_FW_VERSION"),
        (0x0005, "DEVICE_NAME"),
        (0x0020, "CONFIG_CHANGE"),
        (0x1000, "BATTERY_STATUS"),
        (0x1001, "BATTERY_VOLTAGE"),
        (0x1004, "UNIFIED_BATTERY"),
        (0x1b04, "REPROG_CONTROLS_V4"),
        (0x2201, "ADJUSTABLE_DPI"),
        (0x2202, "EXTENDED_ADJUSTABLE_DPI"),
        (0x8060, "REPORT_RATE"),
        (0x8061, "EXTENDED_ADJUSTABLE_REPORT_RATE"),
        (0x8070, "COLOR_LED_EFFECTS"),
        (0x8071, "RGB_EFFECTS"),
        (0x8100, "ONBOARD_PROFILES"),
    ];

    let mut feature_set_index = None;
    for &(id, name) in candidates {
        match dev.get_feature(id) {
            Ok(Some((index, kind, version))) => {
                println!(
                    "root getFeature({id:#06x} {name}) -> index={index} type={kind} version={version}"
                );
                if id == 0x0001 {
                    feature_set_index = Some(index);
                }
            }
            Ok(None) => {}
            Err(err) => println!("root getFeature({id:#06x} {name}) failed: {err}"),
        }
    }

    let fs_index =
        feature_set_index.unwrap_or(if let Ok(Some((i, _, _))) = dev.get_feature(0x0001) {
            i
        } else {
            0
        });
    if fs_index == 0 {
        println!("no FeatureSet; cannot enumerate table");
        return Ok(());
    }

    let count = dev.request(fs_index, 0x00, &[])?;
    println!("\nFeatureSet index {fs_index} getCount -> {}", hex(&count));
    let count = count.first().copied().unwrap_or(0);

    for index in 0..=count {
        match dev.request(fs_index, 0x01, &[index]) {
            Ok(data) => println!("  feature[{index:02}] -> {}", hex(&data)),
            Err(err) => println!("  feature[{index:02}] -> error: {err}"),
        }
    }

    Ok(())
}
