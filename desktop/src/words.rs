//! What the window itself says: over its page while there is none, and above it when something was lost.
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "macos")]
pub use mac::Words;
#[cfg(windows)]
pub use windows::Words;

/// The ground of the window, and of a page that is not drawn yet.
pub const GROUND: (u8, u8, u8, u8) = (0xfa, 0xfa, 0xf8, 0xff);
const LOST: &str = "화면이 멈춰서 다시 열었습니다. 저장하지 않은 내용은 사라졌습니다.  [닫기]";
