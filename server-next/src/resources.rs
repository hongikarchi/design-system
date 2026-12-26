//! Where what the program brings with it lies. Packed (scripts/program/), its page is a folder beside the executable, in
//! a macOS app under Contents/Resources, since only programs may lie beside programs there.

use std::path::PathBuf;
use std::{env, fs};

/// The built page, or nothing when this server does not serve it. DESIGN_SYSTEM_PAGE names one for a trial. The path is
/// the system's own form of it: Windows would else also take `a.js.` for `a.js`.
pub fn page() -> Option<PathBuf> {
    let beside = env::current_exe().ok()?.parent()?.to_owned();
    let packed = if cfg!(target_os = "macos") {
        beside.join("../Resources/page")
    } else {
        beside.join("page")
    };
    let named = || fs::canonicalize(env::var_os("DESIGN_SYSTEM_PAGE")?).ok();
    fs::canonicalize(packed).ok().or_else(named)
}
