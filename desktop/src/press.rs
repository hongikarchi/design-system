//! That the person has opened the program and no window has come yet: a file of the settings folder, since the copy that
//! runs may be ending or being changed over for a newer one. The next one answers it then.
use std::{fs, path::PathBuf};

use crate::paths;

fn kept() -> PathBuf {
    paths::data().join("pressed")
}

pub fn waits() -> bool {
    kept().exists()
}

/// Where it cannot be written, the copy that runs is still told.
pub fn keep() {
    let _ = fs::create_dir_all(paths::data());
    let _ = fs::write(kept(), "");
}

pub fn answered() {
    let _ = fs::remove_file(kept());
}
