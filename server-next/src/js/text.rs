//! Texts as JavaScript trims, sorts and compares them.

use super::number::{self, is_space};
use icu_collator::options::CollatorOptions;
use icu_collator::preferences::CollationNumericOrdering;
use icu_collator::{CollatorBorrowed, CollatorPreferences};
use serde_json::Value;
use std::cmp::Ordering;
use std::sync::LazyLock;

/// `text.trim()`.
pub fn trim(text: &str) -> &str {
    text.trim_matches(is_space)
}

/// `text.length`: a character above U+FFFF counts as two.
pub fn length(text: &str) -> usize {
    text.chars().map(char::len_utf16).sum()
}

/// The start of a text, at most so long, and never cut between the two units of one character.
pub fn start_of(text: &str, limit: usize) -> &str {
    let mut left = limit;
    let end = text.char_indices().find(|(_, char)| {
        let fits = char.len_utf16() <= left;
        left -= if fits { char.len_utf16() } else { 0 };
        !fits
    });
    end.map_or(text, |(at, _)| &text[..at])
}

/// The order of `sort()`: by UTF-16 units.
pub fn order(a: &str, b: &str) -> Ordering {
    a.encode_utf16().cmp(b.encode_utf16())
}

/// `[...new Set(all)].sort()`.
pub fn sorted_once(mut all: Vec<String>) -> Vec<String> {
    all.sort_by(|a, b| order(a, b));
    all.dedup();
    all
}

/// `a.localeCompare(b, 'en')`. English sorts as every language does that has no rules of its own.
pub fn compare(a: &str, b: &str) -> Ordering {
    static ENGLISH: LazyLock<CollatorBorrowed<'static>> = LazyLock::new(|| {
        CollatorBorrowed::try_new(Default::default(), CollatorOptions::default())
            .expect("the rules are part of the program")
    });
    ENGLISH.compare(a, b)
}

/// `a.localeCompare(b, 'en', { numeric: true })`: `9px` comes before `10px`.
pub fn compare_numbers(a: &str, b: &str) -> Ordering {
    static BY_NUMBER: LazyLock<CollatorBorrowed<'static>> = LazyLock::new(|| {
        let mut wanted = CollatorPreferences::default();
        wanted.numeric_ordering = Some(CollationNumericOrdering::True);
        CollatorBorrowed::try_new(wanted, CollatorOptions::default())
            .expect("the rules are part of the program")
    });
    BY_NUMBER.compare(a, b)
}

/// `String(value)`.
pub fn written(value: &Value) -> String {
    match value {
        Value::Null => "null".into(),
        Value::Bool(yes) => yes.to_string(),
        Value::Number(number) => number::text(number.as_f64().unwrap_or(f64::NAN)),
        Value::String(text) => text.clone(),
        Value::Array(all) => {
            let one = |one: &Value| {
                if one.is_null() {
                    String::new()
                } else {
                    written(one)
                }
            };
            all.iter().map(one).collect::<Vec<_>>().join(",")
        }
        Value::Object(_) => "[object Object]".into(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sorted(all: &[&str], by: fn(&str, &str) -> Ordering) -> String {
        let mut all = all.to_vec();
        all.sort_by(|a, b| by(a, b));
        all.join(" ")
    }

    #[test]
    fn a_length_and_a_cut_count_two_units_for_a_pair() {
        assert_eq!(length("aé한😀"), 5);
        for (limit, start) in [
            (0, ""),
            (3, "aé한"),
            (4, "aé한"),
            (5, "aé한😀"),
            (6, "aé한😀"),
        ] {
            assert_eq!(start_of("aé한😀", limit), start);
        }
    }

    #[test]
    fn a_list_is_sorted_as_javascript_sorts_it() {
        let all = [
            "b", "a", "B", "é", "\u{ff5e}", "😀", "a-b", "a/b", "lib/a", "한",
        ];
        assert_eq!(sorted(&all, order), "B a a-b a/b b lib/a é 한 😀 \u{ff5e}");
        assert_eq!(
            sorted(&all, compare),
            "\u{ff5e} 😀 a a-b a/b b B é lib/a 한"
        );
    }
}
