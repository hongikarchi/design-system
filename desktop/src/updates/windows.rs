//! Velopack looks at the latest release when asked, fetches a newer version, and puts it in place after this program has
//! ended. A copy that is not installed has no updates.
use std::{
    env, fs,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread,
};
use velopack::{
    UpdateCheck, UpdateManager, VelopackApp, VelopackAsset,
    sources::{AutoSource, GithubSource, UpdateSource},
};

use super::{State, signed::Signed};
use crate::{clock, paths, startup};

const RELEASES: &str = "https://github.com/hongikarchi/design-system";

/// What Velopack does with a start before anything else. Installing, updating and removing call the program with
/// arguments of their own; it then ends here. A fetched version is put in place only when no copy runs: Velopack kills
/// what runs from this folder to do so, the server in the middle of a write too (issue #538).
pub fn start(alone: bool) {
    VelopackApp::build()
        .on_before_uninstall_fast_callback(|_| startup::remove())
        .set_auto_apply_on_startup(alone)
        .run();
}

/// Whether Velopack puts a version in place now. It holds this file for as long, kills what runs from the program's
/// folder, and starts the program afterwards.
pub fn puts_in_place() -> bool {
    let held = paths::root().join("../packages/.velopack_lock");
    held.exists() && fs::File::open(held).is_err()
}

struct Now {
    state: State,
    ready: Option<VelopackAsset>,
}

#[derive(Clone)]
pub struct Updates {
    manager: Option<Arc<UpdateManager>>,
    now: Arc<Mutex<Now>>,
    looks: Arc<AtomicBool>,
    returns: Arc<AtomicBool>,
    changed: Arc<dyn Fn() + Send + Sync>,
}

impl Updates {
    /// `changed` is called, on another thread, with each new state.
    pub fn new(changed: impl Fn() + Send + Sync + 'static) -> Updates {
        // a folder of packages, or an address, to try an update without a release
        let source: Box<dyn UpdateSource> = match env::var("DESIGN_SYSTEM_UPDATES") {
            Ok(trial) if !trial.trim().is_empty() => Box::new(AutoSource::new(trial.trim())),
            _ => Box::new(GithubSource::new(RELEASES, None, false)),
        };
        let manager = UpdateManager::new_boxed(Box::new(Signed::new(source)), None, None).ok();
        let ready = manager
            .as_ref()
            .and_then(UpdateManager::get_update_pending_restart);
        let state = State {
            name: match (&manager, &ready) {
                (None, _) => "unavailable",
                (_, Some(_)) => "ready",
                _ => "idle",
            },
            available: ready.as_ref().map(|one| one.Version.clone()),
            checked_at: None,
        };
        Updates {
            manager: manager.map(Arc::new),
            now: Arc::new(Mutex::new(Now { state, ready })),
            looks: Arc::default(),
            returns: Arc::default(),
            changed: Arc::new(changed),
        }
    }

    /// The version in place; empty in a copy that is not installed.
    pub fn version(&self) -> String {
        self.manager
            .as_ref()
            .map(|manager| manager.get_current_version_as_string())
            .unwrap_or_default()
    }

    pub fn state(&self) -> State {
        self.now.lock().unwrap().state.clone()
    }

    fn set(&self, name: &'static str, available: Option<String>) {
        {
            let state = &mut self.now.lock().unwrap().state;
            (state.name, state.available) = (name, available);
        }
        (self.changed)();
    }

    /// Looks for a newer version and fetches it. A look under way is not started twice.
    pub fn check(&self) {
        let Some(manager) = self.manager.clone() else {
            return;
        };
        if self.looks.swap(true, Ordering::SeqCst) {
            return;
        }
        let own = self.clone();
        thread::spawn(move || {
            // without a connection or a release: asked again on a press or later
            if own.look(&manager).is_err() && own.ready().is_none() {
                own.set("error", None);
            }
            own.looks.store(false, Ordering::SeqCst);
        });
    }

    /// While a fetched version waits, it stays the one to put in place until a newer one is here (issue #576). Velopack
    /// removes the older package only once the newer one is whole.
    fn look(&self, manager: &UpdateManager) -> Result<(), velopack::Error> {
        let waits = self.ready();
        if waits.is_none() {
            self.set("checking", None);
        }
        let found = manager.check_for_updates()?;
        self.now.lock().unwrap().state.checked_at = Some(clock::now());
        let UpdateCheck::UpdateAvailable(newer) = found else {
            if waits.is_none() {
                self.set("current", None);
            }
            return Ok(());
        };
        let version = newer.TargetFullRelease.Version.clone();
        match waits {
            Some(waits) if numbers(&version) <= numbers(&waits) => return Ok(()),
            Some(_) => {}
            None => self.set("downloading", Some(version.clone())),
        }
        manager.download_updates(&newer, None)?;
        self.now.lock().unwrap().ready = Some(newer.TargetFullRelease.clone());
        self.set("ready", Some(version));
        Ok(())
    }

    /// The version that is fetched and waits.
    pub fn ready(&self) -> Option<String> {
        let now = self.now.lock().unwrap();
        now.ready.as_ref().map(|one| one.Version.clone())
    }

    /// Puts the fetched version in place once this program has ended, and starts it with these arguments. Without any
    /// the person waits for it, and sees how far it is.
    pub fn apply_at_end(&self, arguments: &[&str]) -> bool {
        let mut now = self.now.lock().unwrap();
        let (Some(manager), Some(ready)) = (&self.manager, &now.ready) else {
            return false;
        };
        let silent = !arguments.is_empty();
        let asked = manager.wait_exit_then_apply_updates(ready, silent, true, arguments);
        if asked.is_ok() {
            now.ready = None; // asked for once
            self.returns.store(true, Ordering::SeqCst);
        }
        asked.is_ok()
    }

    /// The program starts again after its end, as the fetched version.
    pub fn returns(&self) -> bool {
        self.returns.load(Ordering::SeqCst)
    }
}

fn numbers(version: &str) -> Vec<u64> {
    version
        .split(['.', '-', '+'])
        .map_while(|one| one.parse().ok())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::numbers;

    #[test]
    fn orders_versions_by_their_numbers() {
        assert!(numbers("0.30.0") > numbers("0.9.12"));
        assert!(numbers("1.0.0") > numbers("0.99.99"));
    }
}
