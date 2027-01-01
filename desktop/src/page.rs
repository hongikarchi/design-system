//! The server's page in the system's own browser view. It is let go of while nobody looks, and made again when it is
//! wanted or has died.
#[cfg(target_os = "macos")]
#[path = "page/mac.rs"]
mod engine;
#[cfg(windows)]
#[path = "page/windows.rs"]
mod engine;

use serde_json::Value;
use std::{
    cell::{Cell, RefCell},
    env,
    rc::Rc,
    time::{Duration, Instant},
};
use tao::{event_loop::EventLoopProxy, window::Window};
use wry::{NewWindowResponse, WebContext, WebView, WebViewBuilder};

use crate::{
    Told,
    paths::{self, TITLE},
    seconds,
    words::{GROUND, Words},
};

const RESTARTS_AT_MOST: u32 = 3;
const DIES_AGAIN_WITHIN: Duration = Duration::from_secs(60);
/// A page that never says that it is drawn is shown all the same.
const UNDRAWN: Duration = Duration::from_secs(3);
/// One that does not even load by then does not open. Only macOS says nothing of it before.
const UNLOADED: Duration = Duration::from_secs(30);

/// What the browser view tells while it runs, and what still holds when it has died.
struct Seen {
    /// The server's address.
    origin: RefCell<Option<String>>,
    /// The address of the pages 화면 비교 compares, which show in frames only.
    pages: RefCell<Option<String>>,
    /// One of them came since the page was read.
    compares: Cell<bool>,
    /// The page of the program that shows, or shows next, from its `/`.
    page: RefCell<String>,
    /// How large the person has the page.
    zoom: Cell<f64>,
}

impl Seen {
    fn is_own(&self, address: &str) -> bool {
        self.origin
            .borrow()
            .as_deref()
            .is_some_and(|origin| is_of(origin, address))
    }

    /// Whether a frame in the window may go to this address.
    fn frame_may_show(&self, address: &str) -> bool {
        let pages = self.pages.borrow();
        let compared = pages.as_deref().is_some_and(|pages| is_of(pages, address));
        if compared {
            self.compares.set(true);
        }
        compared || self.is_own(address)
    }

    /// Whether the window may go to this address, and whether it opens outside instead. macOS asks for frames too and
    /// does not say so: there nothing opens outside once pages were compared, until the page is read again.
    fn goes(&self, address: &str) -> (bool, bool) {
        if cfg!(windows) {
            let own = self.is_own(address);
            return (own, !own);
        }
        let may = self.frame_may_show(address);
        (may, !may && !self.compares.get())
    }

    /// Whether what stands at this address may ask the window for something: the program's own page, and not a page of
    /// a project that the server shows beside it.
    fn may_ask(&self, address: &str) -> bool {
        let origin = self.origin.borrow();
        origin.as_deref().is_some_and(|origin| {
            is_of(origin, address) && !address[origin.len()..].starts_with("/api/v1/pages/")
        })
    }
}

fn is_of(origin: &str, address: &str) -> bool {
    address
        .strip_prefix(origin)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
}

pub struct Page {
    context: WebContext,
    view: Option<(WebView, engine::Engine)>,
    /// Which view it is: what an earlier one still says is not heard.
    number: u64,
    /// The browser let go of last is still ending, and has the folder.
    ending: bool,
    seen: Rc<Seen>,
    words: Words,
    /// The words are over the page.
    covered: bool,
    pub undrawn: Option<Instant>,
    /// The page is there, and has said what it holds.
    there: bool,
    told: bool,
    /// It holds something unsaved that ends with it: text, choices, an open dialog.
    holds: bool,
    /// It holds changed values, which are still there after it.
    changed: bool,
    /// How often it has died, each time soon after the time before.
    deaths: u32,
    died_at: Option<Instant>,
    /// It died too often: it is made again only when the person opens the window again.
    gave_up: bool,
    /// Something unsaved went with a page that died, and the person has not been told yet.
    lost: bool,
    /// Changed values were kept by a page that died: whether they are still there, the next page says.
    changes_at_death: bool,
    settings_asked: bool,
    asked_at: Option<Instant>,
    tell: EventLoopProxy<Told>,
}

impl Page {
    pub fn new(page: String, window: &Window, tell: EventLoopProxy<Told>) -> Page {
        Page {
            // the folder of the window before this one: what the page keeps in the browser stays
            context: WebContext::new(Some(paths::data().join("webview"))),
            view: None,
            number: 0,
            ending: false,
            seen: Rc::new(Seen {
                origin: RefCell::default(),
                pages: RefCell::default(),
                compares: Cell::new(false),
                page: RefCell::new(page),
                zoom: Cell::new(1.0),
            }),
            words: Words::new(window, tell.clone()),
            covered: false,
            undrawn: None,
            there: false,
            told: false,
            holds: false,
            changed: false,
            deaths: 0,
            died_at: None,
            gave_up: false,
            lost: false,
            changes_at_death: false,
            settings_asked: false,
            asked_at: None,
            tell,
        }
    }

    /// The window is seen: makes the page where there is none.
    pub fn open(&mut self, window: &Window) {
        if let Some((view, _)) = &self.view {
            let _ = view.set_visible(true);
            return;
        }
        self.gave_up = false;
        self.say(&format!("{TITLE}을 여는 중입니다…"));
        // one that is ending has the folder; it says when it is gone
        while self.view.is_none() && !self.ending && !self.gave_up {
            if let Err(why) = engine::is_there() {
                return self.say(&format!("{TITLE}을 열지 못했습니다.\n{why}"));
            }
            self.number += 1;
            match self.make(window) {
                Ok(view) => self.view = Some(view),
                Err(_) => self.died(), // it died as it was made
            }
        }
        self.words.on_top(window);
        self.load();
    }

    fn make(&mut self, window: &Window) -> wry::Result<(WebView, engine::Engine)> {
        let tell = |told: fn(String) -> Told| {
            let tell = self.tell.clone();
            move |what: String| drop(tell.send_event(told(what)))
        };
        let (seen, outside) = (self.seen.clone(), tell(Told::Outside));
        let opens = tell(Told::Outside);
        let builder = WebViewBuilder::new_with_web_context(&mut self.context)
            .with_background_color(GROUND)
            .with_focused(false)
            .with_hotkeys_zoom(true)
            .with_devtools(env::var("DESIGN_SYSTEM_DEVTOOLS").is_ok_and(|own| own == "1"))
            .with_navigation_handler(move |to| {
                let (may, opens) = seen.goes(&to);
                if opens {
                    outside(to);
                }
                may
            })
            .with_new_window_req_handler(move |to, _| {
                opens(to);
                NewWindowResponse::Deny
            });
        engine::make(builder, window, &self.seen, &self.tell, self.number)
    }

    /// The server is here, at this address. A page that runs reads everything again by itself, and keeps what was typed
    /// in it (issue #619).
    pub fn server_ready(&mut self, origin: String, pages: Option<String>, window: &Window) {
        self.mark_place();
        let same = self.seen.origin.borrow().as_ref() == Some(&origin);
        *self.seen.origin.borrow_mut() = Some(origin);
        *self.seen.pages.borrow_mut() = pages;
        if same && self.there && self.told {
            if let Some((view, _)) = &self.view {
                let _ = view.set_visible(true);
            }
            self.uncover(window);
        } else {
            self.load();
        }
    }

    /// Remembers where the page stands.
    fn mark_place(&self) {
        if let (Some((view, _)), Some(origin)) = (&self.view, &*self.seen.origin.borrow())
            && let Ok(at) = view.url()
            && is_of(origin, &at)
            && at.len() > origin.len()
        {
            *self.seen.page.borrow_mut() = at[origin.len()..].to_owned();
        }
    }

    fn load(&mut self) {
        let Some((view, _)) = &self.view else {
            return; // the next opening goes there
        };
        let Some(origin) = self.seen.origin.borrow().clone() else {
            return; // the server is still on its way
        };
        let address = format!("{origin}{}", self.seen.page.borrow());
        let _ = view.set_visible(true);
        // to go where it is already would only move within the page
        let _ = if view.url().is_ok_and(|at| at == address) {
            view.reload()
        } else {
            view.load_url(&address)
        };
        self.undrawn = Some(Instant::now() + UNLOADED);
    }

    /// Another page comes, not another place in this one.
    pub fn loads(&mut self, number: u64) {
        if number == self.number {
            (self.there, self.told) = (false, false);
            self.seen.compares.set(false);
        }
    }

    /// The page has loaded, or could not. `serves`: the server is there; else the page comes back with it.
    pub fn loaded(&mut self, number: u64, well: bool, serves: bool, window: &Window) {
        if number != self.number {
            return;
        }
        self.there = well;
        if well {
            if self.covered {
                self.undrawn = Some(Instant::now() + UNDRAWN);
            }
        } else if serves {
            self.uncover(window);
        }
    }

    /// The time for a page to say that it is drawn is over.
    pub fn is_undrawn(&mut self, window: &Window) {
        self.undrawn = None;
        if self.there {
            self.uncover(window);
        } else if self.covered {
            self.say("화면을 열지 못했습니다. 창을 닫고 다시 열어 보세요.");
        }
    }

    pub fn say(&mut self, text: &str) {
        self.undrawn = None;
        self.covered = true;
        self.words.say(text);
        if let Some((view, _)) = &self.view {
            let _ = view.set_visible(false);
        }
    }

    /// The page is drawn: what was said over it goes.
    pub fn uncover(&mut self, window: &Window) {
        self.undrawn = None;
        if !std::mem::take(&mut self.covered) {
            return; // the person may be typing in it already
        }
        self.words.hide();
        if window.is_focused() {
            self.takes_keys();
        }
    }

    /// The keyboard is the window's: it goes to the page, unless words stand over it.
    pub fn takes_keys(&self) {
        if let (Some((view, _)), false) = (&self.view, self.covered) {
            engine::focus(view);
        }
    }

    /// The window changed its size, or what stands above the page came or went.
    pub fn lay_out(&self, window: &Window) {
        self.words
            .lay_out(window, self.view.as_ref().map(|(view, _)| view));
    }

    pub fn lost_was_read(&mut self, window: &Window) {
        self.words.warn(false);
        self.lay_out(window);
    }

    /// What the page says it holds: `changed`, `unsaved` or `saved`. Only its first word tells whether something went
    /// with one that died before.
    pub fn holds(&mut self, what: &str, window: &Window) {
        self.changed = what == "changed";
        self.holds = what == "unsaved";
        if !std::mem::replace(&mut self.told, true) {
            if self.lost || (self.changes_at_death && !self.changed) {
                self.words.warn(true);
                self.lay_out(window);
            }
            (self.lost, self.changes_at_death) = (false, false);
            if std::mem::take(&mut self.settings_asked) {
                self.open_settings();
            }
        }
    }

    pub fn is_there(&self) -> bool {
        self.there
    }

    /// Nothing of the page would be lost, nor is a loss still to be told.
    pub fn is_free(&self) -> bool {
        !self.holds && !self.lost
    }

    /// The page, or the browser that draws it, died (issue #621). Gives whether it is to be made again now.
    pub fn has_died(&mut self, number: u64) -> bool {
        if number != self.number || self.view.is_none() {
            return false; // told of twice
        }
        self.died();
        !self.gave_up
    }

    fn died(&mut self) {
        self.lost |= self.told && self.holds;
        self.changes_at_death |= self.told && self.changed;
        self.let_go();
        if self
            .died_at
            .is_none_or(|before| before.elapsed() > DIES_AGAIN_WITHIN)
        {
            self.deaths = 0;
        }
        self.died_at = Some(Instant::now());
        self.deaths += 1;
        self.gave_up = self.deaths > RESTARTS_AT_MOST;
        if self.gave_up {
            let computer = if cfg!(windows) { "PC" } else { "Mac" };
            self.say(&format!(
                "화면을 그리는 부분이 자꾸 멈춰서 화면을 열지 못했습니다.\n\
                 이 창을 닫고 다시 열어 보세요. 그래도 안 되면 {computer}를 다시 켜 보세요.\n\
                 프로젝트에 저장한 것은 그대로 있습니다."
            ));
        }
    }

    /// From here on a browser that hangs is ended. Comes before all that waits for it: hiding the window, and the end of
    /// the view.
    pub fn will_end(&mut self) {
        if let Some((_, engine)) = &mut self.view {
            self.ending |= engine.end(&self.tell);
        }
    }

    /// Ends the browser, and with it most of the program's memory (issue #612). The next opening makes it again, at the
    /// same page and zoom.
    pub fn let_go(&mut self) {
        self.will_end();
        self.mark_place();
        self.view = None;
        (self.there, self.told, self.holds) = (false, false, false);
        self.say(&format!("{TITLE}을 여는 중입니다…"));
    }

    /// The browser that was let go of is gone. Gives whether an open window waits for the next one.
    pub fn is_gone(&mut self) -> bool {
        self.ending = false;
        self.view.is_none() && !self.gave_up
    }

    /// Asks the page whether it answers, before it is let go of; `Told::Answered` is the answer. One that hangs gives
    /// none, and the window would hang with it as it ends it.
    pub fn ask_answer(&mut self) {
        let Some((view, _)) = self.view.as_ref().filter(|_| self.may_go()) else {
            return;
        };
        let (tell, number) = (self.tell.clone(), self.number);
        let asked = view.evaluate_script_with_callback("1", move |_| {
            let _ = tell.send_event(Told::Answered(number));
        });
        self.asked_at = asked.is_ok().then(Instant::now);
    }

    /// Whether it answered in time.
    pub fn answers(&mut self, number: u64) -> bool {
        let asked = self.asked_at.take();
        number == self.number
            && self.may_go()
            && asked.is_some_and(|at| at.elapsed() < Duration::from_secs(3))
    }

    /// A page that has not said what it holds may hold something.
    fn may_go(&self) -> bool {
        self.view.is_some() && self.there && self.told && !self.holds && !self.changed
    }

    /// The window was hidden, and the page with it: without a line for it, it would be drawn on in the tray.
    pub fn hide(&self) {
        if let Some((view, _)) = &self.view {
            let _ = view.set_visible(false);
        }
    }

    /// The page gives memory back while nobody sees it (issue #576). Its scripts and its event stream run on, so that it
    /// is up to date when the window comes back.
    pub fn rest(&self, seen: bool) {
        if let Some((view, _)) = &self.view {
            engine::rest(view, seen);
        }
    }

    /// One to four minutes after a page is hidden the browser tidies its scripts' memory once, and what it goes over for
    /// that comes back; so the page is told a second time after that (issue #610).
    pub fn rest_again_after() -> Duration {
        Duration::from_secs(seconds("DESIGN_SYSTEM_REST_AGAIN", 270))
    }

    /// The tray's 설정: the page opens that screen, once it has said its first word. It listens from then on, and not
    /// yet when it has loaded.
    pub fn open_settings(&mut self) {
        if self.told {
            self.post(&serde_json::json!({ "type": "open-settings" }));
        } else {
            self.settings_asked = true;
        }
    }

    /// Tells the page something (src/lib/program/shell.ts).
    pub fn post(&self, what: &Value) {
        if let Some((view, _)) = &self.view {
            engine::post(view, &self.seen, what);
        }
    }

    #[cfg_attr(windows, allow(dead_code))]
    pub fn zoom(&self, step: i32) {
        const STEPS: [f64; 16] = [
            0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0, 4.0,
        ];
        let now = self.seen.zoom.get();
        let next = match step {
            0 => Some(&1.0),
            1.. => STEPS.iter().find(|one| **one > now + 0.001),
            _ => STEPS.iter().rfind(|one| **one < now - 0.001),
        };
        if let Some(next) = next {
            self.seen.zoom.set(*next);
            if let Some((view, _)) = &self.view {
                let _ = view.zoom(*next);
            }
        }
    }

    /// Where the page stands, from its `/`.
    pub fn at(&self) -> String {
        self.mark_place();
        self.seen.page.borrow().clone()
    }

    pub fn origin(&self) -> Option<String> {
        self.seen.origin.borrow().clone()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seen() -> Seen {
        Seen {
            origin: RefCell::new(Some("http://127.0.0.1:47180".into())),
            pages: RefCell::new(Some("http://127.0.0.1:47300".into())),
            compares: Cell::new(false),
            page: RefCell::new("/".into()),
            zoom: Cell::new(1.0),
        }
    }

    #[test]
    fn shows_the_programs_own_pages_only() {
        assert!(seen().goes("http://127.0.0.1:47180/catalog?x=1").0);
        for other in [
            "http://127.0.0.1:47181/",
            "http://127.0.0.1:471800/",
            "http://127.0.0.1:47180@example.com/",
            "https://127.0.0.1:47180/",
            "about:blank",
        ] {
            assert_eq!(seen().goes(other), (false, true), "{other}");
            assert!(!seen().frame_may_show(other), "{other}");
        }
    }

    #[test]
    fn shows_compared_pages_in_frames() {
        let seen = seen();
        assert!(seen.frame_may_show("http://127.0.0.1:47300/key/before/index.html"));
        assert!(!seen.may_ask("http://127.0.0.1:47300/key/before/index.html"));
        // what such a page goes to itself opens nothing outside
        let opens = seen.goes("https://example.com/").1;
        assert_eq!(opens, cfg!(windows));
    }

    #[test]
    fn hears_no_page_of_a_project() {
        assert!(seen().may_ask("http://127.0.0.1:47180/"));
        assert!(!seen().may_ask("http://127.0.0.1:47180/api/v1/pages/before/index.html"));
        assert!(!seen().may_ask("http://localhost:47180/"));
    }
}
