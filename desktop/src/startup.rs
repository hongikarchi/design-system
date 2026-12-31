//! Whether the program starts with the computer: off until the person turns it on in 설정 or in the tray. It then waits
//! there, with no window.
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod windows;

use crate::settings::Settings;

#[cfg(target_os = "macos")]
pub use mac::by_the_system;
#[cfg(windows)]
pub use windows::remove;

#[cfg(windows)]
pub fn is_on(settings: &Settings) -> bool {
    settings.get("Autostart") == true
}
#[cfg(windows)]
pub fn set(settings: &mut Settings, on: bool) -> Result<(), String> {
    let done = if settings.set("Autostart", on) {
        windows::apply(on)
    } else {
        Err("설정을 저장하지 못했습니다.".into())
    };
    if done.is_err() {
        settings.set("Autostart", !on);
    }
    done
}
/// The entry follows the program where an update moved it. A policy may keep the Run key closed.
#[cfg(windows)]
pub fn renew(settings: &Settings) {
    let _ = windows::apply(is_on(settings));
}

/// The system keeps it: the person can change it in the system's settings too.
#[cfg(target_os = "macos")]
pub fn is_on(_: &Settings) -> bool {
    mac::is_on()
}
#[cfg(target_os = "macos")]
pub fn set(_: &mut Settings, on: bool) -> Result<(), String> {
    mac::set(on)
}
