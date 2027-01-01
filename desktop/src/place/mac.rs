//! The system keeps the window's frame, under the name it had before the window was in Rust.
use objc2::{MainThreadMarker, rc::Retained};
use objc2_app_kit::{NSScreen, NSWindow};
use objc2_foundation::{NSSize, NSString};
use tao::{platform::macos::WindowExtMacOS, window::Window};

use super::{FIRST, FREE};

pub struct Place;

impl Place {
    pub fn restore(window: &Window) -> Place {
        let own: Option<Retained<NSWindow>> =
            unsafe { Retained::retain(window.ns_window().cast()) };
        let screen = MainThreadMarker::new().and_then(NSScreen::mainScreen);
        if let Some(own) = own {
            let free = screen.map_or(NSSize::new(1440.0, 900.0), |one| one.visibleFrame().size);
            own.setContentSize(NSSize::new(
                FIRST.0.min(free.width - FREE),
                FIRST.1.min(free.height - FREE),
            ));
            own.center();
            own.setFrameAutosaveName(&NSString::from_str("DesignSystem"));
        }
        Place
    }

    pub fn follow(&mut self, _: &Window) {}

    pub fn keep(&self) {}
}
