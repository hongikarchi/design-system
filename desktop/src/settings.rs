//! What the window keeps in desktop.json of the settings folder, in the form it had before the window was in Rust. What
//! this version does not know stays in the file.
use serde_json::{Map, Value};
use std::{fs, io::Write};

use crate::paths;

pub struct Settings(Map<String, Value>);

impl Settings {
    /// A damaged file is read as the defaults.
    pub fn load() -> Settings {
        let text = fs::read_to_string(paths::data().join("desktop.json")).unwrap_or_default();
        Settings(serde_json::from_str(&text).unwrap_or_default())
    }

    pub fn get(&self, name: &str) -> &Value {
        self.0.get(name).unwrap_or(&Value::Null)
    }

    /// Sets one of them and keeps all: whole or not at all, since a program ended in the middle would else come back with
    /// the defaults.
    pub fn set(&mut self, name: &str, value: impl Into<Value>) -> bool {
        self.0.insert(name.into(), value.into());
        let file = paths::data().join("desktop.json");
        let next = file.with_extension("json.next");
        let write = || {
            fs::create_dir_all(paths::data())?;
            let mut to = fs::File::create(&next)?;
            to.write_all(Value::Object(self.0.clone()).to_string().as_bytes())?;
            to.sync_all()?;
            fs::rename(&next, &file)
        };
        write().is_ok()
    }
}

/// A time as the window before this one wrote it: `/Date(<milliseconds since 1970>)/`.
pub fn date(millis: u64) -> String {
    format!("/Date({millis})/")
}

pub fn millis(date: &Value) -> Option<u64> {
    let millis = date.as_str()?.strip_prefix("/Date(")?.strip_suffix(")/")?;
    millis.parse().ok()
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_the_times_it_writes() {
        assert_eq!(super::millis(&super::date(12).into()), Some(12));
        assert_eq!(super::millis(&serde_json::Value::Null), None);
    }
}
