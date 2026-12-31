//! Where the window stands and how large it is, also the next time.
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "macos")]
pub use mac::Place;
#[cfg(windows)]
pub use windows::Place;

/// The first size, in the page's own pixels, and what it leaves free of the screen.
const FIRST: (f64, f64) = (1480.0, 940.0);
const FREE: f64 = 40.0;
