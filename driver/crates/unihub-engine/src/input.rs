use std::process::Command;

use anyhow::{Context, Result, bail};
use unihub_core::{Key, MediaCommand, Modifier, MouseButton, SystemCommand};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBD_EVENT_FLAGS, KEYBDINPUT,
    KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_SCANCODE, KEYEVENTF_UNICODE, MAPVK_VK_TO_VSC,
    MOUSE_EVENT_FLAGS, MOUSEEVENTF_HWHEEL, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP,
    MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP, MOUSEEVENTF_MOVE, MOUSEEVENTF_RIGHTDOWN,
    MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_WHEEL, MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP, MOUSEINPUT,
    MapVirtualKeyW, SendInput, VIRTUAL_KEY,
};

pub const INJECT_TAG: usize = 0x554e4948;

const VK_CONTROL: u16 = 0x11;
const VK_SHIFT: u16 = 0x10;
const VK_MENU: u16 = 0x12;
const VK_LWIN: u16 = 0x5b;

const VK_BROWSER_BACK: u16 = 0xa6;
const VK_BROWSER_FORWARD: u16 = 0xa7;
const VK_BROWSER_REFRESH: u16 = 0xa8;
const VK_BROWSER_HOME: u16 = 0xac;
const VK_MEDIA_NEXT_TRACK: u16 = 0xb0;
const VK_MEDIA_PREV_TRACK: u16 = 0xb1;
const VK_MEDIA_STOP: u16 = 0xb2;
const VK_MEDIA_PLAY_PAUSE: u16 = 0xb3;
const VK_VOLUME_MUTE: u16 = 0xad;
const VK_VOLUME_DOWN: u16 = 0xae;
const VK_VOLUME_UP: u16 = 0xaf;

const XBUTTON1: u32 = 1;
const XBUTTON2: u32 = 2;

fn send(inputs: &[INPUT]) -> Result<()> {
    if inputs.is_empty() {
        return Ok(());
    }
    let sent = unsafe { SendInput(inputs, std::mem::size_of::<INPUT>() as i32) };
    if sent as usize != inputs.len() {
        bail!("SendInput injected {sent} of {} events", inputs.len());
    }
    Ok(())
}

fn is_extended(vk: u16) -> bool {
    matches!(
        vk,
        0x21..=0x2e
            | 0x5b
            | 0x5c
            | 0x5d
            | 0x6f
            | 0x90
            | 0x91
            | 0xa3
            | 0xa5
            | 0xa6..=0xac
            | 0xb0..=0xb7
    )
}

fn key_input(vk: u16, down: bool) -> INPUT {
    let scan = unsafe { MapVirtualKeyW(u32::from(vk), MAPVK_VK_TO_VSC) } as u16;
    let mut flags = KEYBD_EVENT_FLAGS(0);
    if !down {
        flags |= KEYEVENTF_KEYUP;
    }
    if is_extended(vk) {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    let (w_vk, w_scan) = if scan == 0 {
        (VIRTUAL_KEY(vk), 0)
    } else {
        flags |= KEYEVENTF_SCANCODE;
        (VIRTUAL_KEY(0), scan)
    };
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: w_vk,
                wScan: w_scan,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: INJECT_TAG,
            },
        },
    }
}

fn modifier_vk(modifier: Modifier) -> u16 {
    match modifier {
        Modifier::Control => VK_CONTROL,
        Modifier::Shift => VK_SHIFT,
        Modifier::Alt => VK_MENU,
        Modifier::Meta => VK_LWIN,
    }
}

pub fn key_event(vk: u16, down: bool) {
    let _ = send(&[key_input(vk, down)]);
}

pub fn key_tap(key: &Key) {
    let _ = send(&[key_input(key.vk, true), key_input(key.vk, false)]);
}

pub fn chord_down(key: &Key, modifiers: &[Modifier]) {
    let mut inputs = Vec::with_capacity(modifiers.len() + 1);
    for modifier in modifiers {
        inputs.push(key_input(modifier_vk(*modifier), true));
    }
    inputs.push(key_input(key.vk, true));
    let _ = send(&inputs);
}

pub fn chord_up(key: &Key, modifiers: &[Modifier]) {
    let mut inputs = Vec::with_capacity(modifiers.len() + 1);
    inputs.push(key_input(key.vk, false));
    for modifier in modifiers.iter().rev() {
        inputs.push(key_input(modifier_vk(*modifier), false));
    }
    let _ = send(&inputs);
}

pub fn chord_tap(key: &Key, modifiers: &[Modifier]) {
    let mut inputs = Vec::with_capacity((modifiers.len() + 1) * 2);
    for modifier in modifiers {
        inputs.push(key_input(modifier_vk(*modifier), true));
    }
    inputs.push(key_input(key.vk, true));
    inputs.push(key_input(key.vk, false));
    for modifier in modifiers.iter().rev() {
        inputs.push(key_input(modifier_vk(*modifier), false));
    }
    let _ = send(&inputs);
}

fn mouse_input(flags: MOUSE_EVENT_FLAGS, mouse_data: u32) -> INPUT {
    INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx: 0,
                dy: 0,
                mouseData: mouse_data,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: INJECT_TAG,
            },
        },
    }
}

fn mouse_flags(button: MouseButton, down: bool) -> (MOUSE_EVENT_FLAGS, u32) {
    match (button, down) {
        (MouseButton::Left, true) => (MOUSEEVENTF_LEFTDOWN, 0),
        (MouseButton::Left, false) => (MOUSEEVENTF_LEFTUP, 0),
        (MouseButton::Right, true) => (MOUSEEVENTF_RIGHTDOWN, 0),
        (MouseButton::Right, false) => (MOUSEEVENTF_RIGHTUP, 0),
        (MouseButton::Middle, true) => (MOUSEEVENTF_MIDDLEDOWN, 0),
        (MouseButton::Middle, false) => (MOUSEEVENTF_MIDDLEUP, 0),
        (MouseButton::Back, true) => (MOUSEEVENTF_XDOWN, XBUTTON1),
        (MouseButton::Back, false) => (MOUSEEVENTF_XUP, XBUTTON1),
        (MouseButton::Forward, true) => (MOUSEEVENTF_XDOWN, XBUTTON2),
        (MouseButton::Forward, false) => (MOUSEEVENTF_XUP, XBUTTON2),
    }
}

pub fn mouse_button(button: MouseButton, down: bool) {
    let (flags, data) = mouse_flags(button, down);
    let _ = send(&[mouse_input(flags, data)]);
}

pub fn mouse_tap(button: MouseButton) {
    let (down, up) = match button {
        MouseButton::Left => (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP),
        MouseButton::Right => (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP),
        MouseButton::Middle => (MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP),
        MouseButton::Back => (MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP),
        MouseButton::Forward => (MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP),
    };
    let data = match button {
        MouseButton::Back => XBUTTON1,
        MouseButton::Forward => XBUTTON2,
        _ => 0,
    };
    let _ = send(&[mouse_input(down, data), mouse_input(up, data)]);
}

pub fn wheel(dy: i32) {
    if dy == 0 {
        return;
    }
    let flags = MOUSEEVENTF_WHEEL;
    let mut inputs = Vec::with_capacity(dy.unsigned_abs() as usize);
    for _ in 0..dy.unsigned_abs() {
        inputs.push(mouse_input(
            flags,
            if dy > 0 {
                120u32 << 16
            } else {
                (-120i32 as u32) << 16
            },
        ));
    }
    let _ = send(&inputs);
}

pub fn hwheel(dx: i32) {
    if dx == 0 {
        return;
    }
    let mut inputs = Vec::with_capacity(dx.unsigned_abs() as usize);
    for _ in 0..dx.unsigned_abs() {
        inputs.push(mouse_input(
            MOUSEEVENTF_HWHEEL,
            if dx > 0 {
                120u32 << 16
            } else {
                (-120i32 as u32) << 16
            },
        ));
    }
    let _ = send(&inputs);
}

pub fn mouse_move(dx: i32, dy: i32) {
    if dx == 0 && dy == 0 {
        return;
    }
    let input = INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx,
                dy,
                mouseData: 0,
                dwFlags: MOUSEEVENTF_MOVE,
                time: 0,
                dwExtraInfo: INJECT_TAG,
            },
        },
    };
    let _ = send(&[input]);
}

pub fn type_text(text: &str) {
    let mut inputs = Vec::new();
    for unit in text.encode_utf16() {
        inputs.push(INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: VIRTUAL_KEY(0),
                    wScan: unit,
                    dwFlags: KEYEVENTF_UNICODE,
                    time: 0,
                    dwExtraInfo: INJECT_TAG,
                },
            },
        });
        inputs.push(INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: VIRTUAL_KEY(0),
                    wScan: unit,
                    dwFlags: KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                    time: 0,
                    dwExtraInfo: INJECT_TAG,
                },
            },
        });
    }
    let _ = send(&inputs);
}

fn tap_vk(vk: u16) {
    let key = Key { vk, label: None };
    key_tap(&key);
}

fn tap_chord(vk: u16, modifiers: &[Modifier]) {
    let key = Key { vk, label: None };
    chord_tap(&key, modifiers);
}

pub fn media(command: MediaCommand) {
    match command {
        MediaCommand::PlayPause => tap_vk(VK_MEDIA_PLAY_PAUSE),
        MediaCommand::NextTrack => tap_vk(VK_MEDIA_NEXT_TRACK),
        MediaCommand::PreviousTrack => tap_vk(VK_MEDIA_PREV_TRACK),
        MediaCommand::Stop => tap_vk(VK_MEDIA_STOP),
        MediaCommand::Mute => tap_vk(VK_VOLUME_MUTE),
        MediaCommand::VolumeUp => tap_vk(VK_VOLUME_UP),
        MediaCommand::VolumeDown => tap_vk(VK_VOLUME_DOWN),
    }
}

pub fn system(command: SystemCommand) {
    match command {
        SystemCommand::Copy => tap_chord(0x43, &[Modifier::Control]),
        SystemCommand::Cut => tap_chord(0x58, &[Modifier::Control]),
        SystemCommand::Paste => tap_chord(0x56, &[Modifier::Control]),
        SystemCommand::Undo => tap_chord(0x5a, &[Modifier::Control]),
        SystemCommand::Redo => tap_chord(0x59, &[Modifier::Control]),
        SystemCommand::SelectAll => tap_chord(0x41, &[Modifier::Control]),
        SystemCommand::Save => tap_chord(0x53, &[Modifier::Control]),
        SystemCommand::Print => tap_chord(0x50, &[Modifier::Control]),
        SystemCommand::BrowserBack => tap_vk(VK_BROWSER_BACK),
        SystemCommand::BrowserForward => tap_vk(VK_BROWSER_FORWARD),
        SystemCommand::BrowserRefresh => tap_vk(VK_BROWSER_REFRESH),
        SystemCommand::BrowserHome => tap_vk(VK_BROWSER_HOME),
        SystemCommand::Search => tap_chord(0x53, &[Modifier::Meta]),
        SystemCommand::ShowDesktop => tap_chord(0x44, &[Modifier::Meta]),
        SystemCommand::TaskView => tap_chord(0x09, &[Modifier::Meta]),
        SystemCommand::Lock => tap_chord(0x4c, &[Modifier::Meta]),
        SystemCommand::Sleep => {}
        SystemCommand::FileExplorer => tap_chord(0x45, &[Modifier::Meta]),
    }
}

pub fn launch(path: &str, args: &[String]) -> Result<()> {
    Command::new(path)
        .args(args)
        .spawn()
        .with_context(|| format!("launching {path}"))?;
    Ok(())
}
