//! The older form: the client opens with `initialize`, and every answer comes as events.

use super::shapes::{INITIALIZE, LIST};
use super::{FAILED, Fault, NO_METHOD, NO_REQUEST, REFUSED, event, events, refuse, route, tools};
use crate::http::{field, respond};
use crate::js::zod::{Shape, error_text};
use crate::program::Program;
use axum::body::Body;
use axum::http::{HeaderMap, StatusCode};
use axum::response::Response;
use serde_json::{Value, json};
use std::sync::Arc;
use tokio::sync::mpsc;
use tokio::task::spawn_blocking;

const VERSIONS: [&str; 5] = [
    "2025-11-25",
    "2025-06-18",
    "2025-03-26",
    "2024-11-05",
    "2024-10-07",
];
const MOST_AT_ONCE: usize = 100;

/// The refusal of a client that would not take the answer in the form it comes in.
pub fn not_taken(headers: &HeaderMap) -> Option<Response> {
    let accept = field(headers, "accept").unwrap_or_default();
    if accept.contains("application/json") && accept.contains("text/event-stream") {
        return None;
    }
    let fault = Fault::new(
        REFUSED,
        "Not Acceptable: Client must accept both application/json and text/event-stream",
    );
    Some(refuse(StatusCode::NOT_ACCEPTABLE, fault, &Value::Null))
}

pub async fn answer(program: Arc<Program>, headers: &HeaderMap, body: Value) -> Response {
    if let Some(refused) = not_taken(headers) {
        return refused;
    }
    let messages = match body {
        Value::Array(messages) => messages,
        one => vec![one],
    };
    if let Some(fault) = wrong_with(headers, &messages) {
        return refuse(StatusCode::BAD_REQUEST, fault, &Value::Null);
    }
    let is_request =
        |message: &Value| message.get("method").is_some() && message.get("id").is_some();
    let requests: Vec<Value> = messages.into_iter().filter(is_request).collect();
    if requests.is_empty() {
        return respond(StatusCode::ACCEPTED, &[], Body::empty());
    }
    let (sender, pieces) = mpsc::unbounded_channel();
    spawn_blocking(move || answer_all(&program, &requests, sender));
    events(pieces)
}

fn wrong_with(headers: &HeaderMap, messages: &[Value]) -> Option<Fault> {
    let invalid = |why: String| Some(Fault::new(NO_REQUEST, format!("Invalid Request: {why}")));
    if messages.len() > MOST_AT_ONCE {
        return invalid(format!("Batch must not exceed {MOST_AT_ONCE} messages"));
    }
    if messages.iter().any(route::opens) {
        if messages.len() > 1 {
            return invalid("Only one initialization request is allowed".into());
        }
        return None;
    }
    let version = field(headers, "mcp-protocol-version")?;
    if VERSIONS.contains(&version.as_str()) {
        return None;
    }
    let message = format!(
        "Bad Request: Unsupported protocol version: {version} (supported versions: {})",
        VERSIONS.join(", ")
    );
    Some(Fault::new(REFUSED, message))
}

/// Answers one request after the other. The events end when each id has its answer, also when it was used twice; what
/// the rest asks is done all the same.
fn answer_all(program: &Program, requests: &[Value], sender: mpsc::UnboundedSender<String>) {
    let mut sender = Some(sender);
    let mut waiting: Vec<&Value> = requests.iter().map(|request| &request["id"]).collect();
    for request in requests {
        let id = &request["id"];
        let answer = match answer_one(program, request) {
            Ok(result) => json!({ "result": result, "jsonrpc": "2.0", "id": id }),
            Err(fault) => fault.answer(id),
        };
        if let Some(sender) = &sender {
            // nobody may be listening any more
            let _ = sender.send(event(&answer));
        }
        waiting.retain(|other| *other != id);
        if waiting.is_empty() {
            sender = None;
        }
    }
}

fn answer_one(program: &Program, request: &Value) -> Result<Value, Fault> {
    let check = |shape: &Shape| {
        let wrong = |problems: Vec<_>| Fault::new(FAILED, error_text(&problems));
        shape.check(request).map_err(wrong)
    };
    match request["method"].as_str().unwrap_or_default() {
        "ping" => Ok(json!({})),
        "initialize" => {
            let asked = check(&INITIALIZE)?;
            let asked = asked["params"]["protocolVersion"]
                .as_str()
                .unwrap_or_default();
            let version = if VERSIONS.contains(&asked) {
                asked
            } else {
                VERSIONS[0]
            };
            Ok(json!({
                "protocolVersion": version,
                "capabilities": tools::capabilities(),
                "serverInfo": tools::server(),
            }))
        }
        "tools/list" => check(&LIST).map(|_| tools::list()),
        "tools/call" => tools::call(program, request),
        _ => Err(Fault::new(NO_METHOD, "Method not found")),
    }
}
