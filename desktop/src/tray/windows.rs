//! The icon's own sizes, a left click that opens the window, and the system's notices.
use tao::event_loop::EventLoopProxy;
use tray_icon::{
    Icon, MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent,
    menu::{ContextMenu, Menu},
};
use windows::Win32::{
    Foundation::HWND,
    System::Threading::GetCurrentThreadId,
    UI::{
        HiDpi::{GetDpiForSystem, GetSystemMetricsForDpi},
        Shell::{
            NIF_INFO, NIIF_INFO, NIIF_WARNING, NIM_MODIFY, NOTIFYICONDATAW, Shell_NotifyIconW,
        },
        WindowsAndMessaging::{
            GUI_INMENUMODE, GUI_POPUPMENUMODE, GUITHREADINFO, GetGUIThreadInfo, HMENU, SM_CXSMICON,
            SetMenuDefaultItem,
        },
    },
};

use crate::Told;

/// The size the icon has now.
pub struct Own(u32);

pub fn dress(
    builder: TrayIconBuilder,
    menu: &Menu,
    tell: &EventLoopProxy<Told>,
) -> TrayIconBuilder {
    let _ = unsafe { SetMenuDefaultItem(HMENU(menu.hpopupmenu() as *mut _), 0, 1) };
    let told = tell.clone();
    TrayIconEvent::set_event_handler(Some(move |event| {
        let _ = told.send_event(match event {
            TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } => Told::Show,
            // the menu comes next: what the server says stands in it by then
            TrayIconEvent::Enter { .. }
            | TrayIconEvent::Click {
                button: MouseButton::Right,
                button_state: MouseButtonState::Down,
                ..
            } => Told::AskAi,
            _ => return,
        });
    }));
    let builder = builder
        .with_menu(Box::new(menu.clone()))
        .with_menu_on_left_click(false);
    match picture(size()) {
        Some(picture) => builder.with_icon(picture),
        None => builder,
    }
}

/// 16 pixels at 100 %, and what app.ico holds beside it: 20, 24, and 32 at 200 % and more.
fn size() -> u32 {
    match unsafe { GetSystemMetricsForDpi(SM_CXSMICON, GetDpiForSystem()) } {
        ..=16 => 16,
        17..=20 => 20,
        21..=24 => 24,
        _ => 32,
    }
}

fn picture(size: u32) -> Option<Icon> {
    Icon::from_resource(1, Some((size, size))).ok()
}

impl Own {
    pub fn new(_: Option<&TrayIcon>, _: &Menu, _: &EventLoopProxy<Told>) -> Own {
        Own(size())
    }

    pub fn fit(&mut self, icon: Option<&TrayIcon>) {
        let wanted = size();
        if let (true, Some(icon), Some(picture)) = (wanted != self.0, icon, picture(wanted)) {
            let _ = icon.set_icon(Some(picture));
            self.0 = wanted;
        }
    }
}

pub fn is_open() -> bool {
    let mut about = GUITHREADINFO {
        cbSize: size_of::<GUITHREADINFO>() as u32,
        ..Default::default()
    };
    unsafe {
        GetGUIThreadInfo(GetCurrentThreadId(), &mut about).is_ok()
            && about.flags.0 & (GUI_INMENUMODE.0 | GUI_POPUPMENUMODE.0) != 0
    }
}

/// Whether Windows took it.
pub fn notify(icon: &TrayIcon, title: &str, text: &str, warns: bool) -> bool {
    let mut what = NOTIFYICONDATAW {
        cbSize: size_of::<NOTIFYICONDATAW>() as u32,
        hWnd: HWND(icon.window_handle().cast()),
        uID: 2, // tray-icon counts from 1, and gives that to the icon's name
        uFlags: NIF_INFO,
        dwInfoFlags: if warns { NIIF_WARNING } else { NIIF_INFO },
        ..Default::default()
    };
    copy(title, &mut what.szInfoTitle);
    copy(text, &mut what.szInfo);
    unsafe { Shell_NotifyIconW(NIM_MODIFY, &what) }.as_bool()
}

/// As much as fits, and a zero.
fn copy(text: &str, to: &mut [u16]) {
    let room = to.len() - 1;
    for (one, unit) in to[..room].iter_mut().zip(text.encode_utf16()) {
        *one = unit;
    }
}
