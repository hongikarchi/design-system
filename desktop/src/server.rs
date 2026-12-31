//! The program's server, a hidden child process. It ends when its input closes: on `stop`, and also when this program is
//! killed, since the system then closes what it held.
use std::{
    fs,
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, Command, Stdio},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

use crate::paths;

/// Far longer than a write takes: only a server that hangs is still there then.
const STOP_WITHIN: Duration = Duration::from_secs(120);

pub enum Said {
    /// The address of its page.
    Ready(String),
    /// It ended, or did not start: its last line of error, or its exit code.
    Ended(String),
}

pub struct Server {
    child: Child,
    input: Option<ChildStdin>,
}

impl Server {
    /// Starts it; what it says comes on another thread.
    pub fn start(tell: impl Fn(Said) + Send + 'static) -> Result<Server, String> {
        let program = paths::server();
        let mut command = Command::new(&program);
        command
            .arg("--with-parent")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            // meant for the person's own Node, not for this one
            .env_remove("NODE_OPTIONS")
            .env_remove("NODE_PATH");
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command
                .creation_flags(CREATE_NO_WINDOW)
                .current_dir(program.parent().unwrap_or(&program));
        }
        #[cfg(target_os = "macos")]
        command.env("PATH", terminal_path());
        let mut child = command
            .spawn()
            .map_err(|error| format!("서버를 켜지 못했습니다: {error}"))?;
        let input = child.stdin.take();
        let last = Arc::new(Mutex::new(String::from("서버가 멈췄습니다")));
        let errors = child.stderr.take().map(|errors| {
            let last = last.clone();
            thread::spawn(move || {
                for line in BufReader::new(errors).lines().map_while(Result::ok) {
                    log(&line);
                    *last.lock().unwrap() = line;
                }
            })
        });
        if let Some(output) = child.stdout.take() {
            thread::spawn(move || {
                for line in BufReader::new(output).lines().map_while(Result::ok) {
                    if let Some(at) = address(&line) {
                        tell(Said::Ready(at.to_owned()));
                    }
                }
                // its output closes as it ends
                if let Some(errors) = errors {
                    let _ = errors.join();
                }
                tell(Said::Ended(last.lock().unwrap().clone()));
            });
        }
        Ok(Server { child, input })
    }

    /// Ends the server and waits until it has, so that a write that has begun is not cut off. It bounds the rest itself
    /// (server/src/http.rs). One that hangs is ended by force.
    pub fn stop(&mut self) {
        self.input = None;
        let end = Instant::now() + STOP_WITHIN;
        while matches!(self.child.try_wait(), Ok(None)) {
            if Instant::now() > end {
                let _ = self.child.kill();
                let _ = self.child.wait();
                return;
            }
            thread::sleep(Duration::from_millis(20));
        }
    }
}

/// `design-system: http://127.0.0.1:47180 (agents: …)` is its first line of output.
fn address(line: &str) -> Option<&str> {
    let at = line
        .strip_prefix("design-system: ")?
        .split_whitespace()
        .next()?;
    at.starts_with("http://127.0.0.1:").then_some(at)
}

/// What the server says went wrong, in logs/server.log of the settings folder. The program goes on without its log.
fn log(line: &str) {
    let folder = paths::data().join("logs");
    let _ = fs::create_dir_all(&folder);
    if let Ok(mut file) = fs::File::options()
        .create(true)
        .append(true)
        .open(folder.join("server.log"))
    {
        let _ = writeln!(file, "{line}");
    }
}

/// An app opened from Finder looks for programs in the system's folders only; the person's git may lie elsewhere, where
/// their terminal finds it.
#[cfg(target_os = "macos")]
fn terminal_path() -> String {
    const USUAL: &str = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let Ok(mut asked) = Command::new(shell)
        .args(["-ilc", "printf '\\n%s' \"$PATH\""])
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
    else {
        return USUAL.into();
    };
    let end = Instant::now() + Duration::from_secs(5);
    while matches!(asked.try_wait(), Ok(None)) {
        if Instant::now() > end {
            let _ = asked.kill();
            let _ = asked.wait();
            return USUAL.into();
        }
        thread::sleep(Duration::from_millis(20));
    }
    // what a start-up file prints comes first; the path is the last line
    let said = asked
        .wait_with_output()
        .map(|out| String::from_utf8_lossy(&out.stdout).into_owned())
        .unwrap_or_default();
    match said.lines().last().filter(|path| path.contains('/')) {
        Some(path) => format!("{path}:{USUAL}"),
        None => USUAL.into(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_the_address_from_the_first_line() {
        let line = "design-system: http://127.0.0.1:47180 (agents: http://127.0.0.1:47180/mcp)";
        assert_eq!(super::address(line), Some("http://127.0.0.1:47180"));
        assert_eq!(super::address("design-system: ready"), None);
    }
}
