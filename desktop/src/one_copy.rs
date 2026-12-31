//! One copy per settings folder on Windows; a second start brings the first one's window forward, or ends it. The names
//! are those of the window before it was in Rust, so that a copy of either kind finds the other. (On macOS the system
//! sees to it: LSMultipleInstancesProhibited.)
use std::thread;
use windows::{
    Win32::{
        Foundation::{CloseHandle, HANDLE, WAIT_ABANDONED, WAIT_OBJECT_0},
        System::Threading::{
            CreateEventW, CreateMutexW, EVENT_MODIFY_STATE, INFINITE, OpenEventW, SetEvent,
            WaitForSingleObject,
        },
        UI::WindowsAndMessaging::{ASFW_ANY, AllowSetForegroundWindow},
    },
    core::HSTRING,
};

use crate::paths;

pub enum Ask {
    Show,
    Quit,
}

fn name(end: &str) -> HSTRING {
    let data = paths::data().to_string_lossy().to_lowercase();
    format!(
        "Local\\DesignSystem.{}{end}",
        net_hash(&data).unsigned_abs()
    )
    .into()
}

/// What .NET Framework's `string.GetHashCode` gives in a 64-bit program.
pub fn net_hash(text: &str) -> i32 {
    let mut hashes = [5381_i32; 2];
    for (at, unit) in text.encode_utf16().enumerate() {
        let hash = &mut hashes[at % 2];
        *hash = (hash.wrapping_shl(5).wrapping_add(*hash)) ^ i32::from(unit);
    }
    hashes[0].wrapping_add(hashes[1].wrapping_mul(1_566_083_941))
}

/// Whether this is the only copy; it then stays so until this process ends. Waits this long for one that is ending.
pub fn first(wait: u32) -> bool {
    unsafe {
        let Ok(mutex) = CreateMutexW(None, false, &name("")) else {
            return true;
        };
        // the copy before ended for an update, or was killed: abandoned
        let held = WaitForSingleObject(mutex, wait);
        held == WAIT_OBJECT_0 || held == WAIT_ABANDONED
    }
}

/// Tells the copy that runs.
pub fn tell(ask: Ask) {
    let end = match ask {
        Ask::Show => ".Show",
        Ask::Quit => ".Quit",
    };
    unsafe {
        // Windows lets only what the person has just opened take the keyboard: that is this start, which passes it on
        // (issue #578)
        let _ = AllowSetForegroundWindow(ASFW_ANY);
        if let Ok(signal) = OpenEventW(EVENT_MODIFY_STATE, false, &name(end)) {
            let _ = SetEvent(signal);
            let _ = CloseHandle(signal);
        }
    }
}

/// Hears what later starts ask, each on a thread of its own.
pub fn listen(told: impl Fn(Ask) + Clone + Send + 'static) {
    for (end, ask) in [
        (".Show", (|| Ask::Show) as fn() -> Ask),
        (".Quit", || Ask::Quit),
    ] {
        let Ok(signal) = (unsafe { CreateEventW(None, false, false, &name(end)) }) else {
            continue;
        };
        let (signal, told) = (signal.0 as usize, told.clone());
        thread::spawn(move || {
            while unsafe { WaitForSingleObject(HANDLE(signal as *mut _), INFINITE) }
                == WAIT_OBJECT_0
            {
                told(ask());
            }
        });
    }
}

#[cfg(test)]
mod tests {
    /// As Windows PowerShell 5.1 says it.
    #[test]
    fn hashes_as_the_window_before_did() {
        assert_eq!(super::net_hash("abc"), 1_099_313_834);
        assert_eq!(
            super::net_hash(r"c:\users\x\appdata\local\design-system"),
            -1_311_906_967
        );
    }
}
