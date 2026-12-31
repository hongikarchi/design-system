//! Where the program and the person's settings lie. Installing, updating and removing leave the settings alone.
use std::{env, path::PathBuf};

pub const TITLE: &str = "Design System";

/// The folder of this executable: in an installation on Windows the one an update replaces.
pub fn root() -> PathBuf {
    let own = env::current_exe().unwrap_or_default();
    own.parent().map(PathBuf::from).unwrap_or_default()
}

pub fn server() -> PathBuf {
    if cfg!(windows) {
        root().join("program").join("design-system-server.exe")
    } else {
        root().join("design-system-server")
    }
}

pub fn default_data() -> PathBuf {
    let from = |name: &str| PathBuf::from(env::var_os(name).unwrap_or_default());
    if cfg!(windows) {
        from("LOCALAPPDATA").join("design-system")
    } else {
        from("HOME").join("Library/Application Support/design-system")
    }
}

/// The settings folder, which the server uses too (server/src/main.rs).
pub fn data() -> PathBuf {
    match env::var_os("DESIGN_SYSTEM_DATA").filter(|own| !own.is_empty()) {
        Some(own) => std::path::absolute(&own).unwrap_or_else(|_| own.into()),
        None => default_data(),
    }
}

/// What starts the program: in an installation the launcher beside its folder, which an update leaves where it is.
#[cfg(windows)]
pub fn launcher() -> PathBuf {
    let beside = root().parent().map(|above| above.join("Design System.exe"));
    beside
        .filter(|one| one.is_file())
        .unwrap_or_else(|| env::current_exe().unwrap_or_default())
}
