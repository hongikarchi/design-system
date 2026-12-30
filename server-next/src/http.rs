//! The program's address (ADR-004): the API for the screen and the MCP server for agents, on 127.0.0.1 only. There is no
//! sign-in, so what keeps other web pages out is here: the Host and Origin checks, and JSON bodies only.

use crate::errors::{Refusal, failed, refuse};
use crate::js::{json, path, uri};
use crate::operations::registry::{Operation, operation};
use crate::program::Program;
use crate::project::files::read_bytes;
use crate::project::git::project_files;
use crate::{checkout, mcp, page, stream};
use axum::Router;
use axum::body::{Body, BodyDataStream};
use axum::extract::{Request, State};
use axum::http::request::Parts;
use axum::http::{HeaderMap, Method, StatusCode, header};
use axum::response::Response;
use axum::serve::Listener;
use futures_core::Stream;
use serde_json::{Value, json};
use std::future::{IntoFuture, pending, poll_fn};
use std::io;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Notify, mpsc};
use tokio::time::sleep;

pub const API_PATH: &str = "/api/v1";
pub const MCP_PATH: &str = "/mcp";
const LARGEST_BODY: usize = 1024 * 1024;
/// How long the end waits for calls that still run. A write is waited for longer: the window ends no server itself.
const LONGEST_END: Duration = Duration::from_secs(10);

/// What a server answers with.
pub struct Server {
    pub program: Arc<Program>,
    /// The folder of the program's built page, when this server serves it.
    pub page: Option<PathBuf>,
    pub port: u16,
    /// Another program has the program's own port, this one: the page alone is served then, at a free port. It says that
    /// AI access is off and why, and nothing can be read or written until the program is started again.
    pub taken: Option<u16>,
}

/// The connections as another task takes them. When it is over no more come, and those that are open stay so: axum ends
/// them all with its own listener.
struct Taken(mpsc::Receiver<TcpStream>);

impl Listener for Taken {
    type Io = TcpStream;
    type Addr = ();

    async fn accept(&mut self) -> (TcpStream, ()) {
        match self.0.recv().await {
            Some(connection) => (connection, ()),
            None => pending().await,
        }
    }

    fn local_addr(&self) -> io::Result<()> {
        Ok(())
    }
}

/// Answers until `end` is told. Then it takes no new connection, and waits for the calls and the writes that have begun;
/// what comes in on an open connection meanwhile is answered too.
pub async fn serve(
    listener: std::net::TcpListener,
    server: Server,
    end: &Notify,
) -> io::Result<()> {
    let program = server.program.clone();
    listener.set_nonblocking(true)?;
    let mut listener = TcpListener::from_std(listener)?;
    let (sender, taken) = mpsc::channel(1);
    let taking = tokio::spawn(async move {
        loop {
            let (connection, _) = Listener::accept(&mut listener).await;
            let _ = connection.set_nodelay(true);
            let _ = sender.send(connection).await;
        }
    });
    let router = Router::new().fallback(answer).with_state(Arc::new(server));
    tokio::spawn(axum::serve(Taken(taken), router).into_future());
    // nobody may ask for anything for hours
    let held = program.clone();
    tokio::spawn(async move {
        loop {
            sleep(Duration::from_secs(60)).await;
            held.writes.drop_expired();
        }
    });
    end.notified().await;
    taking.abort();
    loop {
        program.work.settled(LONGEST_END).await;
        // a write that has begun is finished, however long: it changes all its files or none
        if program.writes.are_over() {
            return Ok(());
        }
    }
}

async fn answer(State(server): State<Arc<Server>>, request: Request) -> Response {
    let (asked, body) = request.into_parts();
    let mut body = Some(body);
    let response = answer_from(&server, &asked, &mut body).await;
    if let Some(unread) = body {
        // the connection is of use for a second request only when all of the first one was read
        tokio::spawn(read_body(unread, 0));
    }
    response
}

/// Takes the body out of its place when it is asked for.
async fn answer_from(server: &Server, asked: &Parts, body: &mut Option<Body>) -> Response {
    if !is_own(&asked.headers, server.port) {
        return refused(
            StatusCode::FORBIDDEN,
            &refuse("invalid_input", "Not from this address."),
        );
    }
    let at = asked.uri.path().to_owned();
    let operation = at
        .strip_prefix(API_PATH)
        .filter(|rest| rest.starts_with('/'));
    if server.taken.is_none() && at == MCP_PATH {
        let body = body.take().unwrap_or_default();
        return mcp::answer(server.program.clone(), asked, body).await;
    }
    if let Some(operation) = operation {
        return answer_api(server, operation, asked, body).await;
    }
    match server.page.clone() {
        Some(folder) => {
            let method = asked.method.clone();
            let sent = move || page::send(&folder, &method, &at);
            aside(sent)
                .await
                .unwrap_or_else(|error| refused(status(&error), &error))
        }
        None => refused(
            StatusCode::NOT_FOUND,
            &refuse("invalid_input", "Nothing is served here."),
        ),
    }
}

async fn answer_api(server: &Server, at: &str, asked: &Parts, body: &mut Option<Body>) -> Response {
    if let Some(port) = server.taken {
        if at == "/ai_access" {
            return send(
                StatusCode::OK,
                json::text(&json!({ "on": false, "port": port, "why": "port_taken" })),
            );
        }
        return refused(
            StatusCode::SERVICE_UNAVAILABLE,
            &refuse("unreachable", "The program has no port to answer at."),
        );
    }
    if asked.method == Method::GET {
        if at == "/ai_access" {
            let access = json!({ "on": true, "port": server.port });
            let mut response = send(StatusCode::OK, json::text(&access));
            let mark = checkout::mark()
                .parse()
                .expect("a mark is a header's value");
            response.headers_mut().insert(checkout::HEADER, mark);
            return response;
        }
        // what the program's window asks before it ends the program by itself for a newer version
        if at == "/quiet" {
            let Program { work, writes, .. } = &*server.program;
            let quiet = json!({ "seconds": work.quiet(), "undo": writes.undoable() });
            return send(StatusCode::OK, json::text(&quiet));
        }
        if at == "/events" {
            return events(&server.program);
        }
        if at.starts_with("/pages/") {
            let (program, at) = (server.program.clone(), at.to_owned());
            let sent = aside(move || project_file(&program, &at)).await;
            return sent.flatten().unwrap_or_else(|error| {
                // what has no status of its own is told as a page that is not there
                let status = match status(&error) {
                    StatusCode::CONFLICT => StatusCode::NOT_FOUND,
                    status => status,
                };
                refused(status, &error)
            });
        }
    }
    let Some(operation) = operation(&at[1..]) else {
        return refused(
            StatusCode::NOT_FOUND,
            &refuse("invalid_input", "No such operation."),
        );
    };
    if asked.method != Method::POST {
        return refused(
            StatusCode::METHOD_NOT_ALLOWED,
            &refuse("invalid_input", "An operation is called with POST."),
        );
    }
    match run(&server.program, operation, &asked.headers, body).await {
        Ok(answer) => send(StatusCode::OK, answer),
        Err(error) => refused(status(&error), &error),
    }
}

/// A project's file as it is now, or as it was before a write of `create_values_from_code`, for the comparison of its
/// screens (docs/SPEC.md, "API and MCP tools"): only files git tracks under the project's root, and those the write made.
fn project_file(program: &Program, at: &str) -> Result<Response, Refusal> {
    let _call = program.work.begin();
    // a project's page may name `100%.png` as it is: a browser sends such a % unescaped
    let mut parts = at.split('/').skip(2).map(uri::unescape);
    let mut next = || parts.next().unwrap_or_default();
    let (id, write, when) = (next(), next(), next());
    let file = parts.collect::<Vec<_>>().join("/");
    let root = program.projects.open(&id)?.root;
    // a file the write made is not tracked yet
    let before = program.writes.before(&id, &write, &file)?;
    let is_known = matches!(&*when, "before" | "now")
        && (before.is_some() || project_files(&root)?.tracked().any(|one| one == file));
    let bytes = match before {
        _ if !is_known => None,
        Some(before) if when == "before" => before,
        _ => read_bytes(&root, &file)?,
    };
    let bytes = bytes.ok_or_else(|| refuse("invalid_input", "No such file of the project."))?;
    let kind = match &*path::extension(path::name_of(&file)).to_lowercase() {
        ".html" | ".htm" => "text/html; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".js" | ".mjs" => "text/javascript; charset=utf-8",
        ".svg" => "image/svg+xml",
        ".png" => "image/png",
        ".jpg" | ".jpeg" => "image/jpeg",
        ".gif" => "image/gif",
        ".webp" => "image/webp",
        ".woff2" => "font/woff2",
        ".woff" => "font/woff",
        _ => "application/octet-stream",
    };
    Ok(respond(StatusCode::OK, &as_it_is_now(kind), bytes))
}

/// The event stream: each event as one `data:` line of JSON, and a line now and then that keeps the connection.
fn events(program: &Arc<Program>) -> Response {
    let first = stream::told(program.listen(), ":\n\n", Duration::from_secs(25));
    respond(
        StatusCode::OK,
        &as_it_is_now("text/event-stream; charset=utf-8"),
        first,
    )
}

async fn run(
    program: &Arc<Program>,
    operation: &'static Operation,
    headers: &HeaderMap,
    body: &mut Option<Body>,
) -> Result<String, Refusal> {
    // a page elsewhere can send a plain form here without asking; JSON it cannot
    let kind = field(headers, "content-type")
        .unwrap_or_default()
        .to_ascii_lowercase();
    let json_only = kind.strip_prefix("application/json");
    if !json_only
        .is_some_and(|rest| !rest.starts_with(|c: char| c.is_ascii_alphanumeric() || c == '_'))
    {
        return Err(refuse(
            "invalid_input",
            "The input is sent as application/json.",
        ));
    }
    let input = read_input(body.take().unwrap_or_default()).await?;
    let program = program.clone();
    aside(move || operation.ask(&program, input)).await?
}

async fn read_input(body: Body) -> Result<Value, Refusal> {
    let bytes = read_body(body, LARGEST_BODY)
        .await?
        .ok_or_else(|| refuse("invalid_input", "The input is larger than 1 MB."))?;
    let text = String::from_utf8_lossy(&bytes);
    if text.trim_matches(crate::js::number::is_space).is_empty() {
        return Ok(json!({}));
    }
    json::parse(&text).map_err(|_| refuse("invalid_input", "The input is not valid JSON."))
}

/// Does what reads files or takes a while on a thread of its own, to its end also when nobody waits for it any more.
pub async fn aside<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, Refusal> {
    tokio::task::spawn_blocking(work).await.map_err(failed)
}

/// A request's body, or nothing when it is larger than this. It is read to its end all the same: a connection that is
/// closed before that may lose the answer.
pub async fn read_body(body: Body, largest: usize) -> Result<Option<Vec<u8>>, Refusal> {
    let mut stream: BodyDataStream = body.into_data_stream();
    let mut read = Some(Vec::new());
    while let Some(piece) = poll_fn(|cx| Pin::new(&mut stream).poll_next(cx)).await {
        let piece = piece.map_err(failed)?;
        read = read.filter(|read: &Vec<u8>| read.len() + piece.len() <= largest);
        if let Some(read) = &mut read {
            read.extend_from_slice(&piece);
        }
    }
    Ok(read)
}

/// A header's value, or nothing. One sent several times counts as a list, but for the two that have one value only.
pub fn field(headers: &HeaderMap, name: &str) -> Option<String> {
    // a byte is a character, as JavaScript's servers read them
    let text = |bytes: &[u8]| bytes.iter().map(|&byte| byte as char).collect::<String>();
    let mut all = headers
        .get_all(name)
        .iter()
        .map(|value| text(value.as_bytes()));
    if name == "host" || name == "content-type" {
        return all.next();
    }
    all.reduce(|list, one| list + ", " + &one)
}

/// Whether a request may come from here: this server's own name (a page elsewhere may point its own name at 127.0.0.1),
/// and no page but this server's own. A program that is not a browser sends no Origin.
fn is_own(headers: &HeaderMap, port: u16) -> bool {
    let host = field(headers, "host").unwrap_or_default();
    let origin = field(headers, "origin");
    let site = field(headers, "sec-fetch-site");
    [format!("127.0.0.1:{port}"), format!("localhost:{port}")].contains(&host)
        && origin.is_none_or(|origin| origin == format!("http://{host}"))
        && site.is_none_or(|site| site == "same-origin" || site == "none")
}

fn status(error: &Refusal) -> StatusCode {
    match error.code {
        "project_not_found" | "value_not_found" | "part_not_found" | "preset_not_found"
        | "look_not_found" => StatusCode::NOT_FOUND,
        "invalid_input" | "invalid_value" => StatusCode::BAD_REQUEST,
        "outside_project" => StatusCode::FORBIDDEN,
        "write_failed" | "failed" => StatusCode::INTERNAL_SERVER_ERROR,
        "not_there" => StatusCode::NOT_IMPLEMENTED,
        _ => StatusCode::CONFLICT,
    }
}

fn refused(status: StatusCode, error: &Refusal) -> Response {
    send(status, json::text(error))
}

fn send(status: StatusCode, json: String) -> Response {
    respond(
        status,
        &as_it_is_now("application/json; charset=utf-8"),
        json,
    )
}

/// The headers of an answer that nobody may keep.
fn as_it_is_now(kind: &str) -> [(&str, &str); 3] {
    [
        (header::CONTENT_TYPE.as_str(), kind),
        (header::CACHE_CONTROL.as_str(), "no-store"),
        (header::X_CONTENT_TYPE_OPTIONS.as_str(), "nosniff"),
    ]
}

pub fn respond(status: StatusCode, headers: &[(&str, &str)], body: impl Into<Body>) -> Response {
    let mut response = Response::builder().status(status);
    for (name, value) in headers {
        response = response.header(*name, *value);
    }
    response.body(body.into()).expect("the headers are right")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpStream;
    use std::thread;

    #[test]
    fn a_fault_of_the_program_is_told_apart_from_one_of_the_caller() {
        for (code, told) in [
            ("failed", 500),
            ("write_failed", 500),
            ("invalid_input", 400),
            ("outside_project", 403),
            ("part_not_found", 404),
            ("changed_since", 409),
        ] {
            assert_eq!(status(&refuse(code, "")).as_u16(), told, "{code}");
        }
    }

    /// Reads one answer: its first line.
    fn answer(from: &mut TcpStream) -> String {
        let mut read = Vec::new();
        let length = loop {
            let mut byte = [0];
            from.read_exact(&mut byte).unwrap();
            read.push(byte[0]);
            if read.ends_with(b"\r\n\r\n") {
                let head = String::from_utf8_lossy(&read).to_ascii_lowercase();
                let (_, length) = head.split_once("content-length: ").unwrap();
                break length.lines().next().unwrap().parse().unwrap();
            }
        };
        from.read_exact(&mut vec![0; length]).unwrap();
        String::from_utf8_lossy(&read)
            .lines()
            .next()
            .unwrap()
            .into()
    }

    /// A server at a free port, in a thread that is over when the server has ended.
    fn served() -> (Arc<Program>, u16, Arc<Notify>, thread::JoinHandle<()>) {
        let listener = crate::listen(0).unwrap();
        let port = listener.local_addr().unwrap().port();
        let none = std::env::temp_dir().join("design-system-none");
        let program = Arc::new(Program::new(&none));
        let server = Server {
            program: program.clone(),
            page: None,
            port,
            taken: None,
        };
        let end = Arc::new(Notify::new());
        let ended = end.clone();
        let running = thread::spawn(move || {
            let mut runtime = tokio::runtime::Builder::new_current_thread();
            let runtime = runtime.enable_all().build().unwrap();
            runtime.block_on(serve(listener, server, &ended)).unwrap();
        });
        (program, port, end, running)
    }

    fn connect(port: u16) -> io::Result<TcpStream> {
        let to = TcpStream::connect(("127.0.0.1", port))?;
        to.set_read_timeout(Some(Duration::from_secs(20)))?;
        Ok(to)
    }

    fn get(to: &mut TcpStream, port: u16, at: &str) {
        let asked = format!("GET /api/v1/{at} HTTP/1.1\r\nHost: localhost:{port}\r\n\r\n");
        to.write_all(asked.as_bytes()).unwrap();
    }

    #[test]
    fn a_request_refused_before_its_body_came_leaves_the_connection_of_use() {
        let (_, port, ..) = served();
        let mut to = connect(port).unwrap();
        for _ in 0..2 {
            let refused = "POST /api/v1/list_projects HTTP/1.1\r\nHost: elsewhere\r\n\
                Content-Type: application/json\r\nContent-Length: 2\r\n\r\n";
            to.write_all(refused.as_bytes()).unwrap();
            assert_eq!(answer(&mut to), "HTTP/1.1 403 Forbidden");
            to.write_all(b"{}").unwrap();
            get(&mut to, port, "ai_access");
            assert_eq!(answer(&mut to), "HTTP/1.1 200 OK");
        }
    }

    #[test]
    fn the_end_waits_for_the_calls_answers_what_still_comes_in_and_takes_nothing_new() {
        let (program, port, end, running) = served();
        let mut stream = connect(port).unwrap();
        get(&mut stream, port, "events");
        stream.read_exact(&mut [0; 15]).unwrap();
        let mut late = connect(port).unwrap();
        get(&mut late, port, "quiet");
        assert_eq!(answer(&mut late), "HTTP/1.1 200 OK");
        let call = program.work.begin();
        end.notify_one();
        while connect(port).is_ok() {}
        let asked = format!(
            "POST /api/v1/list_projects HTTP/1.1\r\nHost: localhost:{port}\r\n\
            Content-Type: application/json\r\nContent-Length: 2\r\n\r\n{{}}"
        );
        late.write_all(asked.as_bytes()).unwrap();
        assert_eq!(answer(&mut late), "HTTP/1.1 200 OK");
        assert!(!running.is_finished());
        drop(call);
        // the stream is still open
        running.join().unwrap();
    }
}
