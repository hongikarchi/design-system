//! The two steps every write into a project takes (docs/SPEC.md, "Writing").

#[cfg_attr(
    not(test),
    expect(dead_code, reason = "nothing asks for it before the writes are here")
)]
mod diff;
