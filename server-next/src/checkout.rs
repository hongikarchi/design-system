//! Which copy of the program answers at the port: a second development start of the same checkout shares the server that
//! runs, and one of another checkout must not take it for its own (scripts/program-server.ts).

use sha2::{Digest, Sha256};
use std::env;

pub const HEADER: &str = "x-design-system-checkout";

/// The start of the SHA-256 of where this executable lies, in small letters.
pub fn mark() -> String {
    let lies = env::current_exe().unwrap_or_default();
    let hash = Sha256::digest(lies.to_string_lossy().to_lowercase());
    hash[..8].iter().map(|byte| format!("{byte:02x}")).collect()
}
