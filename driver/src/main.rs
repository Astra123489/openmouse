//! Resident driver entry point (Phase 2 scaffold).
//!
//! Phase 2 will add: dedicated WH_MOUSE_LL/WH_KEYBOARD_LL hook thread,
//! WM_DEVICECHANGE hotplug listener, HID backends and named-pipe server.
//! The driver must stay under 10 MB idle and never call SetForegroundWindow.

use hy4flash_driver::registry::Registry;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let registry_path = concat!(env!("CARGO_MANIFEST_DIR"), "/registry/devices.toml");
    let registry = Registry::load(registry_path)?;
    println!(
        "hy4flash-driver {} | registry {} v{} | {} vendors, {} HID filters",
        env!("CARGO_PKG_VERSION"),
        registry.meta.source_package,
        registry.meta.source_version,
        registry.vendor_count(),
        registry.filter_count(),
    );
    Ok(())
}
