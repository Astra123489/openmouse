use std::time::{Duration, Instant};

use anyhow::{Result, bail};
use unihub_core::LightingEffect;
use unihub_hidpp::{
    Mouse, OnboardButton, OnboardInfo, OnboardProfile, OnboardSector, parse_onboard_profile,
};

fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("spy") => spy(args.get(2).and_then(|s| s.parse().ok()).unwrap_or(20)),
        Some("native-probe") => {
            let seconds = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(30);
            native_probe(seconds)
        }
        Some("dpi") => {
            let value = args
                .get(2)
                .and_then(|s| s.parse::<u16>().ok())
                .ok_or_else(|| anyhow::anyhow!("usage: hidpp-test dpi <value>"))?;
            set_dpi(value)
        }
        Some("rate") => {
            let value = args
                .get(2)
                .and_then(|s| s.parse::<u16>().ok())
                .ok_or_else(|| anyhow::anyhow!("usage: hidpp-test rate <hz>"))?;
            set_rate(value)
        }
        Some("light") => set_light(&args),
        Some("light-read") => read_light_state(),
        Some("onboard") => {
            let limit = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(1);
            read_onboard(limit)
        }
        Some("onboard-encode") => {
            let sector = args
                .get(2)
                .and_then(|s| s.parse().ok())
                .ok_or_else(|| anyhow::anyhow!("usage: hidpp-test onboard-encode <sector>"))?;
            encode_onboard(sector)
        }
        Some("onboard-write") => {
            let sector = args.get(2).and_then(|s| s.parse().ok()).ok_or_else(|| {
                anyhow::anyhow!("usage: hidpp-test onboard-write <sector> WRITE-<sector>")
            })?;
            let confirm = args.get(3).map(String::as_str).unwrap_or("");
            write_onboard(sector, confirm)
        }
        Some("onboard-modify-test") => {
            let sector = args.get(2).and_then(|s| s.parse().ok()).ok_or_else(|| {
                anyhow::anyhow!("usage: hidpp-test onboard-modify-test <sector> MODIFY-<sector>")
            })?;
            let confirm = args.get(3).map(String::as_str).unwrap_or("");
            modify_onboard_test(sector, confirm)
        }
        Some("onboard-restore") => {
            let sector = args.get(2).and_then(|s| s.parse().ok()).ok_or_else(|| {
                anyhow::anyhow!(
                    "usage: hidpp-test onboard-restore <sector> <backup-file> RESTORE-<sector>"
                )
            })?;
            let path = args
                .get(3)
                .ok_or_else(|| anyhow::anyhow!("missing backup file path"))?;
            let confirm = args.get(4).map(String::as_str).unwrap_or("");
            restore_onboard(sector, path, confirm)
        }
        Some("buttons") => {
            let mut mouse = Mouse::open()?;
            let before = mouse.read_button_remapping()?;
            println!("before: {}", hex(&before));
            println!("changed: {}", mouse.ensure_native_buttons()?);
            println!("after: {}", hex(&mouse.read_button_remapping()?));
            Ok(())
        }
        Some("host-mode") => {
            let mut mouse = Mouse::open()?;
            let before = mouse.read_onboard_mode();
            let after = mouse.ensure_host_mode()?;
            println!("onboard mode before: {before:?}");
            println!("onboard mode after: {after:?}");
            Ok(())
        }
        Some("onboard-mode") => {
            let mode = args
                .get(2)
                .and_then(|s| s.parse::<u8>().ok())
                .ok_or_else(|| anyhow::anyhow!("usage: hidpp-test onboard-mode <1|2>"))?;
            let mut mouse = Mouse::open()?;
            let before = mouse.read_onboard_mode();
            mouse.set_onboard_mode(mode)?;
            println!(
                "onboard mode before: {before:?} after: {:?}",
                mouse.read_onboard_mode()
            );
            Ok(())
        }
        _ => read(),
    }
}

fn read() -> Result<()> {
    let mut mouse = Mouse::open()?;
    println!("product: {:?}", mouse.product());
    println!("serial: {:?}", mouse.serial());
    println!(
        "vid:pid: {:04x}:{:04x}",
        mouse.vendor_id(),
        mouse.product_id()
    );
    let descriptor = mouse.descriptor()?;
    println!("descriptor: {descriptor:#?}");
    println!("dpi: {:#?}", mouse.read_dpi());
    println!("report rate: {:#?}", mouse.read_report_rate());
    println!("onboard mode: {:?}", mouse.read_onboard_mode());
    println!("lighting: {:#?}", mouse.list_lighting());
    println!("spy: {:#?}", mouse.start_spy());
    Ok(())
}

fn native_probe(seconds: u64) -> Result<()> {
    let mut mouse = Mouse::open()?;
    let start = Instant::now();
    let mode = mouse.ensure_host_mode()?;
    let mut last_dpi = mouse.read_dpi()?.current;
    println!("mode={mode:?} start_dpi={last_dpi}");
    println!("spy info: {:?}", mouse.start_spy());
    println!(
        "Listening for {seconds}s. Press sniper (hold), DPI up, DPI down, and profile cycle now."
    );
    let deadline = start + Duration::from_secs(seconds);
    let mut bitmap = 0u16;
    while Instant::now() < deadline {
        if let Ok(dpi) = mouse.read_dpi() {
            if dpi.current != last_dpi {
                println!(
                    "t={:.1}s DPI {} -> {}",
                    start.elapsed().as_secs_f32(),
                    last_dpi,
                    dpi.current
                );
                last_dpi = dpi.current;
            }
        }
        if let Ok(Some(state)) = mouse.poll_spy(bitmap, Duration::from_millis(20)) {
            if state.bitmap != bitmap {
                println!(
                    "t={:.1}s spy bitmap={:#06x} pressed={:?} released={:?}",
                    start.elapsed().as_secs_f32(),
                    state.bitmap,
                    state.pressed_bits,
                    state.released_bits
                );
                bitmap = state.bitmap;
            }
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    println!("end_dpi={}", mouse.read_dpi()?.current);
    Ok(())
}

fn spy(seconds: u64) -> Result<()> {
    let mut mouse = Mouse::open()?;
    println!("spy mode: {:#?}", mouse.start_spy());
    println!("Listening for button events for {seconds}s. Press mouse buttons now.");
    let deadline = Instant::now() + Duration::from_secs(seconds);
    let mut bitmap = 0u16;
    while Instant::now() < deadline {
        match mouse.poll_spy(bitmap, Duration::from_millis(250)) {
            Ok(Some(state)) => {
                if state.bitmap != bitmap {
                    println!(
                        "bitmap={:#06x} pressed={:?} released={:?}",
                        state.bitmap, state.pressed_bits, state.released_bits
                    );
                    bitmap = state.bitmap;
                }
            }
            Ok(None) => {}
            Err(error) => {
                eprintln!("spy poll error: {error}");
                break;
            }
        }
    }
    Ok(())
}

fn set_dpi(value: u16) -> Result<()> {
    let mut mouse = Mouse::open()?;
    let before = mouse.read_dpi()?;
    println!("before: {before:#?}");
    let after = mouse.set_dpi(value)?;
    println!("after: {after:#?}");
    let restored = mouse.set_dpi(before.current)?;
    println!("restored: {restored:#?}");
    Ok(())
}

fn set_rate(hz: u16) -> Result<()> {
    let mut mouse = Mouse::open()?;
    let before = mouse.read_report_rate()?;
    println!("before: {before:#?}");
    let after = mouse.set_report_rate(hz)?;
    println!("after: {after:#?}");
    let restored = mouse.set_report_rate(before.current_hz)?;
    println!("restored: {restored:#?}");
    Ok(())
}

fn read_light_state() -> Result<()> {
    let mut mouse = Mouse::open()?;
    let lighting = mouse.list_lighting()?;
    for zone in &lighting.zones {
        println!(
            "zone {} ({}) current: {:02x?}",
            zone.index,
            zone.key,
            mouse.read_zone_state(zone.index)?
        );
    }
    Ok(())
}

fn read_onboard(limit: usize) -> Result<()> {
    let mut mouse = Mouse::open()?;
    let snapshot = mouse.read_onboard_snapshot(limit)?;
    println!("onboard mode: {:?}", snapshot.mode);
    println!(
        "info: memory_model={} profile_format={} macro_format={} profile_count={} oob={} buttons={} sectors={} sector_size={} flags={:#04x}",
        snapshot.info.memory_model,
        snapshot.info.profile_format,
        snapshot.info.macro_format,
        snapshot.info.profile_count,
        snapshot.info.profile_count_oob,
        snapshot.info.button_count,
        snapshot.info.sector_count,
        snapshot.info.sector_size,
        snapshot.info.flags,
    );
    println!("info raw: {}", hex(&snapshot.info.raw));
    println!("header storage: {:?}", snapshot.header_storage);
    if let Some(error) = &snapshot.header_error {
        println!("header error: {error}");
    }
    println!("headers (sector, enabled): {:?}", snapshot.headers);
    for profile in &snapshot.profiles {
        println!(
            "profile sector {} enabled={} bytes={}",
            profile.sector,
            profile.enabled,
            profile.data.len()
        );
        match parse_onboard_profile(&snapshot.info, profile) {
            Ok(parsed) => {
                println!(
                    "  rate={}ms default_idx={} shift_idx={} dpi={:?} color={:?} power={} angle={} writes={} ps={} po={} crc_valid={} name={:?}",
                    parsed.report_rate_ms,
                    parsed.default_dpi_index,
                    parsed.shift_dpi_index,
                    parsed.dpi_levels,
                    parsed.color,
                    parsed.power_mode,
                    parsed.angle_snap,
                    parsed.write_count,
                    parsed.ps_timeout,
                    parsed.po_timeout,
                    parsed.crc_valid,
                    parsed.name,
                );
                for (index, button) in parsed.buttons.iter().enumerate() {
                    if button.raw != [0xff; 4] {
                        println!("  button {}: {}", index + 1, button_label(button));
                    }
                }
                for (index, button) in parsed.gbuttons.iter().enumerate() {
                    if button.raw != [0xff; 4] {
                        println!("  gbutton {}: {}", index + 1, button_label(button));
                    }
                }
            }
            Err(error) => println!("  parse error: {error}"),
        }
        for (index, chunk) in profile.data.chunks(16).take(4).enumerate() {
            println!("  {:04x}: {}", index * 16, hex(chunk));
        }
    }
    Ok(())
}

fn read_profile_sector(
    mouse: &mut Mouse,
    sector: u16,
) -> Result<(OnboardInfo, OnboardSector, OnboardProfile)> {
    let info = mouse.read_onboard_info()?;
    let size = usize::from(info.sector_size);
    let data = mouse.read_onboard_sector(sector, size)?;
    let sector_data = OnboardSector {
        sector,
        enabled: true,
        data,
    };
    let profile = parse_onboard_profile(&info, &sector_data)?;
    Ok((info, sector_data, profile))
}

fn encode_onboard(sector: u16) -> Result<()> {
    let mut mouse = Mouse::open()?;
    let (_, sector_data, profile) = read_profile_sector(&mut mouse, sector)?;
    let encoded = profile.encode()?;
    let identical = encoded == sector_data.data;
    let crc_offset = encoded.len() - 2;
    let crc = u16::from_be_bytes([encoded[crc_offset], encoded[crc_offset + 1]]);
    println!(
        "sector {sector}: len={} byte_identical={identical} crc={crc:04x}",
        encoded.len()
    );
    if !identical {
        if let Some((index, (original_byte, encoded_byte))) = sector_data
            .data
            .iter()
            .zip(encoded.iter())
            .enumerate()
            .find(|(_, (left, right))| left != right)
        {
            println!(
                "first diff at {index}: original={original_byte:02x} encoded={encoded_byte:02x}"
            );
        }
    }
    Ok(())
}

fn write_onboard(sector: u16, confirm: &str) -> Result<()> {
    let token = format!("WRITE-{sector}");
    if confirm != token {
        bail!("refusing to write sector {sector}: pass {token} as the confirmation argument");
    }

    let mut mouse = Mouse::open()?;
    let (_, sector_data, profile) = read_profile_sector(&mut mouse, sector)?;
    let encoded = profile.encode()?;
    if encoded != sector_data.data {
        bail!("refusing to write: encoding is not byte-identical; run onboard-encode first");
    }

    let backup = std::env::temp_dir().join(format!("unihub-onboard-sector-{sector}.bin"));
    std::fs::write(&backup, &sector_data.data)?;
    println!("backup: {}", backup.display());

    let result = mouse.write_onboard_profile(&profile)?;
    println!(
        "sector {} written verified={} before={} after={}",
        result.sector,
        result.verified,
        result.before.len(),
        result.after.len()
    );
    Ok(())
}

fn same_profile_content(left: &[u8], right: &[u8]) -> bool {
    left.len() == right.len()
        && left.len() >= 2
        && left
            .iter()
            .zip(right.iter())
            .enumerate()
            .all(|(index, (a, b))| index == 18 || index == 19 || index >= left.len() - 2 || a == b)
}

fn modify_onboard_test(sector: u16, confirm: &str) -> Result<()> {
    let token = format!("MODIFY-{sector}");
    if confirm != token {
        bail!("refusing to modify sector {sector}: pass {token} as the confirmation argument");
    }

    let mut mouse = Mouse::open()?;
    let (_, sector_data, profile) = read_profile_sector(&mut mouse, sector)?;
    if profile.dpi_levels[0] == 0 {
        bail!("sector {sector} has no DPI level 0 to modify");
    }

    let backup =
        std::env::temp_dir().join(format!("unihub-onboard-sector-{sector}-before-modify.bin"));
    std::fs::write(&backup, &sector_data.data)?;
    let live_dpi_before = mouse.read_dpi()?;
    println!("backup: {}", backup.display());
    println!(
        "before: dpi[0]={} crc_valid={} live_dpi={}",
        profile.dpi_levels[0], profile.crc_valid, live_dpi_before.current
    );

    let target = if profile.dpi_levels[0] == 6300 {
        6350
    } else {
        6300
    };
    let mut changed = profile.clone();
    changed.dpi_levels[0] = target;
    let write = mouse.write_onboard_profile(&changed)?;
    println!(
        "modified write: target={target} verified={} before={} after={}",
        write.verified,
        write.before.len(),
        write.after.len()
    );

    let (_, changed_sector, changed_parsed) = read_profile_sector(&mut mouse, sector)?;
    println!(
        "read-back: dpi[0]={} crc_valid={} byte_len={}",
        changed_parsed.dpi_levels[0],
        changed_parsed.crc_valid,
        changed_sector.data.len()
    );
    if changed_parsed.dpi_levels[0] != target || !changed_parsed.crc_valid {
        let _ = mouse.write_onboard_profile(&profile);
        bail!("modified write read-back mismatch; restore attempted");
    }

    let restore = mouse.write_onboard_profile(&profile)?;
    let (_, restored_sector, restored_parsed) = read_profile_sector(&mut mouse, sector)?;
    let byte_identical = restored_sector.data == sector_data.data;
    let content_identical = same_profile_content(&restored_sector.data, &sector_data.data);
    println!(
        "restore: verified={} byte_identical={} content_identical={} dpi[0]={} crc_valid={}",
        restore.verified,
        byte_identical,
        content_identical,
        restored_parsed.dpi_levels[0],
        restored_parsed.crc_valid
    );
    if !content_identical || restored_parsed.dpi_levels[0] != profile.dpi_levels[0] {
        bail!(
            "restore verification failed; backup remains at {}",
            backup.display()
        );
    }

    let live_dpi_after = mouse.read_dpi()?;
    println!(
        "live_dpi: before={} after={}",
        live_dpi_before.current, live_dpi_after.current
    );
    Ok(())
}

fn restore_onboard(sector: u16, path: &str, confirm: &str) -> Result<()> {
    let token = format!("RESTORE-{sector}");
    if confirm != token {
        bail!("refusing to restore sector {sector}: pass {token} as the confirmation argument");
    }

    let bytes = std::fs::read(path)?;
    let mut mouse = Mouse::open()?;
    let info = mouse.read_onboard_info()?;
    if info.profile_format != 2 {
        bail!(
            "onboard profile format {} is not supported",
            info.profile_format
        );
    }
    if bytes.len() != usize::from(info.sector_size) {
        bail!(
            "backup is {} bytes, expected {}",
            bytes.len(),
            info.sector_size
        );
    }

    let sector_data = OnboardSector {
        sector,
        enabled: true,
        data: bytes,
    };
    let profile = parse_onboard_profile(&info, &sector_data)?;
    let result = mouse.write_onboard_profile(&profile)?;
    println!(
        "restored sector {} verified={} before={} after={}",
        result.sector,
        result.verified,
        result.before.len(),
        result.after.len()
    );
    Ok(())
}

fn button_label(button: &OnboardButton) -> String {
    match button.behavior {
        0x08 => match button.mapping_type {
            Some(0x00) => "no action".into(),
            Some(0x01) => format!("mouse button {}", button.value.unwrap_or(0)),
            Some(0x02) => format!("modifier+key {:#06x}", button.value.unwrap_or(0)),
            Some(0x03) => format!("consumer key {:#06x}", button.value.unwrap_or(0)),
            other => format!("send type {other:?} value {:?}", button.value),
        },
        0x09 => {
            let function = match button.function {
                Some(0x00) => "no action",
                Some(0x01) => "tilt left",
                Some(0x02) => "tilt right",
                Some(0x03) => "next dpi",
                Some(0x04) => "previous dpi",
                Some(0x05) => "cycle dpi",
                Some(0x06) => "default dpi",
                Some(0x07) => "shift dpi",
                Some(0x08) => "next profile",
                Some(0x09) => "previous profile",
                Some(0x0a) => "cycle profile",
                Some(0x0b) => "g-shift",
                Some(0x0c) => "battery status",
                Some(0x0d) => "profile select",
                Some(0x0e) => "mode switch",
                Some(0x0f) => "host button",
                Some(0x10) => "scroll down",
                Some(0x11) => "scroll up",
                Some(other) => return format!("function {other:#04x} data {:?}", button.value),
                None => "function",
            };
            format!("{function} data {:?}", button.value)
        }
        other => format!("behavior {other:#x} raw {:02x?}", button.raw),
    }
}

fn hex(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<Vec<_>>()
        .join(" ")
}

fn set_light(args: &[String]) -> Result<()> {
    let zone = args.get(2).map(String::as_str).unwrap_or("primary");
    let effect = match args.get(3).map(String::as_str).unwrap_or("fixed") {
        "off" => LightingEffect::Off,
        "fixed" => LightingEffect::Fixed,
        "breathing" => LightingEffect::Breathing,
        "cycle" => LightingEffect::ColorCycle,
        other => anyhow::bail!("unknown effect {other}"),
    };
    let color = args
        .get(4)
        .map(|hex| {
            let hex = hex.trim_start_matches('#');
            let value = u32::from_str_radix(hex, 16).unwrap_or(0x00b8fc);
            [
                ((value >> 16) & 0xff) as u8,
                ((value >> 8) & 0xff) as u8,
                (value & 0xff) as u8,
            ]
        })
        .unwrap_or([0x00, 0xb8, 0xfc]);
    let brightness = args
        .get(5)
        .and_then(|value| value.parse().ok())
        .unwrap_or(100);
    let rate = args
        .get(6)
        .and_then(|value| value.parse().ok())
        .unwrap_or(8000);
    let mut mouse = Mouse::open()?;
    println!("zones: {:#?}", mouse.list_lighting()?);
    mouse.set_lighting(zone, effect, color, brightness, rate)?;
    println!("applied {effect:?} to {zone}");
    Ok(())
}
