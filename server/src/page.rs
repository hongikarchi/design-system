//! The program's own page, as Vite built it.

use crate::http::respond;
use crate::js::{path, uri};
use axum::body::Body;
use axum::http::{Method, StatusCode};
use axum::response::Response;
use std::fs;
use std::path::{MAIN_SEPARATOR_STR, Path};

const TEXT: &str = "text/plain; charset=utf-8";
/// The page loads nothing from elsewhere: a project's value that names an address on the web is not fetched either. The
/// one handler a sample has in its markup is let through: `return false` (src/lib/ui/topics/dark-patterns.ts).
/// The frames it shows are the pages it compares, at their own address (pages.rs).
const POLICY: &str = "default-src 'self'; \
    script-src 'self' 'unsafe-hashes' 'sha256-GZIcz60Uwd6wT3vaYke/atSr53TehbYAPepOa3d03Vw='; \
    style-src 'self' 'unsafe-inline'; \
    img-src 'self' data: blob:; \
    font-src 'self' data:; \
    object-src 'none'; \
    base-uri 'none'; \
    frame-ancestors 'self'; \
    frame-src ";

fn kind(extension: &str) -> &'static str {
    match extension {
        ".html" => "text/html; charset=utf-8",
        ".js" => "text/javascript; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".json" => "application/json; charset=utf-8",
        ".svg" => "image/svg+xml",
        ".png" => "image/png",
        ".jpg" => "image/jpeg",
        ".webp" => "image/webp",
        ".woff2" => "font/woff2",
        ".txt" => TEXT,
        _ => "application/octet-stream",
    }
}

/// Answers with a file of the page. An address without a file of its own is one of the page's screens. `frames` is the
/// one address it may show in a frame.
pub fn send(folder: &Path, method: &Method, at: &str, frames: &str) -> Response {
    let nothing = |status: StatusCode| {
        let headers = [("content-type", TEXT), ("cache-control", "no-store")];
        respond(status, &headers, Body::empty())
    };
    if method != Method::GET && method != Method::HEAD {
        return nothing(StatusCode::METHOD_NOT_ALLOWED);
    }
    let Some(asked) = uri::decode(at) else {
        return nothing(StatusCode::BAD_REQUEST);
    };
    // `..` never leads above the folder: what is asked for begins at it
    let mut parts: Vec<&str> = Vec::new();
    for part in asked.split(['/', '\\']) {
        match part {
            "" | "." => {}
            ".." => drop(parts.pop()),
            // a drive, or a second content of a file: either would lead out of the folder
            name if name.contains(':') => return nothing(StatusCode::NOT_FOUND),
            name => parts.push(name),
        }
    }
    let extension = path::extension(parts.last().unwrap_or(&""));
    if extension.is_empty() {
        parts = vec!["index.html"];
    }
    let extension = path::extension(parts[parts.len() - 1]);
    let Ok(bytes) = fs::read(folder.join(parts.join(MAIN_SEPARATOR_STR))) else {
        return nothing(StatusCode::NOT_FOUND);
    };
    // a built file's name changes with its content; the rest is asked for again, as an update may have changed it
    let built = parts.len() == 2 && parts[0] == "assets";
    let kept = if built {
        "max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    let mut headers = vec![
        ("content-type", kind(&extension.to_lowercase())),
        ("cache-control", kept),
        ("x-content-type-options", "nosniff"),
    ];
    let policy = format!("{POLICY}{frames}");
    if extension == ".html" {
        headers.push(("content-security-policy", &policy));
    }
    respond(StatusCode::OK, &headers, bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_what_lies_in_the_folder_is_sent() {
        let folder =
            std::env::temp_dir().join(format!("design-system-page-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        for file in ["index.html", "a b.txt"] {
            fs::write(folder.join(file), file).unwrap();
        }
        let beside = folder.with_extension("txt");
        fs::write(&beside, "beside").unwrap();
        let name = beside.file_name().unwrap().to_string_lossy();
        let whole = beside.to_string_lossy();
        for (at, status) in [
            ("/", 200),
            ("/projects/x", 200),
            ("/a%20b.txt", 200),
            ("/../..%2F..%5C/a%20b.txt", 200),
            ("/gone.txt", 404),
            ("/%", 400),
            ("/a%20b.txt::$DATA", 404),
            ("/C:/Windows/win.ini", 404),
            (&format!("/../{name}"), 404),
            (&format!("/{whole}"), 404),
            (&format!("/x/../{whole}"), 404),
        ] {
            let sent = send(&folder, &Method::GET, at, "").status();
            assert_eq!(sent.as_u16(), status, "{at}");
        }
        fs::remove_file(beside).unwrap();
        fs::remove_dir_all(folder).unwrap();
    }
}
