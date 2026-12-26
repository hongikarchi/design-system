//! The newer form: each request says what it is, in its `_meta` and again in its headers.

use super::route::{self, Headers, NEWER, disagree};
use super::shapes::{FILTER, LIST, SERVER_KEY, SUBSCRIPTION_KEY};
use super::{
    FAILED, Fault, NO_METHOD, NO_SUCH_VERSION, WRONG_PARAMS, event, events, refuse, send, tools,
};
use crate::http::{aside, respond};
use crate::js::zod::error_text;
use crate::program::Program;
use axum::body::Body;
use axum::http::StatusCode;
use axum::response::Response;
use serde_json::{Value, json};
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use tokio::sync::mpsc;

const MOST_LISTENING: usize = 1024;
static LISTENING: AtomicUsize = AtomicUsize::new(0);

pub async fn answer(program: Arc<Program>, headers: &Headers, asked: Value) -> Response {
    let version = route::version(&asked).and_then(Value::as_str);
    let version = version.or(headers.version.as_deref()).unwrap_or_default();
    if version != NEWER {
        let fault = Fault::new(
            NO_SUCH_VERSION,
            format!("Unsupported protocol version: {version}"),
        )
        .with(json!({ "supported": [NEWER], "requested": version }));
        return refuse(StatusCode::BAD_REQUEST, fault, route::id(&asked));
    }
    let id = asked["id"].clone();
    if id.is_null() {
        return respond(StatusCode::ACCEPTED, &[], Body::empty());
    }
    if let Err(fault) = repeated(headers, version, &asked) {
        return refuse(StatusCode::BAD_REQUEST, fault, &id);
    }
    if asked["method"] == "subscriptions/listen" {
        return listen(&asked, &id);
    }
    let answered = aside(move || answer_one(&program, &asked)).await;
    let answered = answered.unwrap_or_else(|_| Err(Fault::new(FAILED, "Internal server error")));
    match answered {
        Ok(result) => send(
            StatusCode::OK,
            &json!({ "result": result, "jsonrpc": "2.0", "id": id }),
        ),
        Err(fault) => {
            let unknown = fault.code == NO_METHOD;
            let status = if unknown {
                StatusCode::NOT_FOUND
            } else {
                StatusCode::OK
            };
            send(status, &fault.answer(&id))
        }
    }
}

/// Whether the headers a request needs are there. That its version and its method are the body's is known by now.
fn repeated(headers: &Headers, version: &str, asked: &Value) -> Result<(), Fault> {
    const NONE: &str = "(missing)";
    if headers.version.is_none() {
        let body = format!(
            "the body envelope names protocol version {version} but the required MCP-Protocol-Version header is absent"
        );
        return Err(disagree(NONE, &body));
    }
    let method = asked["method"].as_str().unwrap_or_default();
    if headers.method.is_none() {
        let body =
            format!("the body names method {method} but the required Mcp-Method header is absent");
        return Err(disagree(NONE, &body));
    }
    let key = match method {
        "tools/call" | "prompts/get" => "name",
        "resources/read" => "uri",
        "tasks/get" | "tasks/update" | "tasks/cancel" => "taskId",
        _ => return Ok(()),
    };
    let name = asked["params"][key].as_str();
    let Some(header) = &headers.name else {
        return name.map_or(Ok(()), |name| {
            let body = format!(
                "the body carries params.{key}=\"{name}\" but the required Mcp-Name header is absent"
            );
            Err(disagree(NONE, &body))
        });
    };
    let Some(said) = plain(header) else {
        let body = "the Mcp-Name header carries an invalid Base64 sentinel value";
        return Err(disagree(header, body));
    };
    match name {
        Some(name) if name != said => {
            let body = format!(
                "the body carries params.{key}=\"{name}\" but the Mcp-Name header names \"{said}\""
            );
            Err(disagree(header, &body))
        }
        _ => Ok(()),
    }
}

/// A header's value, which is `=?base64?…?=` when it holds what a header cannot; nothing when that is wrong.
fn plain(header: &str) -> Option<String> {
    let inner = header
        .strip_prefix("=?base64?")
        .and_then(|rest| rest.strip_suffix("?="));
    let Some(inner) = inner else {
        return Some(header.into());
    };
    let digits = inner.trim_end_matches('=');
    if inner.len() % 4 != 0 || inner.len() - digits.len() > 2 {
        return None;
    }
    let mut bytes = Vec::with_capacity(digits.len());
    let (mut held, mut bits) = (0u32, 0);
    for digit in digits.bytes() {
        let value = match digit {
            b'A'..=b'Z' => digit - b'A',
            b'a'..=b'z' => digit - b'a' + 26,
            b'0'..=b'9' => digit - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return None,
        };
        held = held << 6 | u32::from(value);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            bytes.push((held >> bits) as u8);
        }
    }
    String::from_utf8(bytes).ok()
}

fn answer_one(program: &Program, asked: &Value) -> Result<Value, Fault> {
    let mut lasts = true;
    let mut result = match asked["method"].as_str().unwrap_or_default() {
        "server/discover" => json!({
            "supportedVersions": [NEWER],
            "capabilities": tools::capabilities(),
        }),
        "tools/list" => {
            let wrong = |problems: Vec<_>| Fault::new(FAILED, error_text(&problems));
            LIST.check(asked).map_err(wrong)?;
            tools::list()
        }
        "tools/call" => {
            lasts = false;
            tools::call(program, asked)?
        }
        _ => return Err(Fault::new(NO_METHOD, "Method not found")),
    };
    result["resultType"] = "complete".into();
    if lasts {
        result["ttlMs"] = 0.into();
        result["cacheScope"] = "private".into();
    }
    result["_meta"] = json!({ SERVER_KEY: tools::server() });
    Ok(result)
}

/// Keeps the connection for what the client wants to hear of. The tools never change while the program runs, so nothing
/// comes; the client only learns that it is listened to.
fn listen(asked: &Value, id: &Value) -> Response {
    let refuse = |code: i64, message: &str| {
        let error = json!({ "code": code, "message": message });
        send(
            StatusCode::OK,
            &json!({ "jsonrpc": "2.0", "error": error, "id": id }),
        )
    };
    if LISTENING.load(Ordering::Relaxed) >= MOST_LISTENING {
        return refuse(FAILED, "Subscription limit reached");
    }
    let Ok(wanted) = FILTER.check(&asked["params"]["notifications"]) else {
        return refuse(
            WRONG_PARAMS,
            "Invalid params: 'notifications' is required and must be a valid SubscriptionFilter",
        );
    };
    let (sender, pieces) = mpsc::unbounded_channel();
    let tell = |message: Value| {
        let _ = sender.send(event(&message));
    };
    let tools = wanted["toolsListChanged"] == true;
    let heard = if tools {
        json!({ "toolsListChanged": true })
    } else {
        json!({})
    };
    tell(json!({
        "jsonrpc": "2.0",
        "method": "notifications/subscriptions/acknowledged",
        "params": { "notifications": heard, "_meta": { SUBSCRIPTION_KEY: id } },
    }));
    if tools {
        LISTENING.fetch_add(1, Ordering::Relaxed);
        tokio::spawn(async move {
            sender.closed().await;
            LISTENING.fetch_sub(1, Ordering::Relaxed);
        });
    } else {
        let meta = json!({ SUBSCRIPTION_KEY: id, SERVER_KEY: tools::server() });
        tell(json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": { "resultType": "complete", "_meta": meta },
        }));
    }
    events(pieces)
}
