//! Claude's and Codex's way in (ADR-004): one tool per operation, each the same call the API makes. The protocol has two
//! forms: until 2025-11-25 a client opens with `initialize` and every answer is a stream of events; since 2026-07-28 each
//! request says what it is, and its answer is plain JSON. No session is kept in either.

mod newer;
mod older;
mod route;
mod shapes;
mod tools;

use crate::http::{field, read_body, respond};
use crate::js::json;
use crate::program::Program;
use crate::stream;
use axum::body::Body;
use axum::extract::Request;
use axum::http::{Method, StatusCode};
use axum::response::Response;
use route::{Form, Headers};
use serde_json::{Value, json};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc::UnboundedReceiver;

const LARGEST_BODY: usize = 4 * 1024 * 1024;

// JSON-RPC's own numbers for what went wrong, and the protocol's
const NOT_JSON: i64 = -32700;
const NO_REQUEST: i64 = -32600;
const NO_METHOD: i64 = -32601;
const WRONG_PARAMS: i64 = -32602;
const FAILED: i64 = -32603;
const REFUSED: i64 = -32000;
const HEADERS_DISAGREE: i64 = -32020;
const NO_SUCH_VERSION: i64 = -32022;

/// What went wrong, as the protocol says it.
struct Fault {
    code: i64,
    message: String,
    data: Option<Value>,
}

impl Fault {
    fn new(code: i64, message: impl Into<String>) -> Self {
        Fault {
            code,
            message: message.into(),
            data: None,
        }
    }

    fn with(self, data: Value) -> Self {
        Fault {
            data: Some(data),
            ..self
        }
    }

    fn into_json(self) -> Value {
        let mut error = json!({ "code": self.code, "message": self.message });
        if let Some(data) = self.data {
            error["data"] = data;
        }
        error
    }

    /// The answer to a request that was understood.
    fn answer(self, id: &Value) -> Value {
        json!({ "jsonrpc": "2.0", "id": id, "error": self.into_json() })
    }
}

pub async fn answer(program: Arc<Program>, request: Request) -> Response {
    let (head, body) = request.into_parts();
    let headers = &head.headers;
    let read = match read_body(body, LARGEST_BODY).await {
        Ok(read) => read,
        Err(_) => {
            let fault = Fault::new(NOT_JSON, "Parse error: the request body could not be read");
            return refuse(StatusCode::BAD_REQUEST, fault, &Value::Null);
        }
    };
    let Some(bytes) = read else {
        let fault = Fault::new(
            REFUSED,
            format!("Payload Too Large: Request body must not exceed {LARGEST_BODY} bytes"),
        );
        return refuse(StatusCode::PAYLOAD_TOO_LARGE, fault, &Value::Null);
    };
    if head.method != Method::POST {
        let fault = Fault::new(REFUSED, "Method not allowed.");
        let mut response = refuse(StatusCode::METHOD_NOT_ALLOWED, fault, &Value::Null);
        response
            .headers_mut()
            .insert("allow", "POST".parse().expect("a header's value"));
        return response;
    }
    let kind = field(headers, "content-type").unwrap_or_default();
    let kind = kind.split(';').next().unwrap_or_default().trim();
    if !kind.eq_ignore_ascii_case("application/json") {
        let fault = Fault::new(
            REFUSED,
            "Unsupported Media Type: Content-Type must be application/json",
        );
        return refuse(StatusCode::UNSUPPORTED_MEDIA_TYPE, fault, &Value::Null);
    }
    let text = String::from_utf8_lossy(&bytes);
    let Ok(asked) = json::parse(text.strip_prefix('\u{feff}').unwrap_or(&text)) else {
        return older::not_taken(headers).unwrap_or_else(|| {
            let fault = Fault::new(NOT_JSON, "Parse error: Invalid JSON");
            refuse(StatusCode::BAD_REQUEST, fault, &Value::Null)
        });
    };
    let said = Headers::of(headers);
    match route::form(&said, &asked) {
        Ok(Form::Older) => older::answer(program, headers, asked).await,
        Ok(Form::Newer) => newer::answer(program, &said, asked).await,
        Err(fault) => refuse(StatusCode::BAD_REQUEST, fault, route::id(&asked)),
    }
}

/// The answer to a request that is not let in.
fn refuse(status: StatusCode, fault: Fault, id: &Value) -> Response {
    let answer = json!({ "jsonrpc": "2.0", "error": fault.into_json(), "id": id });
    send(status, &answer)
}

fn send(status: StatusCode, answer: &Value) -> Response {
    let headers = [("content-type", "application/json")];
    respond(status, &headers, json::text(answer))
}

fn event(message: &Value) -> String {
    format!("event: message\ndata: {}\n\n", json::text(message))
}

/// An answer that comes in events, with a sign that keeps the connection when none come.
fn events(pieces: UnboundedReceiver<String>) -> Response {
    let headers = [
        ("content-type", "text/event-stream"),
        ("cache-control", "no-cache, no-transform"),
        ("x-accel-buffering", "no"),
    ];
    let body: Body = stream::told(pieces, ": keepalive\n\n", Duration::from_secs(15));
    respond(StatusCode::OK, &headers, body)
}
