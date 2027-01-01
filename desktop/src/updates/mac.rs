//! Sparkle looks at the latest release now and then, fetches a newer version and puts it in place once the program has
//! ended, or when it is told to. What it looks at and the key it trusts are in Info.plist (scripts/program/build-mac.ts).
//! It is loaded from the app's own Frameworks, so that a build needs neither it nor Swift.
use block2::{DynBlock, RcBlock};
use objc2::{
    AnyThread, DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send,
    rc::{Allocated, Retained},
    runtime::{AnyClass, AnyObject},
    sel,
};
use objc2_foundation::{NSBundle, NSObject, NSObjectProtocol, NSOperationQueue, NSString};
use std::{cell::RefCell, env};

use super::State;
use crate::mac;

/// A fetched version, and what puts it in place at once: Sparkle ends this program for it and starts the new one.
type Waiting = (String, RcBlock<dyn Fn()>);

struct Hears {
    waiting: RefCell<Option<Waiting>>,
    changed: Box<dyn Fn()>,
}

define_class!(
    /// Sparkle's SPUUpdaterDelegate, as far as it is needed.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = Hears]
    struct Ears;

    unsafe impl NSObjectProtocol for Ears {}

    impl Ears {
        /// YES: the program says itself that a version waits. It is put in place at the end of the program in any case.
        #[unsafe(method(updater:willInstallUpdateOnQuit:immediateInstallationBlock:))]
        fn fetched(&self, _: &AnyObject, item: &AnyObject, install: &DynBlock<dyn Fn()>) -> bool {
            let version: Retained<NSString> = unsafe { msg_send![item, displayVersionString] };
            *self.ivars().waiting.borrow_mut() = Some((version.to_string(), install.copy()));
            (self.ivars().changed)();
            true
        }

        /// Another list, to try an update without a release. Without one that of Info.plist holds.
        #[unsafe(method_id(feedURLStringForUpdater:))]
        fn feed(&self, _: &AnyObject) -> Option<Retained<NSString>> {
            let trial = env::var("DESIGN_SYSTEM_UPDATES").unwrap_or_default();
            let trial = trial.trim();
            (!trial.is_empty()).then(|| NSString::from_str(trial))
        }
    }
);

pub struct Updates {
    controller: Option<Retained<AnyObject>>,
    /// Sparkle does not hold on to it.
    ears: Retained<Ears>,
}

impl Updates {
    /// On the main thread, once the app has finished launching. `changed` is called when a newer version is here.
    pub fn new(changed: impl Fn() + 'static) -> Updates {
        let here = MainThreadMarker::new().expect("the main thread");
        let ears = Ears::alloc(here).set_ivars(Hears {
            waiting: RefCell::default(),
            changed: Box::new(changed),
        });
        let ears: Retained<Ears> = unsafe { msg_send![super(ears), init] };
        Updates {
            controller: controller(&ears),
            ears,
        }
    }

    /// The version in place.
    pub fn version(&self) -> String {
        NSBundle::mainBundle()
            .objectForInfoDictionaryKey(&NSString::from_str("CFBundleShortVersionString"))
            .and_then(|own| own.downcast::<NSString>().ok())
            .map(|own| own.to_string())
            .unwrap_or_default()
    }

    /// Sparkle says nothing of a newer version before it is fetched: `ask` offers to ask.
    pub fn state(&self) -> State {
        let ready = self.ready();
        State {
            name: if ready.is_some() { "ready" } else { "ask" },
            available: ready,
            checked_at: None,
        }
    }

    /// Asks Sparkle now, which answers in a window of its own.
    pub fn check(&self) {
        if let Some(controller) = &self.controller {
            mac::soon(controller, sel!(checkForUpdates:));
        }
    }

    /// The version that is fetched and waits.
    pub fn ready(&self) -> Option<String> {
        let waiting = self.ears.ivars().waiting.borrow();
        waiting.as_ref().map(|(version, _)| version.clone())
    }

    /// Sparkle ends the program in a moment, puts the fetched version in place and starts it. It hands no arguments on.
    pub fn apply(&self) -> bool {
        let Some((_, install)) = self.ears.ivars().waiting.borrow_mut().take() else {
            return false;
        };
        unsafe { NSOperationQueue::mainQueue().addOperationWithBlock(&install) };
        true
    }
}

fn controller(ears: &Ears) -> Option<Retained<AnyObject>> {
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
        msg_send![new, initWithStartingUpdater: true, updaterDelegate: ears, userDriverDelegate: none]
    }
}
