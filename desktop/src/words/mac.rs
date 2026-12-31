//! Two views over the page's, whose frame makes room for the one above it.
use objc2::{
    DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send, rc::Retained, sel,
};
use objc2_app_kit::{
    NSAutoresizingMaskOptions, NSBezelStyle, NSBox, NSBoxType, NSButton, NSColor, NSTextAlignment,
    NSTextField, NSTitlePosition, NSView, NSWindow,
};
use objc2_foundation::{NSObject, NSObjectProtocol, NSPoint, NSRect, NSSize, NSString};
use tao::{event_loop::EventLoopProxy, platform::macos::WindowExtMacOS, window::Window};
use wry::{WebView, WebViewExtMacOS};

use super::{GROUND, LOST};
use crate::Told;

const BAR: f64 = 34.0;

define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = EventLoopProxy<Told>]
    struct Reader;

    unsafe impl NSObjectProtocol for Reader {}

    impl Reader {
        #[unsafe(method(read:))]
        fn read(&self, _: Option<&NSButton>) {
            let _ = self.ivars().send_event(Told::LossRead);
        }
    }
);

pub struct Words {
    over: Retained<NSBox>,
    text: Retained<NSTextField>,
    above: Retained<NSButton>,
    window: Retained<NSWindow>,
    /// The button does not hold on to it.
    _reader: Retained<Reader>,
}

impl Words {
    pub fn new(window: &Window, tell: EventLoopProxy<Told>) -> Words {
        let here = MainThreadMarker::new().expect("the main thread");
        let window: Retained<NSWindow> =
            unsafe { Retained::retain(window.ns_window().cast()) }.expect("a window");
        let part = |part: u8| f64::from(part) / 255.0;
        let ground = NSColor::colorWithSRGBRed_green_blue_alpha(
            part(GROUND.0),
            part(GROUND.1),
            part(GROUND.2),
            1.0,
        );
        let ink =
            NSColor::colorWithSRGBRed_green_blue_alpha(part(0x55), part(0x55), part(0x55), 1.0);
        let over = NSBox::new(here);
        over.setBoxType(NSBoxType::Custom);
        over.setTitlePosition(NSTitlePosition::NoTitle);
        over.setBorderWidth(0.0);
        over.setContentViewMargins(NSSize::new(0.0, 0.0));
        over.setFillColor(&ground);
        let text = NSTextField::wrappingLabelWithString(&NSString::new(), here);
        text.setAlignment(NSTextAlignment::Center);
        text.setTextColor(Some(&ink));
        over.addSubview(&text);
        over.setHidden(true);

        let reader = Reader::alloc(here).set_ivars(tell);
        let reader: Retained<Reader> = unsafe { msg_send![super(reader), init] };
        let above = unsafe {
            NSButton::buttonWithTitle_target_action(
                &NSString::from_str(LOST),
                Some(&reader),
                Some(sel!(read:)),
                here,
            )
        };
        above.setBezelStyle(NSBezelStyle::SmallSquare);
        above.setHidden(true);
        Words {
            over,
            text,
            above,
            window,
            _reader: reader,
        }
    }

    pub fn say(&self, text: &str) {
        self.text.setStringValue(&NSString::from_str(text));
        self.over.setHidden(false);
        self.place(None);
    }

    pub fn hide(&self) {
        self.over.setHidden(true);
    }

    pub fn warn(&self, shown: bool) {
        self.above.setHidden(!shown);
    }

    /// A view that was just made has taken the place of all that was in the window.
    pub fn on_top(&self, _: &Window) {
        self.place(None);
    }

    pub fn lay_out(&self, _: &Window, view: Option<&WebView>) {
        self.place(view);
    }

    fn place(&self, view: Option<&WebView>) {
        let Some(content) = self.window.contentView() else {
            return;
        };
        for one in [&self.over as &NSView, &self.above as &NSView] {
            content.addSubview(one); // to the top, from wherever it was
            one.setAutoresizingMask(NSAutoresizingMaskOptions::ViewNotSizable);
        }
        let size = content.bounds().size;
        let bar = if self.above.isHidden() { 0.0 } else { BAR };
        let from_top = |top: f64, height: f64| {
            let y = if content.isFlipped() {
                top
            } else {
                size.height - top - height
            };
            NSRect::new(NSPoint::new(0.0, y), NSSize::new(size.width, height))
        };
        let rest = from_top(bar, size.height - bar);
        self.above.setFrame(from_top(0.0, BAR));
        self.over.setFrame(rest);
        let width = (size.width - 40.0).max(0.0);
        self.text.setPreferredMaxLayoutWidth(width);
        let tall = self.text.fittingSize().height;
        self.text.setFrame(NSRect::new(
            NSPoint::new(20.0, (rest.size.height - tall) / 2.0),
            NSSize::new(width, tall),
        ));
        if let Some(view) = view {
            view.webview().setFrame(rest);
        }
    }
}
