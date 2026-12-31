//! Updates of an installed program: Velopack's on Windows, Sparkle's on macOS, the same two the window had before it was
//! in Rust, so that installed copies go on without a gap (docs/adr/ADR-013-one-window-in-rust.md).
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "macos")]
pub use mac::Updates;
#[cfg(windows)]
pub use windows::{Updates, puts_in_place, start};
