//! What only WebView2 has: the process around the page, its memory, and what wry does not pass on.
use serde_json::Value;
use std::{
    os::windows::io::{FromRawHandle, OwnedHandle},
    rc::Rc,
    thread,
};
use tao::{event_loop::EventLoopProxy, window::Window};
use webview2_com::{
    AcceleratorKeyPressedEventHandler,
    Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_KEY_EVENT_KIND, COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN,
        COREWEBVIEW2_PROCESS_FAILED_KIND, COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED, COREWEBVIEW2_WEB_ERROR_STATUS,
        COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED,
    },
    NavigationCompletedEventHandler, NavigationStartingEventHandler, ProcessFailedEventHandler,
    SourceChangedEventHandler, ZoomFactorChangedEventHandler, take_pwstr,
};
use windows::{
    Win32::{
        Foundation::{HANDLE, HWND, WAIT_OBJECT_0},
        System::Threading::{
            OpenProcess, PROCESS_SYNCHRONIZE, PROCESS_TERMINATE, TerminateProcess,
            WaitForSingleObject,
        },
        UI::Input::KeyboardAndMouse::{
            GetKeyState, SetFocus, VK_0, VK_CONTROL, VK_MENU, VK_NUMPAD0, VK_SHIFT,
        },
    },
    core::{BOOL, HSTRING, PWSTR},
};
use wry::{
    MemoryUsageLevel, PageLoadEvent, WebView, WebViewBuilder, WebViewBuilderExtWindows,
    WebViewExtWindows,
};

use super::Seen;
use crate::Told;

/// A browser that does not end for so many milliseconds hangs.
const HANGS_AFTER: u32 = 3000;

/// The process around everything the view draws with, held so that its number stays its own.
pub struct Engine(Option<OwnedHandle>);

pub fn is_there() -> Result<(), String> {
    wry::webview_version().map(drop).map_err(|_| {
        "이 PC에 Microsoft Edge WebView2가 없습니다. Microsoft의 WebView2 런타임을 설치한 뒤 다시 여세요.".into()
    })
}

pub fn make(
    builder: WebViewBuilder,
    window: &Window,
    seen: &Rc<Seen>,
    tell: &EventLoopProxy<Told>,
    number: u64,
) -> wry::Result<(WebView, Engine)> {
    let (told, mine) = (tell.clone(), seen.clone());
    let loads = tell.clone();
    let view = builder
        // the browser's own ways, as before: wry would turn SmartScreen off
        .with_additional_browser_args("")
        .with_ipc_handler(move |said| {
            if mine.may_ask(&said.uri().to_string()) {
                let _ = told.send_event(Told::Page(said.into_body()));
            }
        })
        .with_on_page_load_handler(move |event, _| {
            if let PageLoadEvent::Started = event {
                let _ = loads.send_event(Told::Loads(number));
            }
        })
        .build(window)?;
    let engine = hook(&view, seen, tell, number)?;
    let _ = view.zoom(seen.zoom.get());
    Ok((view, engine))
}

fn hook(
    view: &WebView,
    seen: &Rc<Seen>,
    tell: &EventLoopProxy<Told>,
    number: u64,
) -> windows::core::Result<Engine> {
    let (core, controller) = (view.webview(), view.controller());
    let mut token = 0;
    unsafe {
        let told = tell.clone();
        core.add_ProcessFailed(
            &ProcessFailedEventHandler::create(Box::new(move |_, event| {
                let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
                if let Some(event) = event {
                    event.ProcessFailedKind(&mut kind)?;
                }
                // the browser mends its other processes itself, and one that only hangs may come back
                if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED
                    || kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED
                {
                    let _ = told.send_event(Told::Died(number));
                }
                Ok(())
            })),
            &mut token,
        )?;
        let told = tell.clone();
        core.add_NavigationCompleted(
            &NavigationCompletedEventHandler::create(Box::new(move |_, event| {
                let Some(event) = event else { return Ok(()) };
                let (mut well, mut why) = (BOOL(0), COREWEBVIEW2_WEB_ERROR_STATUS::default());
                event.IsSuccess(&mut well)?;
                event.WebErrorStatus(&mut why)?;
                // an address that opened outside instead leaves the page as it was
                if why != COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED {
                    let _ = told.send_event(Told::Loaded(number, well.as_bool()));
                }
                Ok(())
            })),
            &mut token,
        )?;
        let mine = seen.clone();
        core.add_FrameNavigationStarting(
            &NavigationStartingEventHandler::create(Box::new(move |_, event| {
                let Some(event) = event else { return Ok(()) };
                let mut to = PWSTR::null();
                event.Uri(&mut to)?;
                event.SetCancel(!mine.frame_may_show(&take_pwstr(to)))
            })),
            &mut token,
        )?;
        let mine = seen.clone();
        core.add_SourceChanged(
            &SourceChangedEventHandler::create(Box::new(move |core, _| {
                let mut at = PWSTR::null();
                if let Some(core) = core {
                    core.Source(&mut at)?;
                }
                let at = take_pwstr(at);
                if let Some(origin) = mine.origin.borrow().as_deref()
                    && super::is_of(origin, &at)
                {
                    *mine.page.borrow_mut() = at[origin.len()..].to_owned();
                }
                Ok(())
            })),
            &mut token,
        )?;
        let mine = seen.clone();
        controller.add_ZoomFactorChanged(
            &ZoomFactorChangedEventHandler::create(Box::new(move |controller, _| {
                let mut zoom = 1.0;
                if let Some(controller) = controller {
                    controller.ZoomFactor(&mut zoom)?;
                    mine.zoom.set(zoom);
                }
                Ok(())
            })),
            &mut token,
        )?;
        // To the browser the zoom it was made with is the usual one, and Ctrl+0 goes back to it. The browser waits for
        // this handler, so it is told afterwards.
        let told = tell.clone();
        controller.add_AcceleratorKeyPressed(
            &AcceleratorKeyPressedEventHandler::create(Box::new(move |_, event| {
                let Some(event) = event else { return Ok(()) };
                let (mut kind, mut key) = (COREWEBVIEW2_KEY_EVENT_KIND::default(), 0);
                event.KeyEventKind(&mut kind)?;
                event.VirtualKey(&mut key)?;
                let held = |key: u16| GetKeyState(key.into()) < 0;
                if kind == COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN
                    && (key == u32::from(VK_0.0) || key == u32::from(VK_NUMPAD0.0))
                    && held(VK_CONTROL.0)
                    && !held(VK_SHIFT.0)
                    && !held(VK_MENU.0)
                {
                    event.SetHandled(true)?;
                    let _ = told.send_event(Told::Zoom(0));
                }
                Ok(())
            })),
            &mut token,
        )?;
        let mut id = 0;
        core.BrowserProcessId(&mut id)?;
        let browser = OpenProcess(PROCESS_SYNCHRONIZE | PROCESS_TERMINATE, false, id).ok();
        Ok(Engine(
            browser.map(|browser| OwnedHandle::from_raw_handle(browser.0)),
        ))
    }
}

impl Engine {
    /// Sees to it that the browser ends, and tells when it is gone. Gives whether there is one to wait for.
    pub fn end(&mut self, tell: &EventLoopProxy<Told>) -> bool {
        use std::os::windows::io::AsRawHandle;
        let Some(browser) = self.0.take() else {
            return false;
        };
        let tell = tell.clone();
        thread::spawn(move || {
            let process = HANDLE(browser.as_raw_handle());
            unsafe {
                if WaitForSingleObject(process, HANGS_AFTER) != WAIT_OBJECT_0 {
                    let _ = TerminateProcess(process, 1);
                    WaitForSingleObject(process, HANGS_AFTER);
                }
            }
            let _ = tell.send_event(Told::BrowserGone);
        });
        true
    }
}

/// wry's own way, MoveFocus, does nothing for a window that came up behind another one, also once it is in front. This
/// window of wry's hands it on to the page's.
pub fn focus(view: &WebView) {
    let mut around = HWND::default();
    unsafe {
        if view.controller().ParentWindow(&mut around).is_ok() {
            let _ = SetFocus(Some(around));
        }
    }
}

pub fn rest(view: &WebView, seen: bool) {
    // Low on Low does nothing
    let _ = view.set_memory_usage_level(MemoryUsageLevel::Normal);
    if !seen {
        let _ = view.set_memory_usage_level(MemoryUsageLevel::Low);
    }
}

pub fn post(view: &WebView, seen: &Seen, what: &Value) {
    let core = view.webview();
    let mut at = PWSTR::null();
    unsafe {
        if core.Source(&mut at).is_ok() && seen.may_ask(&take_pwstr(at)) {
            let _ = core.PostWebMessageAsJson(&HSTRING::from(what.to_string()));
        }
    }
}
