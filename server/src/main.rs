//! Starts the program's server. DESIGN_SYSTEM_PORT and DESIGN_SYSTEM_DATA give a second copy (another worktree, a trial)
//! a port and a settings folder of its own. With --with-parent the server ends when the program that started it does: its
//! input closes then, also when that program was killed. The program's window (desktop/) reads the address from the line
//! this prints.

mod checkout;
mod code;
mod errors;
mod figma;
#[cfg(test)]
mod fixture;
mod http;
mod js;
mod mcp;
mod operations;
mod page;
mod pages;
mod preset;
mod program;
mod project;
mod resources;
mod stream;
mod watch;
mod work;
mod write;

use errors::log;
use http::{MCP_PATH, Server};
use pages::Pages;
use program::Program;
use std::env;
use std::error::Error;
use std::io::{self, ErrorKind, Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::process::{ExitCode, exit};
use std::sync::Arc;
use std::thread;
use tokio::sync::Notify;

const PORT: u16 = 47180;
/// How many requests are worked on at once; the others wait. Each takes a thread, and what is in its hands.
const AT_ONCE: usize = 16;

/// Where the program keeps its own settings on this PC.
fn settings_folder() -> io::Result<PathBuf> {
    if let Some(folder) = env::var_os("DESIGN_SYSTEM_DATA").filter(|folder| !folder.is_empty()) {
        return std::path::absolute(folder);
    }
    let home = env::home_dir().unwrap_or_default();
    if cfg!(target_os = "macos") {
        return Ok(home.join("Library/Application Support/design-system"));
    }
    let local = env::var_os("LOCALAPPDATA").map_or(home.join("AppData/Local"), PathBuf::from);
    Ok(local.join("design-system"))
}

/// The port asked for, as `Number(DESIGN_SYSTEM_PORT) || PORT` gives it.
fn asked_port() -> Result<u16, String> {
    let asked = js::number::read(&env::var("DESIGN_SYSTEM_PORT").unwrap_or_default());
    if asked == 0.0 || asked.is_nan() {
        return Ok(PORT);
    }
    let port = asked as u16;
    if f64::from(port) == asked {
        Ok(port)
    } else {
        Err(format!("DESIGN_SYSTEM_PORT is no port: {asked}"))
    }
}

fn main() -> ExitCode {
    start().unwrap_or_else(|error| {
        log(error);
        ExitCode::FAILURE
    })
}

/// Nobody on another PC reaches the program.
fn listen(port: u16) -> io::Result<TcpListener> {
    TcpListener::bind(("127.0.0.1", port))
}

/// The compared pages have a port of their own: beside the program's port the next one when it is free, so that a page
/// that stays open while the server is started again may still show them (its policy names the port), else any.
fn listen_for_pages(port: u16) -> io::Result<TcpListener> {
    if port == PORT {
        return listen(PORT + 1).or_else(|_| listen(0));
    }
    listen(0)
}

fn start() -> Result<ExitCode, Box<dyn Error>> {
    let port = asked_port()?;
    let page = resources::page();
    let with_parent = env::args().any(|one| one == "--with-parent");
    let (listener, taken) = match listen(port) {
        Err(error) if error.kind() == ErrorKind::AddrInUse => {
            log(format!(
                "Port {port} is taken by another program: AI access is off until it is free."
            ));
            // the window opens all the same and says why (docs/SPEC.md, "Installing and running")
            if page.is_none() || !with_parent {
                return Ok(ExitCode::FAILURE);
            }
            (listen(0)?, Some(port))
        }
        bound => (bound?, None),
    };
    let own = listener.local_addr()?.port();
    let pages = listen_for_pages(port)?;
    let at = pages.local_addr()?.port();
    // in development Vite serves the program's page, at a port of its own (scripts/program-server.ts)
    let vite = env::var("DESIGN_SYSTEM_SCREENS_PORT").ok();
    let vite = vite.and_then(|port| port.parse().ok());
    let program = Arc::new(Program::new(&settings_folder()?));
    let end = Arc::new(Notify::new());
    if with_parent {
        let end = end.clone();
        thread::Builder::new()
            .stack_size(64 * 1024)
            .spawn(move || end_with_parent(&end))?;
    }
    let server = Server {
        program,
        page,
        port: own,
        pages: Pages::new(at, [own].into_iter().chain(vite)),
        taken,
    };
    writeln!(
        io::stdout(),
        "design-system: http://127.0.0.1:{own} (agents: http://127.0.0.1:{port}{MCP_PATH}, \
        pages: http://127.0.0.1:{at})"
    )?;
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .max_blocking_threads(AT_ONCE)
        .build()?
        .block_on(http::serve(listener, pages, server, &end))?;
    // what still runs only reads: nobody waits for it
    exit(0)
}

fn end_with_parent(end: &Notify) {
    let mut input = io::stdin().lock();
    let mut read = [0; 64];
    while !matches!(input.read(&mut read), Ok(0) | Err(_)) {}
    end.notify_one();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_program_listens_on_this_pc_alone() {
        let listener = listen(0).unwrap();
        let port = listener.local_addr().unwrap().port();
        assert_eq!(
            listener.local_addr().unwrap().to_string(),
            format!("127.0.0.1:{port}")
        );
    }
}
