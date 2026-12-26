//! An answer that is not over at once: events as they come, and a sign now and then that keeps the connection.

use axum::body::Body;
use futures_core::Stream;
use std::convert::Infallible;
use std::pin::Pin;
use std::task::{Context, Poll};
use std::time::Duration;
use tokio::sync::mpsc::UnboundedReceiver;
use tokio::time::{Instant, Interval, interval_at};

struct Told {
    pieces: UnboundedReceiver<String>,
    sign: &'static str,
    due: Interval,
}

/// Sends the pieces that come, until nobody can send one any more, and the sign whenever its time is over.
pub fn told(pieces: UnboundedReceiver<String>, sign: &'static str, every: Duration) -> Body {
    Body::from_stream(Told {
        pieces,
        sign,
        due: interval_at(Instant::now() + every, every),
    })
}

impl Stream for Told {
    type Item = Result<String, Infallible>;

    fn poll_next(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Option<Self::Item>> {
        if let Poll::Ready(piece) = self.pieces.poll_recv(cx) {
            return Poll::Ready(piece.map(Ok));
        }
        self.due.poll_tick(cx).map(|_| Some(Ok(self.sign.into())))
    }
}
