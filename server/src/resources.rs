//! Where what the program brings with it lies. Packed (scripts/program/), its page and its preset are folders beside
//! the executable, in a macOS app under Contents/Resources, since only programs may lie beside programs there.

use crate::js::path::resolve;
use std::path::PathBuf;
use std::{env, fs};

/// Where a folder of the packed program lies.
fn beside(name: &str) -> Option<PathBuf> {
    let beside = env::current_exe().ok()?.parent()?.to_owned();
    Some(if cfg!(target_os = "macos") {
        beside.join("../Resources").join(name)
    } else {
        beside.join(name)
    })
}

/// The preset's folder: a git repository, from which an older version's values are read too (project/git.rs).
/// DESIGN_SYSTEM_PRESET names one for a trial.
pub fn preset() -> String {
    let packed = beside("preset").unwrap_or_default();
    let named = env::var_os("DESIGN_SYSTEM_PRESET").filter(|_| !packed.is_dir());
    let folder = named.map_or(packed, PathBuf::from);
    resolve("", &folder.to_string_lossy())
}

/// The built page, or nothing when this server does not serve it. DESIGN_SYSTEM_PAGE names one for a trial. The path is
/// the system's own form of it: Windows would else also take `a.js.` for `a.js`.
pub fn page() -> Option<PathBuf> {
    let named = || fs::canonicalize(env::var_os("DESIGN_SYSTEM_PAGE")?).ok();
    fs::canonicalize(beside("page")?).ok().or_else(named)
}
