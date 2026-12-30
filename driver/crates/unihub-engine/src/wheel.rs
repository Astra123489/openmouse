//! The Macro Wheel runtime: hold a button, aim, release.
//!
//! Geometry mirrors Macro Wheel's approved composition: an inner ring from 72
//! to 200 logical pixels, an outer fan from 208 to 296, and 22.5 degrees per fan
//! wing. All values are multiplied by the monitor's DPI scale, because the
//! cursor and the overlay window are physical while the design is logical.

use std::f64::consts::PI;
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use serde::Serialize;
use unihub_core::{Action, WheelPlacement, WheelSettings, WheelSliceKind};
use windows::Win32::Foundation::POINT;
use windows::Win32::Foundation::RECT;
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromPoint,
};
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::WindowsAndMessaging::{ClipCursor, GetCursorPos};

use crate::{EngineEvent, Shared};

pub(crate) const CORE_RADIUS: f64 = 72.0;
pub(crate) const INNER_RADIUS: f64 = 200.0;
pub(crate) const FAN_INNER_RADIUS: f64 = 208.0;
pub(crate) const FAN_OUTER_RADIUS: f64 = 296.0;
const FAN_WING_DEG: f64 = 22.5;
const POLL_INTERVAL: Duration = Duration::from_millis(8);

fn debug_log(message: std::fmt::Arguments<'_>) {
    if std::env::var_os("UNIHUB_ENGINE_DEBUG").is_some() {
        eprintln!("[wheel] {message}");
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WheelPoint {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WheelRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WheelSliceView {
    pub index: usize,
    pub label: String,
    pub kind: String,
    pub start_deg: f64,
    pub end_deg: f64,
    pub center_deg: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WheelWingView {
    pub index: usize,
    pub label: String,
    pub start_deg: f64,
    pub end_deg: f64,
    pub center_deg: f64,
}

/// What the overlay should draw. All coordinates and radii are physical pixels
/// in the virtual desktop; `monitor` is the overlay window's own rectangle.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WheelView {
    pub monitor: WheelRect,
    pub center: WheelPoint,
    pub scale: f64,
    pub core_radius: f64,
    pub inner_radius: f64,
    pub fan_inner_radius: f64,
    pub fan_outer_radius: f64,
    pub slices: Vec<WheelSliceView>,
    pub fan: Vec<WheelWingView>,
    pub selected_slice: Option<usize>,
    pub selected_wing: Option<usize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
struct Selection {
    slice: Option<usize>,
    wing: Option<usize>,
}

pub(crate) struct WheelSession {
    id: u64,
    pub(crate) activation: String,
    config: WheelSettings,
    monitor: WheelRect,
    center: WheelPoint,
    scale: f64,
    selection: Selection,
}

fn normalize_deg(deg: f64) -> f64 {
    let mut value = deg % 360.0;
    if value < -180.0 {
        value += 360.0;
    }
    if value >= 180.0 {
        value -= 360.0;
    }
    value
}

fn angle_contains(start: f64, end: f64, angle: f64) -> bool {
    let width = end - start;
    if width >= 360.0 {
        return true;
    }
    if width <= 0.0 {
        return false;
    }
    let offset = normalize_deg(normalize_deg(angle) - normalize_deg(start));
    let delta = if offset < 0.0 { offset + 360.0 } else { offset };
    delta < width
}

fn inner_span(count: usize) -> f64 {
    360.0 / count.max(1) as f64
}

fn inner_start(count: usize) -> f64 {
    -90.0 - inner_span(count) / 2.0
}

fn inner_slice_at(count: usize, angle: f64) -> Option<usize> {
    let span = inner_span(count);
    let start = inner_start(count);
    (0..count).find(|index| {
        let slice_start = start + span * *index as f64;
        angle_contains(slice_start, slice_start + span, angle)
    })
}

fn inner_slice_center(count: usize, index: usize) -> f64 {
    inner_start(count) + inner_span(count) * (index as f64 + 0.5)
}

fn fan_span(commands: usize) -> f64 {
    commands as f64 * FAN_WING_DEG
}

fn fan_start(anchor: f64, commands: usize) -> f64 {
    anchor - fan_span(commands) / 2.0
}

fn fan_wing_at(anchor: f64, commands: usize, angle: f64) -> Option<usize> {
    if commands < 2 || commands > 16 {
        return None;
    }
    let start = fan_start(anchor, commands);
    if !angle_contains(start, start + fan_span(commands), angle) {
        return None;
    }
    let offset = normalize_deg(normalize_deg(angle) - normalize_deg(start));
    let offset = if offset < 0.0 { offset + 360.0 } else { offset };
    Some(((offset / FAN_WING_DEG).floor() as usize).min(commands - 1))
}

/// Keep the pointer on the wheel's monitor while the gesture runs. The overlay
/// is non-click-through, so together these stop hover and clicks reaching
/// whatever is underneath.
fn clip_to(rect: WheelRect) {
    let native = RECT {
        left: rect.x.round() as i32,
        top: rect.y.round() as i32,
        right: (rect.x + rect.width).round() as i32,
        bottom: (rect.y + rect.height).round() as i32,
    };
    unsafe {
        let _ = ClipCursor(Some(&native));
    }
}

fn release_clip() {
    unsafe {
        let _ = ClipCursor(None);
    }
}

fn cursor_position() -> Option<WheelPoint> {
    let mut point = POINT::default();
    unsafe { GetCursorPos(&mut point) }.ok()?;
    Some(WheelPoint {
        x: f64::from(point.x),
        y: f64::from(point.y),
    })
}

struct MonitorInfo {
    monitor: WheelRect,
    work: WheelRect,
    scale: f64,
}

fn monitor_for(point: WheelPoint) -> Option<MonitorInfo> {
    let native = POINT {
        x: point.x.round() as i32,
        y: point.y.round() as i32,
    };
    let handle = unsafe { MonitorFromPoint(native, MONITOR_DEFAULTTONEAREST) };
    if handle.is_invalid() {
        return None;
    }
    let mut info = MONITORINFO {
        cbSize: std::mem::size_of::<MONITORINFO>() as u32,
        ..MONITORINFO {
            cbSize: 0,
            rcMonitor: Default::default(),
            rcWork: Default::default(),
            dwFlags: 0,
        }
    };
    if unsafe { GetMonitorInfoW(handle, &mut info) } == false {
        return None;
    }
    let mut dpi_x = 96u32;
    let mut dpi_y = 96u32;
    let _ = unsafe { GetDpiForMonitor(handle, MDT_EFFECTIVE_DPI, &mut dpi_x, &mut dpi_y) };
    let scale = if dpi_x > 0 {
        f64::from(dpi_x) / 96.0
    } else {
        1.0
    };

    Some(MonitorInfo {
        monitor: WheelRect {
            x: f64::from(info.rcMonitor.left),
            y: f64::from(info.rcMonitor.top),
            width: f64::from(info.rcMonitor.right - info.rcMonitor.left),
            height: f64::from(info.rcMonitor.bottom - info.rcMonitor.top),
        },
        work: WheelRect {
            x: f64::from(info.rcWork.left),
            y: f64::from(info.rcWork.top),
            width: f64::from(info.rcWork.right - info.rcWork.left),
            height: f64::from(info.rcWork.bottom - info.rcWork.top),
        },
        scale,
    })
}

/// Keep the wheel whole on the monitor; a wheel hanging off an edge is unusable.
fn clamp_center(center: WheelPoint, work: WheelRect, radius: f64) -> WheelPoint {
    let half = radius.min(work.width / 2.0);
    let min_x = work.x + half;
    let max_x = work.x + work.width - half;
    let half_y = radius.min(work.height / 2.0);
    let min_y = work.y + half_y;
    let max_y = work.y + work.height - half_y;
    WheelPoint {
        x: center.x.clamp(min_x.min(max_x), max_x.max(min_x)),
        y: center.y.clamp(min_y.min(max_y), max_y.max(min_y)),
    }
}

fn category_index(session: &WheelSession) -> Option<usize> {
    let index = session.selection.slice?;
    let slice = session.config.slices.get(index)?;
    match slice.kind {
        WheelSliceKind::Category { ref commands } if commands.len() >= 2 => Some(index),
        _ => None,
    }
}

fn resolve(session: &mut WheelSession, point: WheelPoint) -> bool {
    let previous = session.selection;
    let dx = point.x - session.center.x;
    let dy = point.y - session.center.y;
    let distance = (dx * dx + dy * dy).sqrt();
    let scale = session.scale;
    let count = session.config.slices.len();
    let core = CORE_RADIUS * scale;
    let inner_outer = INNER_RADIUS * scale;

    if count == 0 || distance < core {
        session.selection = Selection::default();
        return session.selection != previous;
    }

    let angle = normalize_deg(dy.atan2(dx) * 180.0 / PI);

    // Past the ring's edge the open fan's wing at this angle is what is aimed
    // at; the fan is the selected category's own sector pushed outward.
    if distance >= inner_outer {
        if let Some(category) = category_index(session) {
            if let WheelSliceKind::Category { ref commands } = session.config.slices[category].kind
            {
                let anchor = inner_slice_center(count, category);
                if let Some(wing) = fan_wing_at(anchor, commands.len(), angle) {
                    session.selection = Selection {
                        slice: Some(category),
                        wing: Some(wing),
                    };
                    return session.selection != previous;
                }
            }
        }
    }

    if let Some(index) = inner_slice_at(count, angle) {
        session.selection = Selection {
            slice: Some(index),
            wing: None,
        };
    } else {
        session.selection = Selection::default();
    }
    session.selection != previous
}

fn view_for(session: &WheelSession) -> WheelView {
    let scale = session.scale;
    let count = session.config.slices.len();
    let span = inner_span(count);
    let start = inner_start(count);
    let slices = session
        .config
        .slices
        .iter()
        .enumerate()
        .map(|(index, slice)| {
            let slice_start = start + span * index as f64;
            WheelSliceView {
                index,
                label: slice.label.clone(),
                kind: match slice.kind {
                    WheelSliceKind::Empty => "empty",
                    WheelSliceKind::Command { .. } => "command",
                    WheelSliceKind::Category { .. } => "category",
                }
                .into(),
                start_deg: slice_start,
                end_deg: slice_start + span,
                center_deg: slice_start + span / 2.0,
            }
        })
        .collect();

    let fan = match category_index(session) {
        Some(index) => match &session.config.slices[index].kind {
            WheelSliceKind::Category { commands } => {
                let anchor = inner_slice_center(count, index);
                let fan_start = fan_start(anchor, commands.len());
                commands
                    .iter()
                    .enumerate()
                    .map(|(wing_index, wing)| {
                        let wing_start = fan_start + FAN_WING_DEG * wing_index as f64;
                        WheelWingView {
                            index: wing_index,
                            label: wing.label.clone(),
                            start_deg: wing_start,
                            end_deg: wing_start + FAN_WING_DEG,
                            center_deg: wing_start + FAN_WING_DEG / 2.0,
                        }
                    })
                    .collect()
            }
            _ => Vec::new(),
        },
        None => Vec::new(),
    };

    WheelView {
        monitor: session.monitor,
        center: session.center,
        scale,
        core_radius: CORE_RADIUS * scale,
        inner_radius: INNER_RADIUS * scale,
        fan_inner_radius: FAN_INNER_RADIUS * scale,
        fan_outer_radius: FAN_OUTER_RADIUS * scale,
        slices,
        fan,
        selected_slice: session.selection.slice,
        selected_wing: session.selection.wing,
    }
}

/// Open a wheel for this activation control.
pub(crate) fn open(shared: &Arc<Shared>, activation: &str) -> Option<WheelView> {
    if shared.wheel_session.lock().ok()?.is_some() {
        return None;
    }
    let config = shared.wheel.read().ok()?.clone();
    let cursor = cursor_position()?;
    let monitor = monitor_for(cursor)?;
    // The document's size is a ratio of the design; the monitor's DPI is a
    // second ratio, because the cursor and the overlay are physical pixels.
    let scale = monitor.scale * config.normalized_scale();
    let radius = FAN_OUTER_RADIUS * scale;
    let center = match config.placement {
        WheelPlacement::Pointer => cursor,
        WheelPlacement::Center => WheelPoint {
            x: monitor.work.x + monitor.work.width / 2.0,
            y: monitor.work.y + monitor.work.height / 2.0,
        },
    };
    let center = clamp_center(center, monitor.work, radius);
    let id = shared
        .next_wheel_id
        .fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let mut session = WheelSession {
        id,
        activation: activation.to_string(),
        config,
        monitor: monitor.monitor,
        center,
        scale,
        selection: Selection::default(),
    };
    resolve(&mut session, cursor);
    debug_log(format_args!(
        "open cursor=({:.0},{:.0}) center=({:.0},{:.0}) scale={:.2} selected={:?}",
        cursor.x, cursor.y, center.x, center.y, scale, session.selection
    ));
    let view = view_for(&session);
    if let Ok(mut guard) = shared.wheel_session.lock() {
        *guard = Some(session);
    } else {
        return None;
    }
    clip_to(monitor.work);
    spawn_pointer_thread(shared.clone(), id);
    Some(view)
}

fn spawn_pointer_thread(shared: Arc<Shared>, id: u64) {
    let _ = thread::Builder::new()
        .name("unihub-wheel-pointer".into())
        .spawn(move || {
            loop {
                thread::sleep(POLL_INTERVAL);
                let Some(point) = cursor_position() else {
                    continue;
                };
                let mut guard = match shared.wheel_session.lock() {
                    Ok(guard) => guard,
                    Err(_) => return,
                };
                let Some(session) = guard.as_mut() else {
                    return;
                };
                if session.id != id {
                    return;
                }
                if !resolve(session, point) {
                    continue;
                }
                debug_log(format_args!(
                    "pointer=({:.0},{:.0}) selected={:?}",
                    point.x, point.y, session.selection
                ));
                let view = view_for(session);
                drop(guard);
                shared.emit_event(EngineEvent::WheelChanged(view));
            }
        });
}

fn take_session(shared: &Arc<Shared>) -> Option<WheelSession> {
    let session = shared
        .wheel_session
        .lock()
        .ok()
        .and_then(|mut guard| guard.take());
    if session.is_some() {
        release_clip();
    }
    session
}

fn action_for(session: &WheelSession) -> Option<Action> {
    let index = session.selection.slice?;
    let slice = session.config.slices.get(index)?;
    match &slice.kind {
        WheelSliceKind::Command { action } => Some(action.clone()),
        WheelSliceKind::Category { commands } => {
            let wing = session.selection.wing?;
            commands.get(wing).map(|wing| wing.action.clone())
        }
        WheelSliceKind::Empty => None,
    }
}

/// Release the activation button: close the wheel and return the committed action.
pub(crate) fn commit(shared: &Arc<Shared>) -> Option<Action> {
    let session = take_session(shared)?;
    shared.emit_event(EngineEvent::WheelClosed);
    action_for(&session).filter(|action| !matches!(action, Action::None))
}

/// Close without running anything.
pub(crate) fn cancel(shared: &Arc<Shared>) {
    if take_session(shared).is_some() {
        shared.emit_event(EngineEvent::WheelClosed);
    }
}

pub(crate) fn is_active(shared: &Shared) -> bool {
    shared
        .wheel_session
        .lock()
        .map(|guard| guard.is_some())
        .unwrap_or(false)
}

pub(crate) fn activation_control(shared: &Shared) -> Option<String> {
    shared
        .wheel_session
        .lock()
        .ok()
        .and_then(|guard| guard.as_ref().map(|session| session.activation.clone()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use unihub_core::{WheelSlice, WheelWing};

    fn command(label: &str, action: Action) -> WheelSlice {
        WheelSlice {
            id: label.into(),
            label: label.into(),
            kind: WheelSliceKind::Command { action },
        }
    }

    fn category(label: &str, wings: usize) -> WheelSlice {
        WheelSlice {
            id: label.into(),
            label: label.into(),
            kind: WheelSliceKind::Category {
                commands: (0..wings)
                    .map(|index| WheelWing {
                        id: format!("{label}-{index}"),
                        label: format!("Wing {index}"),
                        action: Action::None,
                    })
                    .collect(),
            },
        }
    }

    fn session(slices: Vec<WheelSlice>, placement: WheelPlacement) -> WheelSession {
        WheelSession {
            id: 1,
            activation: "mouse.back".into(),
            config: WheelSettings {
                placement,
                scale: 1.0,
                slices,
            },
            monitor: WheelRect {
                x: 0.0,
                y: 0.0,
                width: 1920.0,
                height: 1080.0,
            },
            center: WheelPoint { x: 960.0, y: 540.0 },
            scale: 1.0,
            selection: Selection::default(),
        }
    }

    fn point_at(radius: f64, deg: f64) -> WheelPoint {
        WheelPoint {
            x: 960.0 + radius * deg.to_radians().cos(),
            y: 540.0 + radius * deg.to_radians().sin(),
        }
    }

    #[test]
    fn the_deadzone_cancels_and_the_ring_selects_by_angle() {
        let mut wheel = session(
            vec![command("One", Action::None); 8],
            WheelPlacement::Pointer,
        );
        assert!(!resolve(&mut wheel, WheelPoint { x: 960.0, y: 540.0 }));
        assert_eq!(wheel.selection, Selection::default());

        // Slice 0 is centred at -90 (up); slice 2 is centred at 0 (east).
        assert!(resolve(&mut wheel, point_at(136.0, -90.0)));
        assert_eq!(wheel.selection.slice, Some(0));
        assert!(resolve(&mut wheel, point_at(136.0, 0.0)));
        assert_eq!(wheel.selection.slice, Some(2));
    }

    #[test]
    fn the_ring_adapts_to_a_smaller_capacity() {
        let mut wheel = session(
            vec![command("One", Action::None); 6],
            WheelPlacement::Pointer,
        );
        assert_eq!(inner_span(6), 60.0);

        // With six slices, slice 0 is still centred up and slice 2 is centred
        // at 30 degrees.
        assert!(resolve(&mut wheel, point_at(136.0, -90.0)));
        assert_eq!(wheel.selection.slice, Some(0));
        assert!(resolve(&mut wheel, point_at(136.0, 30.0)));
        assert_eq!(wheel.selection.slice, Some(2));

        let view = view_for(&wheel);
        assert_eq!(view.slices.len(), 6);
        assert!((view.slices[0].start_deg - (-120.0)).abs() < 1e-9);
        assert!((view.slices[0].end_deg - (-60.0)).abs() < 1e-9);
    }

    #[test]
    fn a_category_opens_its_fan_and_a_wing_commits() {
        let mut slices = vec![command("One", Action::None); 8];
        slices[0] = category("Editing", 4);
        let mut wheel = session(slices, WheelPlacement::Pointer);

        resolve(&mut wheel, point_at(136.0, -90.0));
        assert_eq!(wheel.selection.slice, Some(0));
        assert_eq!(wheel.selection.wing, None);

        let view = view_for(&wheel);
        assert_eq!(view.fan.len(), 4, "the selected category's fan is drawn");
        assert!((view.fan[0].center_deg - (-123.75)).abs() < 1e-9);

        // Beyond the ring, the wing at the angle wins.
        resolve(&mut wheel, point_at(252.0, -123.75));
        assert_eq!(wheel.selection.slice, Some(0));
        assert_eq!(wheel.selection.wing, Some(0));
    }

    #[test]
    fn a_full_fan_covers_every_angle_past_the_ring() {
        let mut slices = vec![command("One", Action::None); 8];
        slices[0] = category("Everything", 16);
        let mut wheel = session(slices, WheelPlacement::Pointer);
        resolve(&mut wheel, point_at(136.0, -90.0));

        for angle in [-180.0, -90.0, 0.0, 45.0, 179.0] {
            resolve(&mut wheel, point_at(252.0, angle));
            assert_eq!(wheel.selection.slice, Some(0), "angle {angle}");
            assert!(wheel.selection.wing.is_some(), "angle {angle}");
        }
    }

    #[test]
    fn releasing_over_a_category_anchor_runs_nothing() {
        let mut slices = vec![command("One", Action::None); 8];
        slices[0] = category("Editing", 3);
        let mut wheel = session(slices, WheelPlacement::Pointer);
        resolve(&mut wheel, point_at(136.0, -90.0));
        assert!(
            action_for(&wheel).is_none(),
            "a category is navigation, not a command"
        );

        resolve(&mut wheel, point_at(252.0, -90.0));
        assert!(action_for(&wheel).is_some());
    }

    #[test]
    fn the_size_setting_multiplies_every_radius() {
        let mut wheel = session(
            vec![command("One", Action::None); 8],
            WheelPlacement::Pointer,
        );
        wheel.scale = 1.5;
        let view = view_for(&wheel);

        assert_eq!(view.core_radius, 108.0, "72 x 1.5");
        assert_eq!(view.inner_radius, 300.0);
        assert_eq!(view.fan_inner_radius, 312.0);
        assert_eq!(view.fan_outer_radius, 444.0);
    }

    #[test]
    fn the_wheel_is_clamped_whole_onto_the_work_area() {
        let work = WheelRect {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1040.0,
        };
        let at_edge = clamp_center(WheelPoint { x: 5.0, y: 5.0 }, work, 296.0);
        assert_eq!(at_edge, WheelPoint { x: 296.0, y: 296.0 });
        let far = clamp_center(
            WheelPoint {
                x: 5000.0,
                y: 5000.0,
            },
            work,
            296.0,
        );
        assert_eq!(
            far,
            WheelPoint {
                x: 1624.0,
                y: 744.0
            }
        );
    }
}
