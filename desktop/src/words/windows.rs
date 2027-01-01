//! Two child windows that draw their own text.
use std::ptr;
use tao::{event_loop::EventLoopProxy, platform::windows::WindowExtWindows, window::Window};
use windows::{
    Win32::{
        Foundation::{COLORREF, HWND, LPARAM, LRESULT, RECT, WPARAM},
        Graphics::Gdi::{
            BeginPaint, CLEARTYPE_QUALITY, CreateFontW, CreateSolidBrush, DEFAULT_CHARSET,
            DRAW_TEXT_FORMAT, DT_CALCRECT, DT_CENTER, DT_WORDBREAK, DeleteObject, DrawTextW,
            EndPaint, FW_NORMAL, FillRect, InvalidateRect, PAINTSTRUCT, SelectObject, SetBkMode,
            SetTextColor, TRANSPARENT,
        },
        System::LibraryLoader::GetModuleHandleW,
        UI::{
            HiDpi::GetDpiForWindow,
            WindowsAndMessaging::{
                BM_CLICK, CreateWindowExW, DefWindowProcW, GWLP_USERDATA, GetClientRect,
                GetWindowLongPtrW, GetWindowTextW, HWND_TOP, IDC_ARROW, IsWindowVisible,
                LoadCursorW, RegisterClassW, SW_HIDE, SW_SHOWNA, SWP_NOACTIVATE, SWP_NOMOVE,
                SWP_NOSIZE, SetWindowLongPtrW, SetWindowPos, SetWindowTextW, ShowWindow,
                WINDOW_EX_STYLE, WM_ERASEBKGND, WM_LBUTTONUP, WM_NCDESTROY, WM_PAINT, WM_SETTEXT,
                WM_SIZE, WNDCLASSW, WS_CHILD, WS_CLIPSIBLINGS,
            },
        },
    },
    core::{HSTRING, w},
};
use wry::{
    Rect, WebView,
    dpi::{PhysicalPosition, PhysicalSize},
};

use super::{GROUND, LOST};
use crate::Told;

pub struct Words {
    over: HWND,
    above: HWND,
}

/// How one of them looks, and what a press on it does.
struct Look {
    points: i32,
    ink: COLORREF,
    ground: COLORREF,
    pressed: Option<EventLoopProxy<Told>>,
}

impl Words {
    pub fn new(window: &Window, tell: EventLoopProxy<Told>) -> Words {
        let ground = COLORREF(u32::from_le_bytes([GROUND.0, GROUND.1, GROUND.2, 0]));
        let over = child(
            window,
            Look {
                points: 11,
                ink: COLORREF(0x55_5555),
                ground,
                pressed: None,
            },
        );
        let above = child(
            window,
            Look {
                points: 10,
                ink: COLORREF(0x22_2222),
                ground: COLORREF(0xff_ffff),
                pressed: Some(tell),
            },
        );
        let _ = unsafe { SetWindowTextW(above, &HSTRING::from(LOST)) };
        Words { over, above }
    }

    pub fn say(&self, text: &str) {
        unsafe {
            let _ = SetWindowTextW(self.over, &HSTRING::from(text));
            let _ = ShowWindow(self.over, SW_SHOWNA);
        }
    }

    pub fn hide(&self) {
        let _ = unsafe { ShowWindow(self.over, SW_HIDE) };
    }

    pub fn warn(&self, shown: bool) {
        let _ = unsafe { ShowWindow(self.above, if shown { SW_SHOWNA } else { SW_HIDE }) };
    }

    /// A view that was just made lies over them.
    pub fn on_top(&self, window: &Window) {
        for one in [self.over, self.above] {
            let _ = unsafe {
                SetWindowPos(
                    one,
                    Some(HWND_TOP),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                )
            };
        }
        self.lay_out(window, None);
    }

    pub fn lay_out(&self, window: &Window, view: Option<&WebView>) {
        let size = window.inner_size();
        let (width, height) = (size.width as i32, size.height as i32);
        let warns = unsafe { IsWindowVisible(self.above) }.as_bool();
        let bar = (38.0 * window.scale_factor()) as i32;
        let top = if warns { bar } else { 0 };
        unsafe {
            let _ = SetWindowPos(self.above, None, 0, 0, width, bar, SWP_NOACTIVATE);
            let _ = SetWindowPos(self.over, None, 0, top, width, height - top, SWP_NOACTIVATE);
        }
        if let Some(view) = view {
            let _ = view.set_bounds(Rect {
                position: PhysicalPosition::new(0, top).into(),
                size: PhysicalSize::new(width, height - top).into(),
            });
        }
    }
}

fn child(window: &Window, look: Look) -> HWND {
    unsafe {
        let own = GetModuleHandleW(None).unwrap_or_default();
        let name = w!("DesignSystemWords");
        // registered already the second time
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(hears),
            hInstance: own.into(),
            hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(),
            lpszClassName: name,
            ..Default::default()
        });
        let made = CreateWindowExW(
            WINDOW_EX_STYLE(0),
            name,
            None,
            WS_CHILD | WS_CLIPSIBLINGS,
            0,
            0,
            0,
            0,
            Some(HWND(window.hwnd() as *mut _)),
            None,
            Some(own.into()),
            None,
        )
        .unwrap_or_default();
        SetWindowLongPtrW(made, GWLP_USERDATA, Box::into_raw(Box::new(look)) as isize);
        made
    }
}

unsafe extern "system" fn hears(window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> LRESULT {
    unsafe {
        let look = GetWindowLongPtrW(window, GWLP_USERDATA) as *mut Look;
        if !look.is_null() {
            match message {
                WM_PAINT => {
                    paint(window, &*look);
                    return LRESULT(0);
                }
                WM_ERASEBKGND => return LRESULT(1),
                WM_SETTEXT | WM_SIZE => {
                    let _ = InvalidateRect(Some(window), None, false);
                }
                WM_LBUTTONUP | BM_CLICK => {
                    if let Some(tell) = &(*look).pressed {
                        let _ = tell.send_event(Told::LossRead);
                    }
                }
                WM_NCDESTROY => {
                    SetWindowLongPtrW(window, GWLP_USERDATA, ptr::null::<Look>() as isize);
                    drop(Box::from_raw(look));
                }
                _ => {}
            }
        }
        DefWindowProcW(window, message, wide, long)
    }
}

/// The text in the middle, on its ground.
fn paint(window: HWND, look: &Look) {
    unsafe {
        let mut painting = PAINTSTRUCT::default();
        let to = BeginPaint(window, &mut painting);
        let mut whole = RECT::default();
        let _ = GetClientRect(window, &mut whole);
        let ground = CreateSolidBrush(look.ground);
        FillRect(to, &whole, ground);
        let _ = DeleteObject(ground.into());
        let high = -(look.points * GetDpiForWindow(window) as i32) / 72;
        let font = CreateFontW(
            high,
            0,
            0,
            0,
            FW_NORMAL.0 as i32,
            0,
            0,
            0,
            DEFAULT_CHARSET,
            Default::default(),
            Default::default(),
            CLEARTYPE_QUALITY,
            0,
            w!("Malgun Gothic"),
        );
        let before = SelectObject(to, font.into());
        SetTextColor(to, look.ink);
        SetBkMode(to, TRANSPARENT);
        let mut text = [0; 600];
        let long = GetWindowTextW(window, &mut text) as usize;
        let form: DRAW_TEXT_FORMAT = DT_CENTER | DT_WORDBREAK;
        let mut fits = whole;
        let tall = DrawTextW(to, &mut text[..long], &mut fits, form | DT_CALCRECT);
        let mut at = whole;
        at.top = (whole.bottom - tall) / 2;
        DrawTextW(to, &mut text[..long], &mut at, form);
        SelectObject(to, before);
        let _ = DeleteObject(font.into());
        let _ = EndPaint(window, &painting);
    }
}
