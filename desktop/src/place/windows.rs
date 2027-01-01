//! In window.json of the settings folder, in the form it had before the window was in Rust.
use serde_json::{Value, json};
use std::fs;
use tao::{platform::windows::WindowExtWindows, window::Window};
use windows::Win32::{
    Foundation::{HWND, RECT},
    Graphics::Gdi::{
        GetMonitorInfoW, IntersectRect, MONITOR_DEFAULTTONULL, MONITORINFO, MonitorFromRect,
    },
    UI::{
        HiDpi::GetDpiForSystem,
        WindowsAndMessaging::{
            GetWindowRect, SPI_GETWORKAREA, SWP_NOACTIVATE, SWP_NOZORDER, SetWindowPos,
            SystemParametersInfoW,
        },
    },
};

use super::{FIRST, FREE};
use crate::paths;

pub struct Place {
    /// Where it stands when it fills no screen.
    bounds: RECT,
    maximized: bool,
}

impl Place {
    /// Puts the window where it was, or in the middle of the screen when that is no longer there.
    pub fn restore(window: &Window) -> Place {
        let kept = read();
        let maximized = kept.as_ref().is_some_and(|kept| kept.maximized);
        let bounds = kept.map(|kept| kept.bounds).filter(is_seen);
        let bounds = bounds.unwrap_or_else(first);
        let _ = unsafe {
            SetWindowPos(
                HWND(window.hwnd() as *mut _),
                None,
                bounds.left,
                bounds.top,
                bounds.right - bounds.left,
                bounds.bottom - bounds.top,
                SWP_NOZORDER | SWP_NOACTIVATE,
            )
        };
        if maximized {
            window.set_maximized(true);
        }
        Place { bounds, maximized }
    }

    /// The window moved or changed its size.
    pub fn follow(&mut self, window: &Window) {
        if window.is_minimized() || !window.is_visible() {
            return;
        }
        self.maximized = window.is_maximized();
        if !self.maximized {
            let _ = unsafe { GetWindowRect(HWND(window.hwnd() as *mut _), &mut self.bounds) };
        }
    }

    /// Where it cannot be written, the window opens in the middle next time.
    pub fn keep(&self) {
        let RECT {
            left,
            top,
            right,
            bottom,
        } = self.bounds;
        let place = json!({
            "X": left,
            "Y": top,
            "Width": right - left,
            "Height": bottom - top,
            "Maximized": self.maximized,
        });
        let _ = fs::create_dir_all(paths::data());
        let _ = fs::write(file(), place.to_string());
    }
}

fn file() -> std::path::PathBuf {
    paths::data().join("window.json")
}

/// A damaged file counts as none.
fn read() -> Option<Place> {
    from(&serde_json::from_str(&fs::read_to_string(file()).ok()?).ok()?)
}

fn from(kept: &Value) -> Option<Place> {
    let number = |name: &str| kept[name].as_i64().and_then(|own| i32::try_from(own).ok());
    let (left, top) = (number("X")?, number("Y")?);
    Some(Place {
        bounds: RECT {
            left,
            top,
            right: left.checked_add(number("Width")?)?,
            bottom: top.checked_add(number("Height")?)?,
        },
        maximized: kept["Maximized"] == true,
    })
}

/// Whether enough of it is on a screen that is there.
fn is_seen(bounds: &RECT) -> bool {
    unsafe {
        let screen = MonitorFromRect(bounds, MONITOR_DEFAULTTONULL);
        let mut about = MONITORINFO {
            cbSize: size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        let mut seen = RECT::default();
        !screen.is_invalid()
            && GetMonitorInfoW(screen, &mut about).as_bool()
            && IntersectRect(&mut seen, bounds, &about.rcWork).as_bool()
            && seen.right - seen.left >= 200
            && seen.bottom - seen.top >= 100
    }
}

/// The page counts in its own pixels, of which the screen's scale makes more: at 150 % a window of 1480 would leave it
/// 987, which is its narrow form.
fn first() -> RECT {
    let mut free = RECT::default();
    let scale = unsafe {
        let _ = SystemParametersInfoW(
            SPI_GETWORKAREA,
            0,
            Some((&raw mut free).cast()),
            Default::default(),
        );
        f64::from(GetDpiForSystem()) / 96.0
    };
    let (wide, tall) = (free.right - free.left, free.bottom - free.top);
    let width = ((FIRST.0 * scale) as i32).min(wide - FREE as i32);
    let height = ((FIRST.1 * scale) as i32).min(tall - FREE as i32);
    let (left, top) = (
        free.left + (wide - width) / 2,
        free.top + (tall - height) / 2,
    );
    RECT {
        left,
        top,
        right: left + width,
        bottom: top + height,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_place_as_the_window_before_wrote_it() {
        let text = r#"{"X":-8,"Y":20,"Width":1200,"Height":800,"Maximized":true}"#;
        let place = from(&serde_json::from_str(text).unwrap()).unwrap();
        assert_eq!((place.bounds.left, place.bounds.right), (-8, 1192));
        assert!(place.maximized);
        assert!(from(&json!({ "X": 1 })).is_none());
    }
}
