//! One copy per settings folder; a second start brings the first one's window forward, or ends it.
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "macos")]
pub use mac::{first, listen, tell};
#[cfg(windows)]
pub use windows::{first, listen, net_hash, release, tell};

pub enum Ask {
    Show,
    Quit,
}
