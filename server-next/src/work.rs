//! What the program is doing for its callers, so that it is not ended in the middle of it (docs/SPEC.md, "Installing and
//! running"). An agent stays connected for days, so its calls count and its connection does not.

use crate::program::alone;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime};
use tokio::time::sleep;

/// Between two looks at whether all is done.
const MOMENT: Duration = Duration::from_millis(100);

pub struct Work(Mutex<State>);

struct State {
    running: usize,
    ended: usize,
    /// When the last call ended, or the program started.
    last: SystemTime,
}

/// Something done for a caller: it counts until it is dropped.
pub struct Call<'a>(&'a Work);

impl Default for Work {
    fn default() -> Self {
        Work(Mutex::new(State {
            running: 0,
            ended: 0,
            last: SystemTime::now(),
        }))
    }
}

impl Work {
    pub fn begin(&self) -> Call<'_> {
        alone(&self.0).running += 1;
        Call(self)
    }

    /// The whole seconds since the last call ended, or since the start; 0 while any runs.
    pub fn quiet(&self) -> u64 {
        let state = alone(&self.0);
        if state.running > 0 {
            return 0;
        }
        // the clock may have been put back
        state.last.elapsed().unwrap_or_default().as_secs()
    }

    /// Waits until nothing runs and nothing has ended for a moment: what has just come in gets its turn, and the last
    /// answer leaves. No longer than `at_most`.
    pub async fn settled(&self, at_most: Duration) {
        let until = Instant::now() + at_most;
        let mut ended = alone(&self.0).ended;
        loop {
            sleep(MOMENT).await;
            let state = alone(&self.0);
            if state.running == 0 && state.ended == ended || Instant::now() >= until {
                return;
            }
            ended = state.ended;
        }
    }
}

impl Drop for Call<'_> {
    fn drop(&mut self) {
        let mut state = alone(&self.0.0);
        state.running -= 1;
        state.ended += 1;
        state.last = SystemTime::now();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_is_quiet_since_the_last_call_ended_and_not_while_one_runs() {
        let work = Work::default();
        let later = |seconds| alone(&work.0).last -= Duration::from_secs(seconds);
        later(700);
        assert_eq!(work.quiet(), 700);
        let (first, second) = (work.begin(), work.begin());
        drop(first);
        later(700);
        assert_eq!(work.quiet(), 0);
        drop(second);
        assert_eq!(work.quiet(), 0);
        later(60);
        assert_eq!(work.quiet(), 60);
        alone(&work.0).last += Duration::from_secs(3600);
        assert_eq!(work.quiet(), 0);
    }
}
