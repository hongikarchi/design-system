//! Updates of an installed program: Velopack's on Windows, Sparkle's on macOS, the same two the window had before it was
//! in Rust, so that installed copies go on without a gap (docs/adr/ADR-013-one-window-in-rust.md).
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod signed;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "macos")]
pub use mac::Updates;
#[cfg(windows)]
pub use windows::{Updates, puts_in_place, start};

/// How far the looking for a newer version is (`ShellState` in src/lib/program/shell.ts).
#[derive(Clone)]
pub struct State {
    pub name: &'static str,
    /// The version found newer, while it is fetched and once it waits.
    pub available: Option<String>,
    /// When the last look answered.
    pub checked_at: Option<u64>,
}
