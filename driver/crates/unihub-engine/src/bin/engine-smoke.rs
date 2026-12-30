use std::time::Duration;

use unihub_core::{Action, Config};
use unihub_engine::Engine;

fn main() {
    let mut config = Config::default();
    let profile = &mut config.profiles[0];
    profile.assignments.default_layer.insert(
        "mouse.back".into(),
        Action::Launch {
            path: r"C:\Windows\System32\notepad.exe".into(),
            args: Vec::new(),
        },
    );
    let engine = Engine::start().expect("engine start");
    let active_profile = config
        .desktop_profile()
        .expect("desktop profile")
        .id
        .clone();
    engine.sync(&config, &active_profile);
    eprintln!("engine-smoke ready: back -> notepad for 60 seconds");

    std::thread::sleep(Duration::from_secs(2));
    simulate_back();

    std::thread::sleep(Duration::from_secs(58));
}

fn simulate_back() {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        INPUT, INPUT_0, INPUT_MOUSE, MOUSEEVENTF_MOVE, MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP,
        MOUSEINPUT, SendInput,
    };
    let make = |flags, dx, dy, data| INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx,
                dy,
                mouseData: data,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    let inputs = [
        make(MOUSEEVENTF_MOVE, 3, 3, 0),
        make(MOUSEEVENTF_XDOWN, 0, 0, 1),
        make(MOUSEEVENTF_XUP, 0, 0, 1),
    ];
    let sent = unsafe { SendInput(&inputs, std::mem::size_of::<INPUT>() as i32) };
    eprintln!("[engine-smoke] self-injected mouse events: {sent}");
}
