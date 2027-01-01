//! The system's own picture and its own way to open the menu, and the menu bar of the program.
use block2::RcBlock;
use objc2::{
    MainThreadMarker,
    rc::Retained,
    runtime::{NSObjectProtocol, ProtocolObject},
};
use objc2_app_kit::{
    NSEventTrackingRunLoopMode, NSImage, NSMenu, NSMenuDidBeginTrackingNotification,
};
use objc2_foundation::{NSNotification, NSNotificationCenter, NSRunLoop, NSString};
use std::ptr::NonNull;
use tao::event_loop::EventLoopProxy;
use tray_icon::{
    TrayIcon, TrayIconBuilder,
    menu::{ContextMenu, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
};

use crate::{Told, paths::TITLE};

pub struct Own {
    /// The usual menus: without them ⌘C, ⌘V, ⌘A, ⌘W and ⌘Q do nothing.
    _bar: Menu,
    /// The icon's, whose items are pressed for as long as it is here.
    _menu: Menu,
    _opens: Retained<ProtocolObject<dyn NSObjectProtocol>>,
}

pub fn dress(builder: TrayIconBuilder, _: &Menu, _: &EventLoopProxy<Told>) -> TrayIconBuilder {
    builder
}

impl Own {
    pub fn new(icon: Option<&TrayIcon>, menu: &Menu, tell: &EventLoopProxy<Told>) -> Own {
        if let (Some(item), Some(here)) = (
            icon.and_then(TrayIcon::ns_status_item),
            MainThreadMarker::new(),
        ) && let Some(button) = item.button(here)
        {
            // it takes the colour of the menu bar
            let picture = NSImage::imageWithSystemSymbolName_accessibilityDescription(
                &NSString::from_str("square.grid.2x2"),
                Some(&NSString::from_str(TITLE)),
            );
            button.setImage(picture.as_deref());
            // tray-icon lays a view of its own over it, and opens the menu only for a mouse; the system does so for the
            // keyboard and for what reads the screen aloud too
            for view in button.subviews() {
                view.removeFromSuperview();
            }
            let menu: Option<Retained<NSMenu>> = unsafe { Retained::retain(menu.ns_menu().cast()) };
            item.setMenu(menu.as_deref());
        }
        let told = tell.clone();
        let opens = RcBlock::new(move |_: NonNull<NSNotification>| {
            let _ = told.send_event(Told::AskAi);
        });
        let opens = unsafe {
            NSNotificationCenter::defaultCenter().addObserverForName_object_queue_usingBlock(
                Some(NSMenuDidBeginTrackingNotification),
                None,
                None,
                &opens,
            )
        };
        Own {
            _bar: bar(),
            _menu: menu.clone(),
            _opens: opens,
        }
    }
}

fn bar() -> Menu {
    let bar = Menu::new();
    let add = |title: &str, items: &[&dyn IsMenuItem]| {
        let menu = Submenu::new(title, true);
        let _ = menu.append_items(items);
        let _ = bar.append(&menu);
    };
    let own =
        |id: &str, title: &str, key: &str| MenuItem::with_id(id, title, true, key.parse().ok());
    use PredefinedMenuItem as Usual;
    let hide = format!("{TITLE} 가리기");
    add(
        TITLE,
        &[
            &Usual::hide(Some(&hide)),
            &Usual::separator(),
            &own("quit", &format!("{TITLE} 종료"), "Cmd+Q"),
        ],
    );
    add(
        "편집",
        &[
            &Usual::undo(Some("실행 취소")),
            &Usual::redo(Some("실행 복귀")),
            &Usual::separator(),
            &Usual::cut(Some("오려두기")),
            &Usual::copy(Some("복사하기")),
            &Usual::paste(Some("붙여넣기")),
            &Usual::select_all(Some("모두 선택")),
        ],
    );
    add(
        "보기",
        &[
            &own("larger", "확대", "Cmd+="),
            &own("smaller", "축소", "Cmd+-"),
            &own("usual", "실제 크기", "Cmd+0"),
        ],
    );
    add(
        "윈도우",
        &[
            &Usual::close_window(Some("닫기")),
            &Usual::minimize(Some("최소화")),
        ],
    );
    bar.init_for_nsapp();
    bar
}

pub fn is_open() -> bool {
    NSRunLoop::currentRunLoop()
        .currentMode()
        .is_some_and(|mode| &*mode == unsafe { NSEventTrackingRunLoopMode })
}
