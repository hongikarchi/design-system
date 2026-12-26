//! Patterns as JavaScript writes them, so that one here reads as it does in the Node server. What looks ahead or behind
//! is no pattern of the regex crate: that is written by hand.

use regex::{Regex, RegexBuilder};
use std::iter::Peekable;
use std::str::Chars;

const SPACE: &str =
    r"\t-\r \x{a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}\x{feff}";
const WORD: &str = "0-9A-Za-z_";
/// What one pattern may keep in mind to be fast, for each thread that uses it at the same time.
const KEPT: usize = 256 * 1024;

/// `/source/`.
pub fn pattern(source: &str) -> Regex {
    build(source, false)
}

/// `/source/i`.
pub fn any_case(source: &str) -> Regex {
    build(source, true)
}

fn build(source: &str, any_case: bool) -> Regex {
    let mut reader = Reader {
        rest: source.chars().peekable(),
        any_case,
        written: String::new(),
    };
    reader.all();
    RegexBuilder::new(&reader.written)
        .dfa_size_limit(KEPT)
        .build()
        .unwrap_or_else(|error| panic!("{source}: {error}"))
}

/// One thing of a class: a character, which may begin a range, or a set of them.
enum Item {
    One(char),
    Many(String),
}

struct Reader<'a> {
    rest: Peekable<Chars<'a>>,
    any_case: bool,
    written: String,
}

impl Reader<'_> {
    fn all(&mut self) {
        while let Some(char) = self.rest.next() {
            match char {
                '[' => self.class(),
                '.' => self.written.push_str(r"[^\n\r\x{2028}\x{2029}]"),
                '\\' if self.rest.peek() == Some(&'b') => {
                    self.rest.next();
                    self.written.push_str(r"(?-u:\b)");
                }
                '\\' => match self.escaped() {
                    Item::One(char) => self.one(char),
                    Item::Many(set) => self.written += &format!("[{set}]"),
                },
                '{' if !self.rest.peek().is_some_and(char::is_ascii_digit) => {
                    self.written.push_str(r"\{");
                }
                '(' | ')' | '|' | '*' | '+' | '?' | '{' | '}' | '^' | '$' => {
                    self.written.push(char);
                    // what follows `(?` is the pattern's own
                    if char == '(' && self.rest.next_if_eq(&'?').is_some() {
                        self.written.push('?');
                        self.written.extend(self.rest.next());
                    }
                }
                ',' | '0'..='9' => self.written.push(char),
                char => self.one(char),
            }
        }
    }

    fn one(&mut self, char: char) {
        if self.any_case && char.is_ascii_alphabetic() {
            let (small, large) = (char.to_ascii_lowercase(), char.to_ascii_uppercase());
            self.written += &format!("[{small}{large}]");
        } else {
            self.written += &regex::escape(char.encode_utf8(&mut [0; 4]));
        }
    }

    /// What stands behind a `\`.
    fn escaped(&mut self) -> Item {
        match self.rest.next().expect("something behind a \\") {
            's' => Item::Many(SPACE.into()),
            'S' => Item::Many(format!("[^{SPACE}]")),
            'w' => Item::Many(WORD.into()),
            'W' => Item::Many(format!("[^{WORD}]")),
            'd' => Item::Many("0-9".into()),
            'n' => Item::One('\n'),
            'r' => Item::One('\r'),
            't' => Item::One('\t'),
            'x' => Item::One(self.code(2)),
            'u' => Item::One(self.code(4)),
            char => Item::One(char),
        }
    }

    fn code(&mut self, digits: usize) -> char {
        let digits: String = self.rest.by_ref().take(digits).collect();
        let code = u32::from_str_radix(&digits, 16).expect("a code of a character");
        char::from_u32(code).expect("a character")
    }

    fn class(&mut self) {
        self.written.push('[');
        self.written.extend(self.rest.next_if_eq(&'^'));
        loop {
            let first = match self.rest.next().expect("the end of a class") {
                ']' => break,
                '\\' => self.escaped(),
                char => Item::One(char),
            };
            let first = match first {
                Item::Many(set) => {
                    self.written += &set;
                    continue;
                }
                Item::One(char) => char,
            };
            let mut ahead = self.rest.clone();
            let last = if ahead.next() == Some('-') && ahead.next() != Some(']') {
                self.rest.next();
                match self.rest.next().expect("the end of a range") {
                    '\\' => match self.escaped() {
                        Item::One(char) => char,
                        Item::Many(_) => panic!("a range that ends in a set"),
                    },
                    char => char,
                }
            } else {
                first
            };
            self.range(first, last);
        }
        self.written.push(']');
    }

    fn range(&mut self, first: char, last: char) {
        let mut add = |first: char, last: char| {
            self.written += &format!("\\x{{{:x}}}-\\x{{{:x}}}", first as u32, last as u32);
        };
        add(first, last);
        if !self.any_case {
            return;
        }
        for (small, large) in [('a', 'z'), ('A', 'Z')] {
            let (from, to) = (first.max(small), last.min(large));
            if from <= to {
                let other = |char: char| (char as u8 ^ 0x20) as char;
                add(other(from), other(to));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pattern_means_what_it_means_in_javascript() {
        for (source, yes, no) in [
            (r"^\s$", " \t\u{b}\u{a0}\u{feff}\u{2028}", "\u{85}\u{200b}a"),
            (r"^\S$", "a\u{85}é", " \u{feff}"),
            (r"^[^\s;]$", "a\u{85}", "; \u{feff}"),
            (r"^\w$", "aZ0_", "é-ſ"),
            (r"^[\w-]$", "a-", "+"),
            (r"^.$", "a\u{85}é", "\n\r\u{2028}"),
            (r"^[\s\S]$", "a\n\u{85}\u{feff}", ""),
            (r"^[^\x00-\x7f]$", "é\u{80}", "a\u{7f}"),
            (r"^[\w$@.\-\u0080-\uffff]$", "a$@.-é", "+/😀"),
            (r"^[\][&~^]$", "[]&~^", "a"),
            (r"^\$\{?$", "$", "{"),
        ] {
            let read = pattern(source);
            for char in yes.chars() {
                assert!(read.is_match(&char.to_string()), "{source} {char:?}");
            }
            for char in no.chars() {
                assert!(!read.is_match(&char.to_string()), "{source} {char:?}");
            }
        }
    }

    #[test]
    fn letters_in_any_case_are_those_of_ascii() {
        let read = any_case(r"^s[a-f\d]k$");
        assert!(["sak", "SFK", "s0K"].iter().all(|text| read.is_match(text)));
        // JavaScript does not take these two for an s and a k
        assert!(
            ["\u{17f}ak", "sa\u{212a}", "sgk"]
                .iter()
                .all(|text| !read.is_match(text))
        );
        assert!(any_case("^[_-b]$").is_match("A"));
        assert!(!any_case("^[_-b]$").is_match("C"));
    }

    #[test]
    fn a_word_ends_where_ascii_ends() {
        let read = pattern(r"\bset\b");
        assert!(read.is_match("éset"));
        assert!(!read.is_match("set_"));
    }
}
