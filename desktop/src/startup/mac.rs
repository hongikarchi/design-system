//! A login item, by SMAppService.
use objc2::{
    msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject},
};
use objc2_foundation::{NSAppleEventManager, NSError};

#[link(name = "ServiceManagement", kind = "framework")]
unsafe extern "C" {}

fn item() -> Option<Retained<AnyObject>> {
    let class = AnyClass::get(c"SMAppService")?;
    unsafe { msg_send![class, mainAppService] }
}

pub fn is_on() -> bool {
    const ENABLED: isize = 1;
    item().is_some_and(|item| {
        let status: isize = unsafe { msg_send![&item, status] };
        status == ENABLED
    })
}

pub fn set(on: bool) -> Result<(), String> {
    let item = item().ok_or("SMAppService")?;
    let done: Result<(), Retained<NSError>> = unsafe {
        if on {
            msg_send![&item, registerAndReturnError: _]
        } else {
            msg_send![&item, unregisterAndReturnError: _]
        }
    };
    done.map_err(|error| error.localizedDescription().to_string())
}

/// Whether the system started this copy as the person signed in. Asked while the app finishes launching.
pub fn by_the_system() -> bool {
    const OPEN: u32 = u32::from_be_bytes(*b"oapp");
    const DATA: u32 = u32::from_be_bytes(*b"prdt");
    const AT_LOGIN: u32 = u32::from_be_bytes(*b"lgit");
    let Some(event) = NSAppleEventManager::sharedAppleEventManager().currentAppleEvent() else {
        return false;
    };
    unsafe {
        let id: u32 = msg_send![&event, eventID];
        let data: Option<Retained<AnyObject>> = msg_send![&event, paramDescriptorForKeyword: DATA];
        id == OPEN
            && data.is_some_and(|data| {
                let how: u32 = msg_send![&data, enumCodeValue];
                how == AT_LOGIN
            })
    }
}
