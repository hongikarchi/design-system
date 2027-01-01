//! What the program does while nobody uses it: it updates itself, and lets go of a page that was closed long ago
//! (docs/SPEC.md, "Installing and running").
use std::time::{Duration, Instant};

use super::{Program, Told, Way, seconds};

/// How many seconds without a call make the program unused. A session that works calls again within them: of 8,094
/// pauses between two calls of one turn, measured on issue #576, 51 were longer. And a preview is held as long
/// (server/src/write/writes.rs), so none that can still be written is lost.
fn quiet_for() -> u64 {
    seconds("DESIGN_SYSTEM_QUIET", 600)
}

/// How long after the window was closed what draws its page is ended (issue #612).
fn drawn_for() -> u64 {
    seconds("DESIGN_SYSTEM_ENGINE_OFF", 1800)
}

/// How often it is looked at.
pub fn every() -> Duration {
    Duration::from_secs(quiet_for().min(drawn_for()).clamp(1, 60))
}

impl Program {
    pub fn while_unused(&mut self) {
        if self.way != Way::Runs {
            return;
        }
        if self.server.is_none() && self.insists {
            return self.start_server();
        }
        if self.may_update() {
            self.way = Way::Asks;
            self.ask("/api/v1/quiet", |answer| {
                Told::Quiet(answer.is_some_and(|answer| {
                    answer["seconds"].as_u64() >= Some(quiet_for()) && answer["undo"] == 0
                }))
            });
        } else {
            self.while_closed();
        }
    }

    fn while_closed(&mut self) {
        if self.may_let_go() {
            self.page.ask_answer();
        }
    }

    /// A page kept for a window that was closed a while ago. Whether it holds something, the page's own part knows.
    fn may_let_go(&self) -> bool {
        self.way == Way::Runs
            && self
                .closed_at
                .is_some_and(|at| at.elapsed().as_secs() >= drawn_for())
    }

    pub fn let_go(&mut self, number: u64) {
        if self.page.answers(number) && self.may_let_go() {
            self.rests_again = None;
            self.page.let_go();
        }
    }

    /// Whether the program may update itself as far as the window knows: a fetched version it has not tried yet, only
    /// the icon shown, nothing unsaved.
    fn may_update(&self) -> bool {
        self.updates
            .ready()
            .is_some_and(|ready| self.settings.get("Tried") != ready.as_str())
            && self.settings.get("Unsaved") == false
            && self.page.is_free()
            && !self.window.is_visible()
            && !self.tray.is_open()
    }

    /// The server was asked last, right before it ends; it finishes a call that comes in then.
    pub fn asked_quiet(&mut self, is: bool) {
        if self.way != Way::Asks {
            return;
        }
        self.way = Way::Runs;
        if is
            && self.may_update()
            && let Some(server) = &mut self.server
        {
            self.way = Way::Stops;
            self.serves = false;
            server.stop();
        } else {
            // agents may work on for hours, and the page is let go of meanwhile
            self.while_closed();
        }
    }

    /// What comes of itself on the way to an end.
    pub fn on_the_way(&mut self, now: Instant) {
        match self.way {
            Way::Between(end) if end <= now => {
                self.way = Way::Goes;
                self.tray.set_shown(false);
                // a press on the icon that is still on its way comes first
                let _ = self.tell.send_event(Told::Go);
            }
            // Sparkle did not end the program
            Way::Changes(end) if end <= now => self.stays(),
            _ => {}
        }
    }

    /// Whether the program ends now, for the fetched version. A person who opened the window meanwhile keeps it.
    pub fn go(&mut self) -> bool {
        if self.way != Way::Goes {
            return false;
        }
        if self.may_update() && self.ends_for_update() {
            return cfg!(windows);
        }
        self.stays();
        false
    }

    /// Each version is tried once: one that fails is not tried again and again.
    fn ends_for_update(&mut self) -> bool {
        let page = self.page.at();
        self.settings.set("UpdatedAt", ());
        if !self.settings.set("Tried", self.updates.ready()) {
            return false;
        }
        #[cfg(windows)]
        {
            let ends = self.updates.apply_at_end(&["--background", &page]);
            if ends {
                self.vanish();
            }
            ends
        }
        #[cfg(target_os = "macos")]
        {
            let kept = self.settings.set("Returns", page)
                && self.settings.set("ReturnsAt", crate::clock::now());
            let ends = kept && self.updates.apply();
            if ends {
                self.way = sparkle_ends_by();
            }
            ends
        }
    }
}

/// Sparkle ends the program within seconds, or something went wrong.
#[cfg(target_os = "macos")]
pub fn sparkle_ends_by() -> Way {
    Way::Changes(Instant::now() + Duration::from_secs(60))
}

/// Sparkle hands no arguments on to the version it starts: what they would say was kept for it. A start long after was
/// the person's.
#[cfg(target_os = "macos")]
pub fn returned(
    settings: &mut crate::settings::Settings,
    version: &str,
    asked: crate::Asked,
) -> crate::Asked {
    const WITHIN: u64 = 3 * 60 * 1000;
    let Some(page) = settings.get("Returns").as_str().map(str::to_owned) else {
        return asked;
    };
    let at = settings.get("ReturnsAt").as_u64().unwrap_or_default();
    settings.set("Returns", ());
    if settings.get("Tried") != version || crate::clock::now().saturating_sub(at) > WITHIN {
        return asked;
    }
    crate::Asked {
        background: true,
        page: Some(page),
        ..asked
    }
}
