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

use crate::{paths, startup};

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

pub struct Updates {
    manager: Option<Arc<UpdateManager>>,
    ready: Arc<Mutex<Option<VelopackAsset>>>,
    looks: Arc<AtomicBool>,
    changed: Arc<dyn Fn() + Send + Sync>,
}

impl Updates {
    /// `changed` is called, on another thread, once a newer version is here.
    pub fn new(changed: impl Fn() + Send + Sync + 'static) -> Updates {
        // a folder of packages, or an address, to try an update without a release
        let source: Box<dyn UpdateSource> = match env::var("DESIGN_SYSTEM_UPDATES") {
            Ok(trial) if !trial.trim().is_empty() => Box::new(AutoSource::new(trial.trim())),
            _ => Box::new(GithubSource::new(RELEASES, None, false)),
        };
        let manager = UpdateManager::new_boxed(source, None, None).ok();
        let ready = manager
            .as_ref()
            .and_then(UpdateManager::get_update_pending_restart);
        Updates {
            manager: manager.map(Arc::new),
            ready: Arc::new(Mutex::new(ready)),
            looks: Arc::default(),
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

    /// Looks for a newer version and fetches it, also while a fetched one waits, whose place it then takes. Velopack
    /// removes the older package only once the newer one is whole. A look under way is not started twice.
    pub fn check(&self) {
        let Some(manager) = self.manager.clone() else {
            return;
        };
        if self.looks.swap(true, Ordering::SeqCst) {
            return;
        }
        let (ready, looks, changed) =
            (self.ready.clone(), self.looks.clone(), self.changed.clone());
        thread::spawn(move || {
            // without a connection or a release: asked again later
            if let Ok(UpdateCheck::UpdateAvailable(newer)) = manager.check_for_updates()
                && manager.download_updates(&newer, None).is_ok()
            {
                *ready.lock().unwrap() = Some(newer.TargetFullRelease.clone());
            }
            looks.store(false, Ordering::SeqCst);
            changed();
        });
    }

    /// The version that is fetched and waits.
    pub fn ready(&self) -> Option<String> {
        self.ready
            .lock()
            .unwrap()
            .as_ref()
            .map(|one| one.Version.clone())
    }

    /// Puts the fetched version in place once this program has ended, and starts it with these arguments.
    pub fn apply_at_end(&self, arguments: &[&str]) -> bool {
        let (Some(manager), Some(ready)) = (&self.manager, self.ready.lock().unwrap().take())
        else {
            return false;
        };
        manager
            .wait_exit_then_apply_updates(&ready, true, true, arguments)
            .is_ok()
    }
}
