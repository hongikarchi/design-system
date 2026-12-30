//! JSON as JavaScript reads and writes it: every number is a double and `1.0` is written `1`, a whole number as a key
//! comes before the other keys, and nothing but the four white spaces of the grammar is let through.

use serde::Serialize;
use serde_json::ser::{Formatter, PrettyFormatter, Serializer};
use serde_json::{Map, Number, Value};
use std::io::{self, Write};

/// The largest whole number that is one number and no other (`Number.MAX_SAFE_INTEGER`).
pub const LARGEST_WHOLE: f64 = 9_007_199_254_740_991.0;
/// JavaScript has no limit; here a deeper text is no JSON, since each level takes some of the stack.
const DEEPEST: usize = 500;

/// Reads a text, or gives the place where it stops being JSON (a place in the bytes; the end when it only stops short).
pub fn parse(text: &str) -> Result<Value, usize> {
    let mut reader = Reader {
        text,
        bytes: text.as_bytes(),
        at: 0,
    };
    reader.space();
    let value = reader.value(0)?;
    reader.space();
    if reader.at < text.len() {
        return Err(reader.at);
    }
    Ok(value)
}

struct Reader<'a> {
    text: &'a str,
    bytes: &'a [u8],
    at: usize,
}

impl Reader<'_> {
    fn next(&self) -> Option<u8> {
        self.bytes.get(self.at).copied()
    }

    fn space(&mut self) {
        while matches!(self.next(), Some(b' ' | b'\t' | b'\n' | b'\r')) {
            self.at += 1;
        }
    }

    fn expect(&mut self, byte: u8) -> Result<(), usize> {
        if self.next() != Some(byte) {
            return Err(self.at);
        }
        self.at += 1;
        Ok(())
    }

    fn word(&mut self, word: &str, value: Value) -> Result<Value, usize> {
        for byte in word.bytes() {
            self.expect(byte)?;
        }
        Ok(value)
    }

    fn value(&mut self, depth: usize) -> Result<Value, usize> {
        if depth > DEEPEST {
            return Err(self.at);
        }
        match self.next() {
            Some(b'{') => self.object(depth),
            Some(b'[') => self.list(depth),
            Some(b'"') => self.string().map(Value::String),
            Some(b't') => self.word("true", Value::Bool(true)),
            Some(b'f') => self.word("false", Value::Bool(false)),
            Some(b'n') => self.word("null", Value::Null),
            Some(b'-' | b'0'..=b'9') => self.number(),
            _ => Err(self.at),
        }
    }

    fn object(&mut self, depth: usize) -> Result<Value, usize> {
        let mut map = Map::new();
        self.at += 1;
        self.space();
        if self.next() == Some(b'}') {
            self.at += 1;
            return Ok(Value::Object(map));
        }
        loop {
            if self.next() != Some(b'"') {
                return Err(self.at);
            }
            let key = self.string()?;
            self.space();
            self.expect(b':')?;
            self.space();
            let value = self.value(depth + 1)?;
            map.insert(key, value);
            self.space();
            if self.next() == Some(b',') {
                self.at += 1;
                self.space();
            } else {
                self.expect(b'}')?;
                return Ok(Value::Object(in_order(map)));
            }
        }
    }

    fn list(&mut self, depth: usize) -> Result<Value, usize> {
        let mut list = Vec::new();
        self.at += 1;
        self.space();
        if self.next() == Some(b']') {
            self.at += 1;
            return Ok(Value::Array(list));
        }
        loop {
            list.push(self.value(depth + 1)?);
            self.space();
            if self.next() == Some(b',') {
                self.at += 1;
                self.space();
            } else {
                self.expect(b']')?;
                return Ok(Value::Array(list));
            }
        }
    }

    fn digits(&mut self) -> Result<(), usize> {
        if !matches!(self.next(), Some(b'0'..=b'9')) {
            return Err(self.at);
        }
        while matches!(self.next(), Some(b'0'..=b'9')) {
            self.at += 1;
        }
        Ok(())
    }

    fn number(&mut self) -> Result<Value, usize> {
        let start = self.at;
        if self.next() == Some(b'-') {
            self.at += 1;
        }
        if self.next() == Some(b'0') {
            self.at += 1;
        } else {
            self.digits()?;
        }
        if self.next() == Some(b'.') {
            self.at += 1;
            self.digits()?;
        }
        if matches!(self.next(), Some(b'e' | b'E')) {
            self.at += 1;
            if matches!(self.next(), Some(b'+' | b'-')) {
                self.at += 1;
            }
            self.digits()?;
        }
        Ok(number(
            self.text[start..self.at].parse().unwrap_or(f64::NAN),
        ))
    }

    fn string(&mut self) -> Result<String, usize> {
        let mut read = String::new();
        self.at += 1;
        loop {
            let start = self.at;
            while matches!(self.next(), Some(byte) if byte >= b' ' && byte != b'"' && byte != b'\\')
            {
                self.at += 1;
            }
            read.push_str(&self.text[start..self.at]);
            match self.next() {
                Some(b'"') => {
                    self.at += 1;
                    return Ok(read);
                }
                Some(b'\\') => {
                    self.at += 1;
                    self.escape(&mut read)?;
                }
                _ => return Err(self.at),
            }
        }
    }

    fn escape(&mut self, read: &mut String) -> Result<(), usize> {
        let char = match self.next() {
            Some(byte @ (b'"' | b'\\' | b'/')) => byte as char,
            Some(b'b') => '\u{8}',
            Some(b'f') => '\u{c}',
            Some(b'n') => '\n',
            Some(b'r') => '\r',
            Some(b't') => '\t',
            Some(b'u') => {
                self.at += 1;
                read.push(self.unit()?);
                return Ok(());
            }
            _ => return Err(self.at),
        };
        self.at += 1;
        read.push(char);
        Ok(())
    }

    /// The character of `\uXXXX`, or of two of them. One half of a pair is no character: a text here cannot hold it.
    fn unit(&mut self) -> Result<char, usize> {
        let first = self.hex()?;
        if (0xd800..0xdc00).contains(&first) && self.bytes[self.at..].starts_with(b"\\u") {
            let after = self.at;
            self.at += 2;
            let second = self.hex()?;
            if (0xdc00..0xe000).contains(&second) {
                let both = 0x10000 + ((first - 0xd800) << 10) + (second - 0xdc00);
                return Ok(char::from_u32(both).unwrap_or(char::REPLACEMENT_CHARACTER));
            }
            self.at = after;
        }
        Ok(char::from_u32(first).unwrap_or(char::REPLACEMENT_CHARACTER))
    }

    fn hex(&mut self) -> Result<u32, usize> {
        let mut read = 0;
        for _ in 0..4 {
            let digit = self.next().and_then(|byte| (byte as char).to_digit(16));
            read = read * 16 + digit.ok_or(self.at)?;
            self.at += 1;
        }
        Ok(read)
    }
}

/// A number as it is kept: a whole one as such, so that it is known for one.
fn number(read: f64) -> Value {
    if read.fract() == 0.0 && read.abs() <= LARGEST_WHOLE {
        return Value::from(read as i64);
    }
    Number::from_f64(read).map_or(Value::Null, Value::Number)
}

/// The place of a key among an object's as JavaScript gives them: those that are the number of an entry come first, in
/// their order.
fn place(key: &str) -> (bool, u32) {
    match key.parse::<u32>() {
        Ok(number) if number < u32::MAX && number.to_string() == key => (false, number),
        _ => (true, 0),
    }
}

fn in_order(map: Map<String, Value>) -> Map<String, Value> {
    if map.keys().is_sorted_by_key(|key| place(key)) {
        return map;
    }
    let mut all: Vec<_> = map.into_iter().collect();
    all.sort_by_key(|(key, _)| place(key));
    all.into_iter().collect()
}

/// An object whose keys come from a file: they stand in the order JavaScript gives them.
pub struct Object<T>(Vec<(String, T)>);

impl<T> Default for Object<T> {
    fn default() -> Self {
        Object(Vec::new())
    }
}

impl<T> Object<T> {
    /// A key that is there already keeps its place.
    pub fn set(&mut self, key: String, value: T) {
        match self.0.iter_mut().find(|(one, _)| *one == key) {
            Some((_, one)) => *one = value,
            None => {
                let after = place(&key);
                let at = self.0.partition_point(|(one, _)| place(one) <= after);
                self.0.insert(at, (key, value));
            }
        }
    }

    pub fn get(&self, key: &str) -> Option<&T> {
        self.0
            .iter()
            .find(|(one, _)| one == key)
            .map(|(_, one)| one)
    }

    pub fn iter(&self) -> impl Iterator<Item = &(String, T)> {
        self.0.iter()
    }

    pub fn keys(&self) -> impl Iterator<Item = &String> {
        self.iter().map(|(key, _)| key)
    }
}

impl<T: Serialize> Serialize for Object<T> {
    fn serialize<S: serde::Serializer>(&self, to: S) -> Result<S::Ok, S::Error> {
        to.collect_map(self.0.iter().map(|(key, value)| (key, value)))
    }
}

/// `{ ...value }`: a list's entries and a text's characters are named by their places.
pub fn spread(value: Option<&Value>) -> Map<String, Value> {
    let placed = |all: Vec<Value>| {
        let named = all.into_iter().enumerate();
        named.map(|(at, one)| (at.to_string(), one)).collect()
    };
    match value {
        Some(Value::Object(map)) => map.clone(),
        Some(Value::Array(all)) => placed(all.clone()),
        Some(Value::String(text)) => {
            let units: Vec<u16> = text.encode_utf16().collect();
            let one = |unit: &u16| String::from_utf16_lossy(&[*unit]).into();
            placed(units.iter().map(one).collect())
        }
        _ => Map::new(),
    }
}

/// `JSON.stringify(value)`.
pub fn text(value: &impl Serialize) -> String {
    written(value, AsJavaScript)
}

/// `JSON.stringify(value, null, 2)`.
pub fn pretty(value: &impl Serialize) -> String {
    written(value, Pretty(PrettyFormatter::new()))
}

fn written(value: &impl Serialize, form: impl Formatter) -> String {
    let mut written = Vec::new();
    let mut serializer = Serializer::with_formatter(&mut written, form);
    value
        .serialize(&mut serializer)
        .expect("what is answered can be written as JSON");
    String::from_utf8(written).expect("JSON is text")
}

struct AsJavaScript;

impl Formatter for AsJavaScript {
    fn write_f64<W: ?Sized + Write>(&mut self, writer: &mut W, value: f64) -> io::Result<()> {
        writer.write_all(super::number::text(value).as_bytes())
    }
}

/// With each entry on a line of its own.
struct Pretty(PrettyFormatter<'static>);

impl Formatter for Pretty {
    fn write_f64<W: ?Sized + Write>(&mut self, writer: &mut W, value: f64) -> io::Result<()> {
        AsJavaScript.write_f64(writer, value)
    }

    fn begin_array<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.begin_array(writer)
    }

    fn end_array<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.end_array(writer)
    }

    fn begin_array_value<W: ?Sized + Write>(&mut self, to: &mut W, first: bool) -> io::Result<()> {
        self.0.begin_array_value(to, first)
    }

    fn end_array_value<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.end_array_value(writer)
    }

    fn begin_object<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.begin_object(writer)
    }

    fn end_object<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.end_object(writer)
    }

    fn begin_object_key<W: ?Sized + Write>(&mut self, to: &mut W, first: bool) -> io::Result<()> {
        self.0.begin_object_key(to, first)
    }

    fn begin_object_value<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.begin_object_value(writer)
    }

    fn end_object_value<W: ?Sized + Write>(&mut self, writer: &mut W) -> io::Result<()> {
        self.0.end_object_value(writer)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_text_is_read_and_written_as_javascript_does() {
        for (read, written) in [
            (" {} ", "{}"),
            (
                "[1.0, -0, 1e2, 1E-7, 0.1, 1e21, 123456789012345680000]",
                "[1,0,100,1e-7,0.1,1e+21,123456789012345680000]",
            ),
            (
                r#"{"b":1,"10":2,"2":3,"01":4,"a":5,"b":6}"#,
                r#"{"2":3,"10":2,"b":6,"01":4,"a":5}"#,
            ),
            (
                r#""\u00e9\ud83d\ude00\/\b\u001f\u007f""#,
                "\"é😀/\\b\\u001f\u{7f}\"",
            ),
            (r#""\ud83dx\u2028""#, "\"\u{fffd}x\u{2028}\""),
        ] {
            assert_eq!(text(&parse(read).unwrap()), written);
        }
    }

    #[test]
    fn a_text_of_lines_is_written_as_javascript_does() {
        let read = parse(r#"{"a":[1.5,{}],"b":[],"c":{"d":1e21}}"#).unwrap();
        let lines = "{\n  \"a\": [\n    1.5,\n    {}\n  ],\n  \"b\": [],\n  \"c\": {\n    \"d\": 1e+21\n  }\n}";
        assert_eq!(pretty(&read), lines);
        assert_eq!(text(&spread(Some(&"éa".into()))), r#"{"0":"é","1":"a"}"#);
        assert_eq!(text(&spread(read.get("a"))), r#"{"0":1.5,"1":{}}"#);
        assert!(spread(None).is_empty());
    }

    #[test]
    fn an_object_of_our_own_has_the_same_order() {
        let mut object = Object::default();
        for (value, key) in ["b", "10", "2", "01", "a", "b"].into_iter().enumerate() {
            object.set(key.into(), value);
        }
        assert_eq!(text(&object), r#"{"2":2,"10":1,"b":5,"01":3,"a":4}"#);
    }

    #[test]
    fn what_is_no_json_is_told_where_it_stops() {
        for (read, at) in [
            ("", 0),
            ("{", 1),
            ("\u{feff}{}", 0),
            ("[1,]", 3),
            ("{\"a\" 1}", 5),
            ("{} x", 3),
            ("tru", 3),
            ("trux", 3),
            ("01", 1),
            ("1.", 2),
            ("-", 1),
            ("\"a\nb\"", 2),
            ("\"\\x\"", 2),
            ("\"\\u12g4\"", 5),
            ("\u{a0}1", 0),
        ] {
            assert_eq!(parse(read), Err(at), "{read:?}");
        }
        assert!(parse(&"[".repeat(1_000_000)).is_err());
    }
}
