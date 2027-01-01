//! What AppKit runs in a loop of its own, or ends the program with. tao waits for its own callback to return, so none of
//! it may start inside one: it is asked for, and begins right after.
use objc2::{
    MainThreadMarker, msg_send,
    rc::Retained,
    runtime::{AnyObject, Sel},
    sel,
};
use objc2_app_kit::{NSAlert, NSApplication, NSWindow};
use objc2_foundation::NSString;
use tao::{platform::macos::WindowExtMacOS, window::Window};

/// Sends it this message, with nothing, right after.
pub fn soon(to: &AnyObject, what: Sel) {
    let none: Option<&AnyObject> = None;
    let () = unsafe { msg_send![to, performSelector: what, withObject: none, afterDelay: 0.0_f64] };
}

/// Ends the program in order, as 끝내기 of any app does.
pub fn terminate() {
    if let Some(here) = MainThreadMarker::new() {
        soon(&NSApplication::sharedApplication(here), sel!(terminate:));
    }
}

fn alert(title: &str, text: &str) -> Option<Retained<NSAlert>> {
    let alert = NSAlert::new(MainThreadMarker::new()?);
    alert.setMessageText(&NSString::from_str(title));
    alert.setInformativeText(&NSString::from_str(text));
    alert.addButtonWithTitle(&NSString::from_str("확인"));
    Some(alert)
}

/// A notice of its own.
pub fn notify(title: &str, text: &str) {
    if let Some(alert) = alert(title, text) {
        soon(&alert, sel!(runModal));
    }
}

/// A notice over the window; `read` is called once it is put away.
pub fn notify_over(window: &Window, title: &str, text: &str, read: impl Fn() + 'static) {
    let Some(alert) = alert(title, text) else {
        return;
    };
    // 끝내기 ends the program with it open too
    alert
        .window()
        .setPreventsApplicationTerminationWhenModal(false);
    let window = unsafe { &*window.ns_window().cast::<NSWindow>() };
    let read = block2::RcBlock::new(move |_| read());
    alert.beginSheetModalForWindow_completionHandler(window, Some(&read));
}
