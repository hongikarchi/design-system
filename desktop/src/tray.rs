//! The icon in the tray, on macOS in the menu bar, and its menu.
use std::sync::Arc;
use tao::event_loop::EventLoopProxy;
#[cfg(windows)]
use tray_icon::{MouseButton, TrayIconEvent};
use tray_icon::{
    TrayIcon, TrayIconBuilder,
    menu::{Menu, MenuEvent, MenuItem},
};

use crate::{Told, paths::TITLE};

pub fn new(tell: &EventLoopProxy<Told>) -> Option<TrayIcon> {
    let menu = Menu::new();
    let end = if cfg!(windows) { "종료" } else { "끝내기" };
    for (id, text) in [
        ("show", format!("{TITLE} 열기")),
        ("update", "업데이트 확인".into()),
        ("quit", end.into()),
    ] {
        menu.append(&MenuItem::with_id(id, text, true, None)).ok()?;
    }
    let told = tell.clone();
    MenuEvent::set_event_handler(Some(Arc::new(move |pressed: MenuEvent| {
        let _ = told.send_event(match pressed.id.0.as_str() {
            "show" => Told::Show,
            "update" => Told::CheckUpdates,
            _ => Told::Quit,
        });
    })));
    let tray = TrayIconBuilder::new()
        .with_menu(Box::new(menu))
        .with_tooltip(TITLE);
    #[cfg(windows)]
    let tray = {
        let told = tell.clone();
        TrayIconEvent::set_event_handler(Some(move |event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                ..
            } = event
            {
                let _ = told.send_event(Told::Show);
            }
        }));
        tray.with_menu_on_left_click(false)
            .with_icon(tray_icon::Icon::from_resource(1, None).ok()?)
    };
    let tray = tray.build().ok()?;
    #[cfg(target_os = "macos")]
    picture(&tray);
    Some(tray)
}

/// The system's own picture, which takes the colour of the menu bar.
#[cfg(target_os = "macos")]
fn picture(tray: &TrayIcon) {
    use objc2::MainThreadMarker;
    use objc2_app_kit::NSImage;
    use objc2_foundation::NSString;
    let image = NSImage::imageWithSystemSymbolName_accessibilityDescription(
        &NSString::from_str("square.grid.2x2"),
        Some(&NSString::from_str(TITLE)),
    );
    if let (Some(item), Some(here)) = (tray.ns_status_item(), MainThreadMarker::new())
        && let Some(button) = item.button(here)
    {
        button.setImage(image.as_deref());
    }
}
