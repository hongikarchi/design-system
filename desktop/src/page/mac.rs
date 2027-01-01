//! What only WKWebView has: it takes messages from every frame, saves nothing by itself, and tidies its memory without
//! being told.
use objc2::{
    DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send, rc::Retained,
    runtime::ProtocolObject,
};
use objc2_app_kit::NSTitlebarSeparatorStyle;
use objc2_foundation::{
    NSDistributedNotificationCenter, NSObject, NSObjectProtocol, NSString, ns_string,
};
use objc2_web_kit::{WKScriptMessage, WKScriptMessageHandler, WKUserContentController};
use serde_json::Value;
use std::{cell::RefCell, path::PathBuf, rc::Rc};
use tao::{event_loop::EventLoopProxy, window::Window};
use wry::{
    PageLoadEvent, PermissionResponse, WebView, WebViewBuilder, WebViewBuilderExtDarwin,
    WebViewExtMacOS,
};

use super::Seen;
use crate::Told;

struct Hears {
    seen: Rc<Seen>,
    tell: EventLoopProxy<Told>,
}

define_class!(
    /// Hears what the page sends to `webkit.messageHandlers.shell`. wry's own handler does not say which frame spoke.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = Hears]
    struct Ears;

    unsafe impl NSObjectProtocol for Ears {}

    unsafe impl WKScriptMessageHandler for Ears {
        #[unsafe(method(userContentController:didReceiveScriptMessage:))]
        fn heard(&self, _: &WKUserContentController, said: &WKScriptMessage) {
            let frame = unsafe { said.frameInfo() };
            let address = unsafe { frame.request() }
                .URL()
                .and_then(|address| address.absoluteString());
            let (Some(address), Ok(body)) =
                (address, unsafe { said.body() }.downcast::<NSString>())
            else {
                return;
            };
            if unsafe { frame.isMainFrame() } && self.ivars().seen.may_ask(&address.to_string()) {
                let _ = self.ivars().tell.send_event(Told::Page(body.to_string()));
            }
        }
    }
);

pub struct Engine;

pub fn is_there() -> Result<(), String> {
    Ok(())
}

pub fn make(
    builder: WebViewBuilder,
    window: &Window,
    seen: &Rc<Seen>,
    tell: &EventLoopProxy<Told>,
    number: u64,
) -> wry::Result<(WebView, Engine)> {
    let died = tell.clone();
    let loads = tell.clone();
    let saved = Rc::new(RefCell::new(PathBuf::new()));
    let saves = saved.clone();
    let view = builder
        .with_on_page_load_handler(move |event, _| {
            let _ = loads.send_event(match event {
                PageLoadEvent::Started => Told::Loads(number),
                PageLoadEvent::Finished => Told::Loaded(number, true),
            });
        })
        .with_on_web_content_process_terminate_handler(move || {
            let _ = died.send_event(Told::Died(number));
        })
        .with_permission_handler(|_| PermissionResponse::Deny)
        // into 다운로드, under a name that is free
        .with_download_started_handler(move |_, to| {
            *saves.borrow_mut() = to.clone();
            true
        })
        .with_download_completed_handler(move |_, _, well| {
            if well {
                show_saved(&saved.borrow());
            }
        })
        .build(window)?;
    // wry takes away the line under the title bar
    view.ns_window()
        .setTitlebarSeparatorStyle(NSTitlebarSeparatorStyle::Automatic);
    if let Some(here) = MainThreadMarker::new() {
        let ears = Ears::alloc(here).set_ivars(Hears {
            seen: seen.clone(),
            tell: tell.clone(),
        });
        let ears: Retained<Ears> = unsafe { msg_send![super(ears), init] };
        unsafe {
            view.manager()
                .addScriptMessageHandler_name(ProtocolObject::from_ref(&*ears), ns_string!("shell"))
        };
    }
    let _ = view.zoom(seen.zoom.get());
    Ok((view, Engine))
}

/// The folder 다운로드 in the Dock jumps once, as for any program that saves there.
fn show_saved(file: &std::path::Path) {
    let file = NSString::from_str(&file.to_string_lossy());
    unsafe {
        NSDistributedNotificationCenter::defaultCenter()
            .postNotificationName_object(ns_string!("com.apple.DownloadFileFinished"), Some(&file))
    };
}

impl Engine {
    /// WebKit's process ends with its view, and another one may start beside it.
    pub fn end(&mut self, _: &EventLoopProxy<Told>) -> bool {
        false
    }
}

pub fn focus(view: &WebView) {
    let _ = view.focus();
}

/// WebKit does so by itself once the window is hidden, and has no call for it.
pub fn rest(_: &WebView, _: bool) {}

pub fn post(view: &WebView, seen: &Seen, what: &Value) {
    if view.url().is_ok_and(|at| seen.may_ask(&at)) {
        // JSON is JavaScript
        let _ = view.evaluate_script(&format!(
            "window.dispatchEvent(new MessageEvent('shell', {{ data: {what} }}))"
        ));
    }
}
