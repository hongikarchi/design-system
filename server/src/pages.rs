//! The address of the pages 화면 비교 compares (docs/rust-server.md, "The address of compared pages"). A project's page
//! runs its own scripts, so it has an origin of its own, and nothing but such pages is answered there.

use crate::errors::{Refusal, refuse};
use crate::http::{Server, as_it_is_now, aside, field, read_body, refused, respond, status};
use crate::js::{json, path, random, uri};
use crate::program::Program;
use crate::project::files::{read_bytes, text_in};
use crate::project::git::project_files;
use crate::write::target::real_file;
use axum::extract::{Request, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::response::Response;
use serde_json::{Value, json};
use std::sync::Arc;

/// What a page is given to tell of itself: the program's page cannot read into it.
const MEASURE: &str = include_str!("../../contracts/measure.js");

/// Where the pages are, and who may show them.
pub struct Pages {
    pub port: u16,
    /// The first part of every path, another one at each start.
    key: String,
    /// The addresses of the program's own page.
    screens: Vec<String>,
}

fn names(port: u16) -> [String; 2] {
    [format!("127.0.0.1:{port}"), format!("localhost:{port}")]
}

impl Pages {
    /// `screens` are the ports the program's page is at.
    pub fn new(port: u16, screens: impl IntoIterator<Item = u16>) -> Self {
        let screens = screens.into_iter().flat_map(names);
        Pages {
            port,
            key: random::uuid(),
            screens: screens.map(|name| format!("http://{name}")).collect(),
        }
    }

    /// What the program's page asks for before it shows a page.
    pub fn told(&self) -> Value {
        json!({ "port": self.port, "key": self.key })
    }

    /// The origin of the pages for the program's page at this `Host`: the same name, so that both are one site.
    pub fn origin(&self, host: &str) -> String {
        let name = host.split(':').next().unwrap_or_default();
        format!("http://{name}:{}", self.port)
    }

    /// Whether a request may come from here: this address's own name, and one of its own pages, or the program's page
    /// (another port, so the same site) that opens one in a frame.
    fn is_own(&self, headers: &HeaderMap) -> bool {
        let is = |name: &str, value: &str| field(headers, name).as_deref() == Some(value);
        let host = field(headers, "host").unwrap_or_default();
        let framed = is("sec-fetch-dest", "iframe") && is("sec-fetch-mode", "navigate");
        names(self.port).contains(&host)
            && field(headers, "origin").is_none_or(|origin| origin == format!("http://{host}"))
            && field(headers, "sec-fetch-site")
                .is_none_or(|site| site == "same-origin" || site == "same-site" && framed)
    }

    /// Writes `measure.js` into a page, before all of its own and after the doctype, without which it would be laid out
    /// by other rules. So early no policy of the page's own holds yet. It takes itself out of the page as it runs.
    fn measured(&self, page: &str) -> String {
        let (before, after) = page.split_at(doctype_end(page));
        format!("{before}{}{after}", self.script(true))
    }

    /// `there`: whether the page is; one that is not says so.
    fn script(&self, there: bool) -> String {
        let measure = MEASURE.replace("export function", "function");
        let screens = json::text(&self.screens);
        format!("<script>(() => {{\n{measure}answer({screens}, {there});\n}})();</script>")
    }
}

/// Where a page's doctype ends, or 0 when it has none. What may stand before it are spaces, comments and `<?xml …?>`.
fn doctype_end(page: &str) -> usize {
    let mut rest = page;
    loop {
        rest = rest.trim_start_matches(['\u{feff}', ' ', '\t', '\n', '\r', '\u{c}']);
        let end = if rest.starts_with("<!--") { "-->" } else { ">" };
        let Some(length) = rest.find(end).map(|at| at + end.len()) else {
            return 0;
        };
        let passed = page.len() - rest.len() + length;
        if rest
            .get(..9)
            .is_some_and(|start| start.eq_ignore_ascii_case("<!doctype"))
        {
            return passed;
        }
        if !rest.starts_with("<!--") && !rest.starts_with("<?") {
            return 0;
        }
        rest = &page[passed..];
    }
}

pub async fn answer(State(server): State<Arc<Server>>, request: Request) -> Response {
    let (asked, body) = request.into_parts();
    // the connection is of use for a second request only when all of the first one was read
    tokio::spawn(read_body(body, 0));
    let pages = &server.pages;
    let at = asked.uri.path().strip_prefix('/').unwrap_or_default();
    let mut response = if !pages.is_own(&asked.headers) {
        let error = refuse("invalid_input", "Not from this address.");
        refused(StatusCode::FORBIDDEN, &error)
    } else if let Some(at) = at
        .strip_prefix(&*pages.key)
        .and_then(|at| at.strip_prefix('/'))
    {
        if asked.method == Method::GET || asked.method == Method::HEAD {
            let (server, at) = (server.clone(), at.to_owned());
            aside(move || page(&server, &at))
                .await
                .unwrap_or_else(|error| refused(status(&error), &error))
        } else {
            let error = refuse("invalid_input", "A page is asked for with GET.");
            refused(StatusCode::METHOD_NOT_ALLOWED, &error)
        }
    } else {
        let error = refuse("invalid_input", "Nothing is served here.");
        refused(StatusCode::NOT_FOUND, &error)
    };
    // a page may frame another of its own; besides those, the program's page alone
    let policy = format!("frame-ancestors 'self' {}", pages.screens.join(" "));
    let policy = HeaderValue::try_from(policy).expect("addresses are a header's value");
    let headers = response.headers_mut();
    headers.insert(header::CONTENT_SECURITY_POLICY, policy);
    response
}

fn page(server: &Server, at: &str) -> Response {
    let pages = &server.pages;
    // a project's page may name `100%.png` as it is: a browser sends such a % unescaped
    let parts: Vec<String> = at.split('/').map(uri::unescape).collect();
    let file = parts.get(3..).unwrap_or_default().join("/");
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
    let is_page = kind.starts_with("text/html");
    match read(&server.program, &parts, &file) {
        Ok(bytes) => {
            let measured = text_in(&bytes)
                .filter(|_| is_page)
                .map(|text| pages.measured(text));
            let bytes = measured.map_or(bytes, String::into_bytes);
            respond(StatusCode::OK, &as_it_is_now(kind), bytes)
        }
        Err(error) => {
            // what has no status of its own is told as a page that is not there
            let status = match status(&error) {
                StatusCode::CONFLICT => StatusCode::NOT_FOUND,
                status => status,
            };
            if is_page {
                respond(status, &as_it_is_now(kind), pages.script(false))
            } else {
                refused(status, &error)
            }
        }
    }
}

/// A project's file as it is now, or as it was before a write of `create_values_from_code`: only files git tracks under
/// the project's root and those the write made, and none that a link leads to outside of it.
fn read(program: &Program, parts: &[String], file: &str) -> Result<Vec<u8>, Refusal> {
    let _call = program.work.begin();
    let part = |at: usize| parts.get(at).map_or("", String::as_str);
    let (id, write, when) = (part(0), part(1), part(2));
    let root = program.projects.open(id)?.root;
    // a file the write made is not tracked yet
    let before = program.writes.before(id, write, file)?;
    let is_known = matches!(when, "before" | "now")
        && (before.is_some() || project_files(&root)?.tracked().any(|one| one == file));
    let bytes = match before {
        _ if !is_known => None,
        Some(before) if when == "before" => before,
        _ => match real_file(&root, file) {
            Some(real) => read_bytes(&root, &real)?,
            None => None,
        },
    };
    bytes.ok_or_else(|| refuse("invalid_input", "No such file of the project."))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_page_is_measured_from_right_after_its_doctype() {
        for (before, after) in [
            ("<!doctype html>", "\n<html lang=\"ko\">"),
            ("\u{feff}<!-- > -->\n<!DOCTYPE html PUBLIC \"x\">", "<html>"),
            ("<?xml version=\"1.0\"?>\n<!DOCTYPE html>", ""),
            ("", "<p>할인</p><!doctype html>"),
            ("", "<!-- no end"),
            ("", ""),
        ] {
            assert_eq!(doctype_end(&format!("{before}{after}")), before.len());
        }
    }

    #[test]
    fn what_a_page_is_given_ends_where_it_ends() {
        let script = Pages::new(1, [2]).script(true);
        assert_eq!(script.matches("</script").count(), 1);
        assert!(!script.contains("<!--") && !script.contains("export "));
    }
}
