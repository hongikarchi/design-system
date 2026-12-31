//! Sparkle looks at the latest release now and then, fetches a newer version and puts it in place once the program has
//! ended. What it looks at and the key it trusts are in Info.plist (scripts/program/build-mac.ts). It is loaded from the
//! app's own Frameworks, so that a build needs neither it nor Swift.
use objc2::{
    AnyThread, MainThreadMarker, msg_send,
    rc::{Allocated, Retained},
    runtime::{AnyClass, AnyObject},
};
use objc2_foundation::{NSBundle, NSString};

pub struct Updates(Option<Retained<AnyObject>>);

impl Updates {
    /// On the main thread, once the app has finished launching.
    pub fn new(_: impl Fn() + Send + Sync + 'static) -> Updates {
        Updates(controller())
    }

    /// The version in place.
    pub fn version(&self) -> String {
        let key = NSString::from_str("CFBundleShortVersionString");
        NSBundle::mainBundle()
            .objectForInfoDictionaryKey(&key)
            .and_then(|own| own.downcast::<NSString>().ok())
            .map(|own| own.to_string())
            .unwrap_or_default()
    }

    /// Asks Sparkle now, which answers in a window of its own.
    pub fn check(&self) {
        if let Some(controller) = &self.0 {
            let none: Option<&AnyObject> = None;
            let () = unsafe { msg_send![controller, checkForUpdates: none] };
        }
    }

    /// Sparkle says nothing of a fetched version before it is asked, and needs nobody to put it in place.
    pub fn ready(&self) -> Option<String> {
        None
    }

    pub fn apply_at_end(&self, _: &[&str]) -> bool {
        false
    }
}

fn controller() -> Option<Retained<AnyObject>> {
    MainThreadMarker::new()?;
    let folder = NSBundle::mainBundle()
        .privateFrameworksPath()?
        .stringByAppendingPathComponent(&NSString::from_str("Sparkle.framework"));
    let sparkle = NSBundle::initWithPath(NSBundle::alloc(), &folder)?;
    if !unsafe { sparkle.load() } {
        eprintln!("Sparkle was not loaded: this copy is not updated");
        return None;
    }
    let class = AnyClass::get(c"SPUStandardUpdaterController")?;
    let none: Option<&AnyObject> = None;
    unsafe {
        let new: Allocated<AnyObject> = msg_send![class, alloc];
        msg_send![new, initWithStartingUpdater: true, updaterDelegate: none, userDriverDelegate: none]
    }
}
