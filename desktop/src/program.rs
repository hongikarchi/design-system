//! The program as a whole: its window, its server and its icon, and in what order they come and go. All of it runs on the
//! main thread and waits for nothing there: what takes time says `Told` when it is done.
#[path = "program/unused.rs"]
mod unused;

use serde_json::{Value, json};
use std::{
    env, mem, thread,
    time::{Duration, Instant},
};
use tao::{
    dpi::LogicalSize,
    event_loop::{EventLoopProxy, EventLoopWindowTarget},
    window::{Window, WindowBuilder},
};

use crate::{
    Asked, Told, clock, folder, outside,
    page::Page,
    paths::TITLE,
    place::Place,
    press,
    server::{self, Said, Server},
    settings::{self, Settings},
    startup,
    tray::Tray,
    updates::Updates,
};

const RESTARTS_AT_MOST: u32 = 3;
const LOOK_FIRST: Duration = Duration::from_secs(60);
const LOOK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);

/// Where the program is on its way to an end, its own or its server's.
#[derive(Clone, Copy, PartialEq)]
enum Way {
    Runs,
    /// It is unused as far as the window knows, and the server is asked.
    Asks,
    /// The server ends, for the program to update itself; a window opened from here on keeps the program.
    Stops,
    Between(Instant),
    Goes,
    /// It ends: by 종료, or for a fetched version at once.
    Leaves {
        updates: bool,
    },
    /// The fetched version comes: on Windows as soon as this program has ended; Sparkle ends it, and until then.
    #[cfg_attr(windows, allow(dead_code))]
    Changes(Instant),
}

pub struct Program {
    /// First: a version whose page does not open can still be replaced by a newer one.
    updates: Updates,
    settings: Settings,
    window: Window,
    place: Place,
    page: Page,
    tray: Tray,
    server: Option<Server>,
    /// The server has said where it is, and runs.
    serves: bool,
    restarts: u32,
    /// Why there is no server. The window says so also when it is opened later.
    trouble: Option<String>,
    way: Way,
    /// The server is started until it runs: in the tray nobody sees that it is gone.
    insists: bool,
    picking: bool,
    /// Whether the window is seen: not in the tray and not minimised.
    seen: bool,
    /// Since when the window is closed into the tray.
    closed_at: Option<Instant>,
    rests_again: Option<Instant>,
    minute: Instant,
    look: Instant,
    /// The version a notice has told of.
    announced: Option<String>,
    tell: EventLoopProxy<Told>,
}

pub fn seconds(name: &str, usual: u64) -> u64 {
    let own = env::var(name).ok().and_then(|own| own.parse().ok());
    own.unwrap_or(usual)
}

impl Program {
    pub fn new(
        target: &EventLoopWindowTarget<Told>,
        tell: &EventLoopProxy<Told>,
        asked: Asked,
    ) -> Program {
        let told = tell.clone();
        let updates = Updates::new(move || drop(told.send_event(Told::UpdatesChanged)));
        let mut settings = Settings::load();
        let (background, page) = came_back(&mut settings, &updates.version(), asked);
        let window = WindowBuilder::new()
            .with_title(TITLE)
            .with_visible(false)
            .with_background_color(crate::words::GROUND)
            .with_min_inner_size(LogicalSize::new(420.0, 480.0));
        // the page has no dark look, and on Windows its bar never had one either
        #[cfg(windows)]
        let window = {
            use tao::{platform::windows::IconExtWindows, window::Icon};
            window
                .with_theme(Some(tao::window::Theme::Light))
                .with_window_icon(Icon::from_resource(1, None).ok())
        };
        let window = window.build(target).expect("a window");
        let place = Place::restore(&window);
        let now = Instant::now();
        let mut program = Program {
            page: Page::new(page, &window, tell.clone()),
            tray: Tray::new(tell),
            updates,
            settings,
            window,
            place,
            server: None,
            serves: false,
            restarts: 0,
            trouble: None,
            way: Way::Runs,
            insists: false,
            picking: false,
            seen: false,
            closed_at: Some(now),
            rests_again: None,
            minute: now + unused::every(),
            look: now + LOOK_FIRST,
            announced: None,
            tell: tell.clone(),
        };
        // the entry follows the program where an update moved it
        #[cfg(windows)]
        startup::renew(&program.settings);
        program
            .tray
            .tick_autostart(startup::is_on(&program.settings));
        program.say_update();
        program.start_server();
        if background && !press::waits() {
            dock(target, false);
        } else {
            program.show(target);
        }
        program
    }

    /// When the program looks again by itself.
    pub fn next(&self) -> Instant {
        let way = match self.way {
            Way::Between(end) | Way::Changes(end) => Some(end),
            _ => None,
        };
        // Sparkle looks by itself
        let look = cfg!(windows).then_some(self.look);
        [look, self.rests_again, self.page.undrawn, way]
            .into_iter()
            .flatten()
            .fold(self.minute, Instant::min)
    }

    /// What is due by now.
    pub fn tick(&mut self) {
        let now = Instant::now();
        let due = |at: Option<Instant>| at.is_some_and(|at| at <= now);
        if due(self.page.undrawn) {
            self.page.is_undrawn(&self.window);
        }
        if due(self.rests_again) {
            self.rests_again = None;
            self.page.rest(false);
        }
        if cfg!(windows) && self.look <= now {
            self.look = now + LOOK_EVERY;
            self.updates.check();
        }
        if self.minute <= now {
            self.minute = now + unused::every();
            #[cfg(windows)]
            self.tray.fit();
            self.while_unused();
        }
        self.on_the_way(now);
    }

    /// Whether the program ends now.
    pub fn told(&mut self, told: Told, target: &EventLoopWindowTarget<Told>) -> bool {
        match told {
            Told::Show => self.show(target),
            Told::Settings => {
                self.show(target);
                self.page.open_settings();
            }
            Told::Quit => return self.leave(false),
            Told::Update => return self.update(),
            Told::Autostart => self.set_autostart(!startup::is_on(&self.settings)),
            Told::UpdatesChanged => self.say_update(),
            Told::Server(said) => return self.server_said(said),
            #[cfg(target_os = "macos")]
            Told::PathKnown => {
                if self.server.is_none() && matches!(self.way, Way::Runs | Way::Asks) {
                    self.start_server();
                }
            }
            Told::Page(said) => return self.page_said(&said),
            Told::Loads(number) => self.page.loads(number),
            Told::Loaded(number, well) => {
                self.page.loaded(number, well, self.serves, &self.window);
            }
            Told::Died(number) => {
                if self.page.has_died(number) && self.window.is_visible() {
                    self.open_page();
                }
            }
            Told::BrowserGone => {
                if self.page.is_gone() && self.window.is_visible() {
                    self.open_page();
                }
            }
            Told::Answered(number) => self.let_go(number),
            Told::LossRead => self.page.lost_was_read(&self.window),
            Told::Outside(address) => outside::open(&address),
            Told::Zoom(step) => self.page.zoom(step),
            Told::Folder(folder) => {
                self.picking = false;
                self.page
                    .post(&json!({ "type": "folder", "folder": folder }));
            }
            Told::AskAi => self.ask_ai(),
            Told::Ai(answer) => self.tray.say_ai(answer.as_ref()),
            Told::Quiet(is) => self.asked_quiet(is),
            Told::Go => return self.go(),
            #[cfg(target_os = "macos")]
            Told::HintRead => self.put_away(target),
        }
        false
    }

    // The window

    fn show(&mut self, target: &EventLoopWindowTarget<Told>) {
        if matches!(self.way, Way::Leaves { .. } | Way::Changes(_)) {
            // the start that follows answers it; on macOS there is none that could have kept it
            #[cfg(target_os = "macos")]
            press::keep();
            return;
        }
        press::answered();
        dock(target, true);
        self.window.set_visible(true);
        to_the_front(&self.window);
        self.is_seen();
        self.open_page();
    }

    fn open_page(&mut self) {
        self.page.open(&self.window);
        if let Some(trouble) = &self.trouble {
            self.page.say(trouble);
        }
    }

    #[cfg(windows)]
    pub fn takes_keys(&self) {
        self.page.takes_keys();
    }

    /// The cross: it keeps the program, so that agents can still reach it.
    pub fn close(&mut self, target: &EventLoopWindowTarget<Told>) {
        let known = self.settings.get("TrayHintShown") == true;
        #[cfg(target_os = "macos")]
        if !known {
            self.settings.set("TrayHintShown", true);
            let tell = self.tell.clone();
            return crate::mac::notify_over(
                &self.window,
                "창을 닫아도 메뉴 막대에서 계속 실행됩니다.",
                "끝내려면 메뉴 막대 메뉴의 끝내기를 누르세요.",
                move || drop(tell.send_event(Told::HintRead)),
            );
        }
        self.put_away(target);
        #[cfg(windows)]
        if !known
            && self.tray.notify(
                TITLE,
                "창을 닫아도 알림 영역에서 계속 실행됩니다. 끝내려면 알림 영역 메뉴의 종료를 누르세요.",
                false,
            )
        {
            self.settings.set("TrayHintShown", true);
        }
    }

    fn put_away(&mut self, target: &EventLoopWindowTarget<Told>) {
        self.place.keep();
        self.window.set_visible(false);
        dock(target, false);
        self.page.hide();
        self.is_seen();
    }

    pub fn resized(&mut self) {
        self.moved();
        self.page.lay_out(&self.window);
        self.is_seen();
    }

    pub fn moved(&mut self) {
        self.place.follow(&self.window);
    }

    /// The page rests while nobody sees it.
    fn is_seen(&mut self) {
        let visible = self.window.is_visible();
        let now = Instant::now();
        self.closed_at = (!visible).then(|| self.closed_at.unwrap_or(now));
        let seen = visible && !self.window.is_minimized();
        if mem::replace(&mut self.seen, seen) != seen {
            self.page.rest(seen);
            self.rests_again = (!seen).then(|| now + Page::rest_again_after());
        }
    }

    // The server

    fn start_server(&mut self) {
        self.trouble = None;
        let tell = self.tell.clone();
        #[cfg(target_os = "macos")]
        if !server::knows_path() {
            server::ask_path(move || drop(tell.send_event(Told::PathKnown)));
            return;
        }
        match Server::start(move |said| drop(tell.send_event(Told::Server(said)))) {
            Ok(server) => self.server = Some(server),
            Err(why) => self.not_started(&why),
        }
    }

    /// Whether the program ends now.
    fn server_said(&mut self, said: Said) -> bool {
        if let Said::Ready(origin, pages) = said {
            if matches!(self.way, Way::Runs | Way::Asks) {
                self.serves = true;
                self.insists = false;
                self.page.server_ready(origin, pages, &self.window);
                if !self.window.is_visible() {
                    self.page.hide();
                }
                self.ask_ai();
            }
            return false;
        }
        (self.server, self.serves) = (None, false);
        match self.way {
            Way::Runs | Way::Asks => {}
            Way::Stops => {
                let between = Duration::from_secs(seconds("DESIGN_SYSTEM_BETWEEN", 0));
                self.way = Way::Between(Instant::now() + between);
                return false;
            }
            Way::Leaves { .. } => return self.has_left(),
            Way::Between(_) | Way::Goes | Way::Changes(_) => return false,
        }
        match said {
            Said::NotStarted(why) => self.not_started(&why),
            Said::Ended(code) => {
                self.restarts += 1;
                if self.restarts > RESTARTS_AT_MOST {
                    self.is_in_trouble(format!(
                        "프로그램의 서버가 자꾸 멈춥니다 (코드 {code}). 프로그램을 닫고 다시 여세요."
                    ));
                } else {
                    self.page.say("프로그램의 서버가 멈춰 다시 켜고 있습니다…");
                    self.start_server();
                }
            }
            Said::Ready(..) | Said::Stopped => {}
        }
        false
    }

    fn not_started(&mut self, why: &str) {
        if self.insists {
            // a page that is open says so itself
            if !self.page.is_there() {
                self.is_in_trouble(format!(
                    "프로그램의 서버를 다시 켜지 못했습니다. 곧 다시 해 봅니다.\n{why}"
                ));
            }
            return;
        }
        self.is_in_trouble(if self.restarts == 0 {
            format!("{TITLE}을 열지 못했습니다.\n{why}")
        } else {
            format!("프로그램의 서버를 다시 켜지 못했습니다.\n{why}")
        });
    }

    fn is_in_trouble(&mut self, what: String) {
        self.page.say(&what);
        self.trouble = Some(what);
    }

    /// Asks the server on a thread of its own.
    fn ask(&self, path: &'static str, told: impl FnOnce(Option<Value>) -> Told + Send + 'static) {
        let (tell, origin) = (self.tell.clone(), self.page.origin());
        let origin = origin.filter(|_| self.serves);
        thread::spawn(move || {
            let answer = origin.and_then(|origin| server::ask(&origin, path));
            let _ = tell.send_event(told(answer));
        });
    }

    /// The server itself: a program that started in the tray has no page yet.
    fn ask_ai(&self) {
        if self.serves || self.trouble.is_some() {
            self.ask("/api/v1/ai_access", Told::Ai);
        }
    }

    // What the page asks

    /// Whether the program ends now.
    fn page_said(&mut self, said: &str) -> bool {
        match said {
            "state" => self.post_state(),
            "update-now" => return self.update(),
            "autostart-on" => self.set_autostart(true),
            "autostart-off" => self.set_autostart(false),
            "open-accountswitch" => outside::open_account_switch(),
            "drawn" => self.page.uncover(&self.window),
            "changed" | "unsaved" | "saved" => {
                self.page.holds(said, &self.window);
                let changed = said == "changed";
                if self.settings.get("Unsaved") != changed {
                    self.settings.set("Unsaved", changed);
                }
            }
            "pick-folder" if !mem::replace(&mut self.picking, true) => {
                let tell = self.tell.clone();
                folder::pick(&self.window, move |folder| {
                    let _ = tell.send_event(Told::Folder(folder));
                });
            }
            _ => {}
        }
        false
    }

    /// What 설정 shows of the window (`ShellState` in src/lib/program/shell.ts).
    fn post_state(&self) {
        let state = self.updates.state();
        let itself = self.settings.get("Tried") == self.updates.version().as_str();
        let updated_at = settings::millis(self.settings.get("UpdatedAt")).filter(|_| itself);
        self.page.post(&json!({
            "type": "state",
            "version": version(&self.updates),
            "update": state.name,
            "available": state.available,
            "checkedAt": state.checked_at.map(clock::iso),
            "updatedAt": updated_at.map(clock::iso),
            "autostart": startup::is_on(&self.settings),
        }));
    }

    fn set_autostart(&mut self, on: bool) {
        if let Err(why) = startup::set(&mut self.settings, on) {
            #[cfg(windows)]
            self.tray.notify(
                TITLE,
                &format!("PC를 켤 때 같이 켜기를 바꾸지 못했습니다: {why}"),
                true,
            );
            #[cfg(target_os = "macos")]
            crate::mac::notify("Mac을 켤 때 같이 켜기를 바꾸지 못했습니다.", &why);
        }
        self.tray.tick_autostart(startup::is_on(&self.settings));
        self.post_state();
    }

    // Updates, and the end

    fn say_update(&mut self) {
        let state = self.updates.state();
        self.tray.say_update(&state, &version(&self.updates));
        self.post_state();
        if state.name != "ready" || self.announced == state.available {
            return;
        }
        #[cfg(windows)]
        self.tray.notify(
            &format!("{TITLE} 업데이트 준비됨"),
            &format!(
                "{} 버전을 설치할 수 있습니다. 종료하면 적용됩니다.",
                state.available.as_deref().unwrap_or_default()
            ),
            false,
        );
        self.announced = state.available;
    }

    /// 업데이트 확인, from the tray or 설정: with a version fetched it is put in place now; otherwise the program looks.
    fn update(&mut self) -> bool {
        if self.updates.ready().is_some() {
            return self.leave(true);
        }
        self.updates.check();
        false
    }

    /// Ends the program in order: the server first finishes what it has begun. Whether it ends now.
    fn leave(&mut self, updates: bool) -> bool {
        if matches!(self.way, Way::Leaves { .. } | Way::Changes(_)) {
            return false;
        }
        self.way = Way::Leaves { updates };
        self.vanish();
        match &mut self.server {
            Some(server) => {
                server.stop();
                false
            }
            None => self.has_left(),
        }
    }

    /// Nothing of the program is seen any more.
    fn vanish(&mut self) {
        if self.window.is_visible() {
            self.place.keep();
        }
        self.tray.set_shown(false);
        self.page.will_end();
        self.window.set_visible(false);
        self.page.let_go();
    }

    /// The server has ended too.
    fn has_left(&mut self) -> bool {
        let updates = self.way == Way::Leaves { updates: true };
        #[cfg(windows)]
        {
            let arguments: &[&str] = if updates { &[] } else { &["--if-pressed"] };
            if self.updates.apply_at_end(arguments) || !updates {
                return true;
            }
            self.comes_back();
        }
        #[cfg(target_os = "macos")]
        if updates && self.updates.apply() {
            self.way = unused::sparkle_ends_by();
        } else if updates || press::waits() {
            self.comes_back();
        } else {
            crate::mac::terminate();
        }
        false
    }

    /// It stays after all, and shows itself.
    fn comes_back(&mut self) {
        self.stays();
        let _ = self.tell.send_event(Told::Show);
    }

    /// The program goes on, and its server is started until it runs.
    fn stays(&mut self) {
        self.way = Way::Runs;
        self.tray.set_shown(true);
        self.insists = true;
        self.start_server();
    }

    /// The last that runs, also when the system ends the program: nothing comes after.
    pub fn end(mut self) {
        if self.window.is_visible() {
            self.place.keep();
        }
        if let Some(server) = self.server.take() {
            server.stop_now();
        }
        #[cfg(windows)]
        {
            crate::one_copy::release();
            // Pressed while it ended: it opens again, now that a start is the first one. With a fetched version the start
            // that follows the change-over finds the press.
            if press::waits() && !self.updates.returns() {
                let _ = std::process::Command::new(crate::paths::launcher()).spawn();
            }
        }
    }
}

/// The version the person reads: the one the program was built as.
#[cfg(windows)]
fn version(_: &Updates) -> String {
    option_env!("DESIGN_SYSTEM_VERSION")
        .unwrap_or("0.0.0")
        .into()
}
#[cfg(target_os = "macos")]
fn version(updates: &Updates) -> String {
    updates.version()
}

/// Whether this start shows no window, and the page it opens: after an update by itself those it had.
fn came_back(settings: &mut Settings, version: &str, asked: Asked) -> (bool, String) {
    #[cfg(target_os = "macos")]
    let asked = unused::returned(settings, version, asked);
    if asked.page.is_some() && settings.get("Tried") == version {
        settings.set("UpdatedAt", settings::date(clock::now()));
    }
    #[cfg(target_os = "macos")]
    let background = asked.background || startup::by_the_system();
    #[cfg(windows)]
    let background = asked.background;
    (background, asked.page.unwrap_or_else(|| "/".into()))
}

/// Out of minimised too. Windows lets this copy take the keyboard, since the start that asked for it has passed that on
/// (issue #578).
#[cfg(windows)]
fn to_the_front(window: &Window) {
    use tao::platform::windows::WindowExtWindows;
    use windows::Win32::{Foundation::HWND, UI::WindowsAndMessaging::SetForegroundWindow};
    if window.is_minimized() {
        // Windows brings it to the front by itself, but not while the program has another window that counts as visible
        show_helper(false);
        window.set_minimized(false);
        show_helper(true);
    }
    let _ = unsafe { SetForegroundWindow(HWND(window.hwnd() as *mut _)) };
}
/// The window without a size in which tao hears its events; it has to count as visible for some of them.
#[cfg(windows)]
fn show_helper(shown: bool) {
    use windows::{
        Win32::{System::Threading::GetCurrentThreadId, UI::WindowsAndMessaging::*},
        core::w,
    };
    let mut last = None;
    while let Ok(one) = unsafe { FindWindowExW(None, last, w!("Tao Thread Event Target"), None) } {
        last = Some(one);
        if unsafe { GetWindowThreadProcessId(one, None) == GetCurrentThreadId() } {
            let seen = WS_VISIBLE.0 as isize;
            unsafe {
                let style = GetWindowLongPtrW(one, GWL_STYLE) & !seen;
                SetWindowLongPtrW(one, GWL_STYLE, if shown { style | seen } else { style });
            }
        }
    }
}
#[cfg(target_os = "macos")]
fn to_the_front(window: &Window) {
    if window.is_minimized() {
        window.set_minimized(false);
    }
    window.set_focus();
}

/// On macOS the program stands in the Dock only while its window is open.
#[cfg(target_os = "macos")]
fn dock(target: &EventLoopWindowTarget<Told>, shown: bool) {
    use tao::platform::macos::{ActivationPolicy, EventLoopWindowTargetExtMacOS};
    target.set_activation_policy_at_runtime(if shown {
        ActivationPolicy::Regular
    } else {
        ActivationPolicy::Accessory
    });
}
#[cfg(windows)]
fn dock(_: &EventLoopWindowTarget<Told>, _: bool) {}
