//! The program's server, a hidden child process. It ends when its input closes: on `stop`, and also when this program is
//! killed, since the system then closes what it held.
use std::{
    fs,
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    process::{Child, ChildStdin, Command, Stdio},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

use crate::{clock, paths};

/// Far longer than a write takes: only a server that hangs is still there then.
const STOP_WITHIN: Duration = Duration::from_secs(120);

pub enum Said {
    /// The address of its page, and that of the pages 화면 비교 compares.
    Ready(String, Option<String>),
    /// Its last line of error, or its exit code.
    NotStarted(String),
    /// By itself, with this exit code.
    Ended(i32),
    /// As it was asked to.
    Stopped,
}

pub struct Server {
    child: Arc<Mutex<Child>>,
    input: Option<ChildStdin>,
    stopping: Arc<AtomicBool>,
}

impl Server {
    /// Starts it; what it says comes on another thread.
    pub fn start(tell: impl Fn(Said) + Send + 'static) -> Result<Server, String> {
        let program = paths::server();
        if !program.is_file() {
            return Err("서버 파일이 없습니다.".into());
        }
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
        command.envs(PATH.get().map(|path| ("PATH", path)));
        let mut child = command.spawn().map_err(|error| error.to_string())?;
        let input = child.stdin.take();
        let (output, errors) = (child.stdout.take(), child.stderr.take());
        let child = Arc::new(Mutex::new(child));
        let stopping = Arc::new(AtomicBool::new(false));
        let last = Arc::new(Mutex::new(None));
        let hears = {
            let last = last.clone();
            thread::spawn(move || {
                for line in lines(errors).filter(|line| !line.trim().is_empty()) {
                    log(&line);
                    *last.lock().unwrap() = Some(line);
                }
            })
        };
        let (own, asked) = (child.clone(), stopping.clone());
        thread::spawn(move || {
            let mut started = false;
            for line in lines(output) {
                if let (false, Some(at)) = (started, address(&line)) {
                    started = true;
                    tell(Said::Ready(at.to_owned(), pages(&line).map(str::to_owned)));
                }
            }
            // its output closes as it ends
            let _ = hears.join();
            let code = ended(&own);
            tell(if asked.load(Ordering::SeqCst) {
                Said::Stopped
            } else if started {
                Said::Ended(code)
            } else {
                let last = last.lock().unwrap().take();
                Said::NotStarted(last.unwrap_or_else(|| format!("종료 코드 {code}")))
            });
        });
        Ok(Server {
            child,
            input,
            stopping,
        })
    }

    /// Asks the server to end, so that a write that has begun is not cut off; `Said::Stopped` tells when it has. It bounds
    /// the rest itself (server/src/http.rs). One that hangs is ended by force: the program would wait for it with no icon
    /// and no window.
    pub fn stop(&mut self) {
        self.stopping.store(true, Ordering::SeqCst);
        if self.input.take().is_none() {
            return;
        }
        let child = self.child.clone();
        thread::spawn(move || {
            let end = Instant::now() + STOP_WITHIN;
            while Instant::now() < end {
                if !matches!(child.lock().unwrap().try_wait(), Ok(None)) {
                    return;
                }
                thread::sleep(Duration::from_millis(50));
            }
            let _ = child.lock().unwrap().kill();
        });
    }

    /// The same, and waits until it has ended: the system ends the program, and nothing comes after.
    pub fn stop_now(mut self) {
        self.stop();
        ended(&self.child);
    }
}

fn lines(from: Option<impl Read>) -> impl Iterator<Item = String> {
    from.into_iter()
        .flat_map(|from| BufReader::new(from).split(b'\n').map_while(Result::ok))
        .map(|line| String::from_utf8_lossy(&line).trim_end().to_owned())
}

fn ended(child: &Mutex<Child>) -> i32 {
    loop {
        match child.lock().unwrap().try_wait() {
            Ok(None) => {}
            Ok(Some(status)) => return status.code().unwrap_or(-1),
            Err(_) => return -1,
        }
        thread::sleep(Duration::from_millis(20));
    }
}

/// `design-system: http://127.0.0.1:47180 (agents: …)` is its first line of output.
fn address(line: &str) -> Option<&str> {
    own_address(line.strip_prefix("design-system: ")?)
}

fn pages(line: &str) -> Option<&str> {
    own_address(line.split_once(", pages: ")?.1.trim_end_matches(')'))
}

fn own_address(text: &str) -> Option<&str> {
    let at = text.split_whitespace().next()?;
    let port = at.strip_prefix("http://127.0.0.1:")?;
    port.parse::<u16>().ok().map(|_| at)
}

/// What the server answers at this path of its API; None when it does not. Not on the window's own thread.
pub fn ask(origin: &str, path: &str) -> Option<serde_json::Value> {
    let host = origin.strip_prefix("http://")?;
    let within = Duration::from_secs(5);
    let mut asked = TcpStream::connect(host).ok()?;
    asked.set_read_timeout(Some(within)).ok()?;
    asked.set_write_timeout(Some(within)).ok()?;
    // 1.0, whose answer comes in one piece
    write!(asked, "GET {path} HTTP/1.0\r\nHost: {host}\r\n\r\n").ok()?;
    let mut answer = String::new();
    asked.read_to_string(&mut answer).ok()?;
    let (head, body) = answer.split_once("\r\n\r\n")?;
    let good = head.split_whitespace().nth(1) == Some("200");
    good.then(|| serde_json::from_str(body).ok()).flatten()
}

/// What the server says went wrong, in logs/server-YYYY-MM-DD.log of the settings folder. The program goes on without
/// its log.
fn log(line: &str) {
    let folder = paths::data().join("logs");
    let _ = fs::create_dir_all(&folder);
    let (date, time) = clock::local();
    if let Ok(mut file) = fs::File::options()
        .create(true)
        .append(true)
        .open(folder.join(format!("server-{date}.log")))
    {
        let _ = writeln!(file, "{time} {line}");
    }
}

/// An app opened from Finder looks for programs in the system's folders only; the person's git may lie elsewhere, where
/// their terminal finds it.
#[cfg(target_os = "macos")]
static PATH: std::sync::OnceLock<String> = std::sync::OnceLock::new();

#[cfg(target_os = "macos")]
pub fn knows_path() -> bool {
    PATH.get().is_some()
}

/// On a thread of its own: what the person's shell does as it starts may take long.
#[cfg(target_os = "macos")]
pub fn ask_path(then: impl FnOnce() + Send + 'static) {
    thread::spawn(move || {
        PATH.get_or_init(terminal_path);
        then();
    });
}

#[cfg(target_os = "macos")]
fn terminal_path() -> String {
    const MARK: &str = "design-system-path:";
    const USUAL: &str = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";
    let shell = std::env::var("SHELL")
        .ok()
        .filter(|own| !own.is_empty())
        .unwrap_or_else(|| "/bin/zsh".into());
    let Ok(mut asked) = Command::new(shell)
        .args(["-ilc", &format!("printf '\\n{MARK}%s\\n' \"$PATH\"")])
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
    else {
        return USUAL.into();
    };
    // up to that line and no further: what a start-up file left running may hold the output open for good
    let output = asked.stdout.take();
    let (say, hears) = std::sync::mpsc::channel();
    thread::spawn(move || {
        let path = lines(output).find_map(|line| line.strip_prefix(MARK).map(str::to_owned));
        let _ = say.send(path);
    });
    let path = hears.recv_timeout(Duration::from_secs(5)).ok().flatten();
    let _ = asked.kill();
    let _ = asked.wait();
    match path.filter(|path| path.contains('/')) {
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
        assert_eq!(
            super::pages("x (agents: y, pages: http://127.0.0.1:5)"),
            Some("http://127.0.0.1:5")
        );
        assert_eq!(super::pages(line), None);
        assert_eq!(super::address("design-system: ready"), None);
        assert_eq!(super::address("design-system: http://127.0.0.1:4@x"), None);
    }
}
