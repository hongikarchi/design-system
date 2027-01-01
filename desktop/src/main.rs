//! The program's window, one for Windows and macOS (docs/adr/ADR-013-one-window-in-rust.md): starts the server, shows
//! its page, stays in the tray or the menu bar when the window is closed, updates the program, and ends the server. All
//! it does, and what checks it: docs/window.md.
#![cfg_attr(windows, windows_subsystem = "windows")]

mod clock;
mod folder;
#[cfg(target_os = "macos")]
mod mac;
mod one_copy;
mod outside;
mod page;
mod paths;
mod place;
mod press;
mod program;
mod server;
mod settings;
mod startup;
mod tray;
mod updates;
mod words;

use serde_json::Value;
use std::{env, time::Duration};
use tao::{
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoop, EventLoopBuilder},
};

use one_copy::Ask;
use program::{Program, seconds};
use server::Said;

/// The arguments the program is started with. The window before this one hands them on to it through an update, so none
/// of them may change: `--background`, `--if-pressed`, `--quit`, and the page it had, which begins with `/`.
struct Asked {
    background: bool,
    if_pressed: bool,
    quit: bool,
    page: Option<String>,
}

/// What reaches the main thread from elsewhere. A number says which browser view it is of.
pub enum Told {
    Show,
    Settings,
    Quit,
    Update,
    Autostart,
    Zoom(i32),
    UpdatesChanged,
    Server(Said),
    /// The folders in which the person's terminal finds programs are known.
    #[cfg(target_os = "macos")]
    PathKnown,
    /// What the page sends (src/lib/program/shell.ts).
    Page(String),
    Loads(u64),
    Loaded(u64, bool),
    Died(u64),
    BrowserGone,
    Answered(u64),
    /// The person has read that something was lost.
    LossRead,
    /// An address that is not the program's own.
    Outside(String),
    Folder(Option<String>),
    AskAi,
    Ai(Option<Value>),
    /// Whether the server is unused.
    Quiet(bool),
    Go,
    #[cfg(target_os = "macos")]
    HintRead,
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
    // before anything else, since this start may end below without a window. On macOS a start at login has none either.
    if cfg!(windows) && args.is_empty() {
        press::keep();
    }
    if goes_on(&asked) {
        run(asked);
    }
}

/// Whether this start opens the program: no other copy runs, and no newer version is being put in place, which would end
/// this one in a moment; the start that follows it finds the press.
fn goes_on(asked: &Asked) -> bool {
    // the start after an update waits for one that is just ending: if it gave up, nothing would run at all
    let first = one_copy::first(Duration::from_secs(
        if asked.background || asked.if_pressed {
            15
        } else {
            0
        },
    ));
    #[cfg(windows)]
    {
        let changing = first && updates::puts_in_place();
        updates::start(first && !changing);
        if changing {
            return false;
        }
    }
    let wanted = !asked.if_pressed || press::waits();
    if first {
        return !asked.quit && wanted;
    }
    if !asked.background && wanted {
        one_copy::tell(if asked.quit { Ask::Quit } else { Ask::Show });
    }
    false
}

fn run(asked: Asked) {
    #[cfg_attr(windows, allow(unused_mut))]
    let mut events: EventLoop<Told> = EventLoopBuilder::with_user_event().build();
    #[cfg(target_os = "macos")]
    {
        use tao::platform::macos::EventLoopExtMacOS;
        // one that starts in the menu bar leaves the person's program in front
        events.set_activate_ignoring_other_apps(false);
    }
    let tell = events.create_proxy();
    let told = tell.clone();
    one_copy::listen(move |ask| {
        let _ = told.send_event(match ask {
            Ask::Show => Told::Show,
            Ask::Quit => Told::Quit,
        });
    });
    let mut program: Option<Program> = None;
    let mut asked = Some(asked);
    events.run(move |event, target, flow| {
        if let Event::NewEvents(StartCause::Init) = event {
            // on macOS nothing of the system's own may be made before
            if let Some(asked) = asked.take() {
                program = Some(Program::new(target, &tell, asked));
            }
        }
        if let Event::LoopDestroyed = event {
            if let Some(program) = program.take() {
                program.end();
            }
            return;
        }
        let Some(program) = &mut program else {
            return;
        };
        let mut ends = false;
        match event {
            Event::UserEvent(told) => ends = program.told(told, target),
            Event::WindowEvent { event, .. } => match event {
                WindowEvent::CloseRequested => program.close(target),
                WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => {
                    program.resized();
                }
                WindowEvent::Moved(_) => program.moved(),
                #[cfg(windows)]
                WindowEvent::Focused(true) => program.takes_keys(),
                _ => {}
            },
            Event::Reopen { .. } => ends = program.told(Told::Show, target),
            Event::MainEventsCleared => program.tick(),
            _ => {}
        }
        *flow = if ends {
            ControlFlow::Exit
        } else {
            ControlFlow::WaitUntil(program.next())
        };
    });
}
