//! `decodeURIComponent`.

/// The text behind its `%` signs, or nothing when one of them is wrong.
pub fn decode(text: &str) -> Option<String> {
    let mut bytes = Vec::with_capacity(text.len());
    let mut rest = text.as_bytes();
    while let Some((&first, after)) = rest.split_first() {
        if first != b'%' {
            bytes.push(first);
            rest = after;
            continue;
        }
        let digit = |i: usize| after.get(i).and_then(|&byte| (byte as char).to_digit(16));
        bytes.push((digit(0)? * 16 + digit(1)?) as u8);
        rest = &after[2..];
    }
    String::from_utf8(bytes).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_wrong_sign_is_refused() {
        assert_eq!(decode("/a%20%ED%95%9c").as_deref(), Some("/a 한"));
        for wrong in ["%", "%2", "%zz", "%ed%95", "%c0%af", "%ed%a0%80"] {
            assert_eq!(decode(wrong), None, "{wrong}");
        }
    }
}
