//! macOS itself starts no second copy of an app (LSMultipleInstancesProhibited); its executable started from a terminal
//! is one, such as with `--quit`. The first copy holds a lock in the settings folder and hears the others on a socket
//! in the person's own temporary folder.
use std::{
    env,
    fs::{self, File},
    hash::{DefaultHasher, Hash, Hasher},
    io::{Read, Write},
    os::unix::net::{UnixListener, UnixStream},
    path::PathBuf,
    sync::OnceLock,
    thread,
    time::{Duration, Instant},
};

use super::Ask;
use crate::paths;

static HELD: OnceLock<File> = OnceLock::new();

/// Short: the system takes no longer path for a socket than 103 bytes.
fn socket() -> PathBuf {
    let mut name = DefaultHasher::new();
    paths::data().hash(&mut name);
    env::temp_dir().join(format!("design-system-{:x}", name.finish()))
}

/// Whether this is the only copy; it then stays so until this process ends. Waits this long for one that is ending.
pub fn first(wait: Duration) -> bool {
    let _ = fs::create_dir_all(paths::data());
    let Ok(lock) = File::create(paths::data().join("running")) else {
        return true;
    };
    let end = Instant::now() + wait;
    while lock.try_lock().is_err() {
        if Instant::now() >= end {
            return false;
        }
        thread::sleep(Duration::from_millis(50));
    }
    let _ = HELD.set(lock);
    true
}

/// Tells the copy that runs.
pub fn tell(ask: Ask) {
    if let Ok(mut to) = UnixStream::connect(socket()) {
        let _ = to.write_all(match ask {
            Ask::Show => b"s",
            Ask::Quit => b"q",
        });
    }
}

/// Hears what later starts ask, on a thread of its own.
pub fn listen(told: impl Fn(Ask) + Send + 'static) {
    let _ = fs::remove_file(socket()); // of a copy that was killed
    let Ok(ears) = UnixListener::bind(socket()) else {
        return;
    };
    thread::spawn(move || {
        for mut from in ears.incoming().flatten() {
            let mut said = [0];
            let _ = from.set_read_timeout(Some(Duration::from_secs(1)));
            match from.read_exact(&mut said).map(|()| said[0]) {
                Ok(b's') => told(Ask::Show),
                Ok(b'q') => told(Ask::Quit),
                _ => {}
            }
        }
    });
}
