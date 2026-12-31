//! The program's window, one for Windows and macOS (docs/adr/ADR-013-one-window-in-rust.md): starts the server, shows
//! its page, stays in the tray or the menu bar when the window is closed, updates the program, and ends the server.
//!
//! What is here so far is what an update from the released program needs. What the released window does besides is
//! issue #778.
#![cfg_attr(windows, windows_subsystem = "windows")]

#[cfg(windows)]
mod one_copy;
mod page;
mod paths;
mod press;
mod server;
mod settings;
#[cfg(windows)]
mod startup;
mod tray;
mod updates;

use std::{env, thread, time::Duration};
use tao::{
    dpi::LogicalSize,
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoop, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget},
    window::{Window, WindowBuilder},
};

use page::Page;
use server::{Said, Server};
use settings::Settings;
use updates::Updates;

/// The arguments the program is started with. The window before this one hands them on to it through an update, so none
/// of them may change: `--background`, `--if-pressed`, `--quit`, and the page it had, which begins with `/`.
struct Asked {
    background: bool,
    if_pressed: bool,
    #[cfg_attr(not(windows), allow(dead_code))]
    quit: bool,
    page: Option<String>,
}

pub enum Told {
    Show,
    Quit,
    CheckUpdates,
    UpdatesChanged,
    Server(Said),
    /// What the page sends (src/lib/program/shell.ts).
    Page(String),
    /// Once a minute: whether the program may update itself.
    Minute,
    Look,
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let has = |name: &str| args.iter().any(|one| one == name);
    let asked = Asked {
        background: has("--background"),
        if_pressed: has("--if-pressed"),
        quit: has("--quit"),
        page: args.iter().find(|one| one.starts_with('/')).cloned(),
    };
    if args.is_empty() {
        press::keep();
    }
    #[cfg(windows)]
    if !goes_on(&asked) {
        return;
    }
    if asked.if_pressed && !press::waits() {
        return;
    }
    run(asked);
}

/// Whether this start opens the program: no other copy runs, and no newer version is being put in place, which would end
/// this one in a moment; the start that follows it finds the press.
#[cfg(windows)]
fn goes_on(asked: &Asked) -> bool {
    // the start after an update waits for one that is just ending: if it gave up, nothing would run at all
    let first = one_copy::first(if asked.background || asked.if_pressed {
        15_000
    } else {
        0
    });
    let changing = first && updates::puts_in_place();
    updates::start(first && !changing);
    if changing {
        return false;
    }
    if first {
        return !asked.quit;
    }
    if !asked.background && (!asked.if_pressed || press::waits()) {
        one_copy::tell(if asked.quit {
            one_copy::Ask::Quit
        } else {
            one_copy::Ask::Show
        });
    }
    false
}

fn run(asked: Asked) {
    let events: EventLoop<Told> = EventLoopBuilder::with_user_event().build();
    let tell = events.create_proxy();
    #[cfg(windows)]
    {
        let tell = tell.clone();
        one_copy::listen(move |ask| {
            let _ = tell.send_event(match ask {
                one_copy::Ask::Show => Told::Show,
                one_copy::Ask::Quit => Told::Quit,
            });
        });
    }
    let mut program: Option<Program> = None;
    let mut asked = Some(asked);
    events.run(move |event, target, flow| {
        *flow = ControlFlow::Wait;
        match event {
            // on macOS nothing of the system's own may be made before
            Event::NewEvents(StartCause::Init) => {
                if let Some(asked) = asked.take() {
                    program = Some(Program::new(target, &tell, asked));
                }
            }
            Event::UserEvent(told) => {
                if let Some(program) = &mut program
                    && program.told(told, target)
                {
                    *flow = ControlFlow::Exit;
                }
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if let Some(program) = &program {
                    program.hide(target);
                }
            }
            Event::Reopen { .. } => {
                let _ = tell.send_event(Told::Show);
            }
            // also when the system ends the program
            Event::LoopDestroyed => {
                if let Some(mut program) = program.take() {
                    program.end();
                }
            }
            _ => {}
        }
    });
}

struct Program {
    /// First: a version whose page does not open can still be replaced by a newer one.
    updates: Updates,
    settings: Settings,
    window: Window,
    page: Page,
    server: Option<Server>,
    tell: EventLoopProxy<Told>,
    restarts: u32,
    ended: bool,
    _tray: Option<tray_icon::TrayIcon>,
}

fn seconds(name: &str, usual: u64) -> u64 {
    env::var(name)
        .ok()
        .and_then(|own| own.parse().ok())
        .unwrap_or(usual)
}

impl Program {
    fn new(
        target: &EventLoopWindowTarget<Told>,
        tell: &EventLoopProxy<Told>,
        asked: Asked,
    ) -> Program {
        let updates = {
            let tell = tell.clone();
            Updates::new(move || {
                let _ = tell.send_event(Told::UpdatesChanged);
            })
        };
        let mut settings = Settings::load();
        // it comes back as the version it tried
        if asked.page.is_some() && settings.get("Tried") == updates.version().as_str() {
            settings.set("UpdatedAt", settings::now());
        }
        #[cfg(windows)]
        startup::apply(settings.get("Autostart") == true);
        let window = WindowBuilder::new()
            .with_title(paths::TITLE)
            .with_visible(false)
            .with_inner_size(LogicalSize::new(1480.0, 900.0))
            .with_min_inner_size(LogicalSize::new(420.0, 480.0))
            .build(target)
            .expect("a window");
        let mut program = Program {
            updates,
            settings,
            window,
            page: Page::new(asked.page.unwrap_or_else(|| "/".into()), tell.clone()),
            server: None,
            tell: tell.clone(),
            restarts: 0,
            ended: false,
            _tray: tray::new(tell),
        };
        program.start_server();
        program.clock();
        if asked.background && !press::waits() {
            program.hide(target);
        } else {
            program.show(target);
        }
        program
    }

    /// Looks for a newer version a minute after the start and every six hours, and asks once a minute whether a fetched
    /// one may be put in place.
    fn clock(&self) {
        let every = Duration::from_secs(seconds("DESIGN_SYSTEM_QUIET", 600).clamp(1, 60));
        let tell = self.tell.clone();
        thread::spawn(move || {
            thread::sleep(Duration::from_secs(60));
            while tell.send_event(Told::Look).is_ok() {
                thread::sleep(Duration::from_secs(6 * 60 * 60));
            }
        });
        let tell = self.tell.clone();
        thread::spawn(move || {
            while tell.send_event(Told::Minute).is_ok() {
                thread::sleep(every);
            }
        });
    }

    fn start_server(&mut self) {
        let tell = self.tell.clone();
        self.server = Server::start(move |said| {
            let _ = tell.send_event(Told::Server(said));
        })
        .map_err(|why| self.page.say(&why))
        .ok();
    }

    /// Whether the program ends now.
    fn told(&mut self, told: Told, target: &EventLoopWindowTarget<Told>) -> bool {
        match told {
            Told::Show => self.show(target),
            Told::Quit => {
                self.end();
                self.updates.apply_at_end(&["--if-pressed"]);
                return true;
            }
            Told::Look | Told::CheckUpdates => {
                // Sparkle looks by itself, and answers in a window when it is asked
                if cfg!(windows) || matches!(told, Told::CheckUpdates) {
                    self.updates.check();
                }
            }
            Told::UpdatesChanged => {}
            Told::Server(Said::Ready(origin)) => {
                self.page.go(origin, &self.window);
            }
            Told::Server(Said::Ended(why)) => {
                if self.ended {
                    return false;
                }
                self.restarts += 1;
                if self.restarts > 3 {
                    self.page.say(&why);
                } else {
                    self.start_server();
                }
            }
            Told::Page(said) => match said.as_str() {
                "update-now" if self.updates.ready().is_some() => {
                    self.end();
                    return self.updates.apply_at_end(&[]);
                }
                "update-now" => self.updates.check(),
                "changed" | "unsaved" | "saved" => {
                    self.page.holds = said == "unsaved";
                    let changed = said == "changed";
                    if self.settings.get("Unsaved") != changed {
                        self.settings.set("Unsaved", changed);
                    }
                }
                _ => {}
            },
            Told::Minute => return self.update_by_itself(),
        }
        false
    }

    fn may_update(&self) -> Option<String> {
        let ready = self.updates.ready()?;
        let unused = !self.window.is_visible()
            && !self.page.holds
            && self.settings.get("Unsaved") == false
            && self.settings.get("Tried") != ready.as_str()
            && self.page.quiet_for() >= Some(seconds("DESIGN_SYSTEM_QUIET", 600));
        unused.then_some(ready)
    }

    /// Puts a fetched version in place while nobody uses the program (docs/SPEC.md, "Installing and running").
    fn update_by_itself(&mut self) -> bool {
        let Some(ready) = self.may_update() else {
            return false;
        };
        self.settings.set("UpdatedAt", ());
        // each version is tried once: one that fails is not tried again and again
        if !self.settings.set("Tried", ready) {
            return false;
        }
        let page = self.page.at();
        self.end();
        if self.updates.apply_at_end(&["--background", &page]) {
            return true;
        }
        self.ended = false;
        self.start_server();
        false
    }

    fn show(&mut self, target: &EventLoopWindowTarget<Told>) {
        press::answered();
        dock(target, true);
        self.window.set_visible(true);
        self.window.set_minimized(false);
        self.window.set_focus();
        self.page.open(&self.window);
    }

    fn hide(&self, target: &EventLoopWindowTarget<Told>) {
        self.window.set_visible(false);
        dock(target, false);
    }

    fn end(&mut self) {
        self.ended = true;
        self.window.set_visible(false);
        self.page.close();
        if let Some(mut server) = self.server.take() {
            server.stop();
        }
    }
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
