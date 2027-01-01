//! An entry of the person's own Run key, under the name it had before the window was in Rust. Removing the program removes
//! it.
use windows::{
    Win32::System::Registry::{HKEY_CURRENT_USER, REG_SZ, RegDeleteKeyValueW, RegSetKeyValueW},
    core::{HSTRING, w},
};

use crate::{one_copy::net_hash, paths};

const RUN: windows::core::PCWSTR = w!(r"Software\Microsoft\Windows\CurrentVersion\Run");

/// One entry per settings folder, so that a trial with its own leaves the person's alone.
fn name() -> HSTRING {
    let (own, usual) = (paths::data(), paths::default_data());
    let own = own.to_string_lossy().to_lowercase();
    if own == usual.to_string_lossy().to_lowercase() {
        "DesignSystem".into()
    } else {
        format!("DesignSystem-{}", net_hash(&own).unsigned_abs()).into()
    }
}

/// Writes the entry as the setting says, for the program as it is started now.
pub fn apply(on: bool) -> Result<(), String> {
    if !on {
        remove();
        return Ok(());
    }
    let line = HSTRING::from(format!("\"{}\" --background", paths::launcher().display()));
    let size = (line.len() + 1) * 2;
    let written = unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            RUN,
            &name(),
            REG_SZ.0,
            Some(line.as_ptr().cast()),
            size as u32,
        )
    };
    written.ok().map_err(|error| error.message())
}

pub fn remove() {
    let _ = unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, RUN, &name()) };
}
