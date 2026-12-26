//! The two ways Node reads the `%` signs of an address: `decodeURIComponent` and `querystring.unescape`.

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

/// The same, but a wrong sign stays as it stands, and bytes that are no text become U+FFFD.
pub fn unescape(text: &str) -> String {
    let mut bytes = Vec::with_capacity(text.len());
    let mut rest = text.as_bytes();
    while let Some((&first, after)) = rest.split_first() {
        let digit = |i: usize| after.get(i).and_then(|&byte| (byte as char).to_digit(16));
        match (first, digit(0), digit(1)) {
            (b'%', Some(high), Some(low)) => {
                bytes.push((high * 16 + low) as u8);
                rest = &after[2..];
            }
            _ => {
                bytes.push(first);
                rest = after;
            }
        }
    }
    String::from_utf8_lossy(&bytes).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_wrong_sign_can_stay_as_it_stands() {
        for (text, read) in [
            ("100%.png", "100%.png"),
            ("%%41%4", "%A%4"),
            ("%a%41", "%aA"),
            ("%ed%95%9c+", "한+"),
            ("%ed%95x", "\u{fffd}x"),
        ] {
            assert_eq!(unescape(text), read);
        }
    }

    #[test]
    fn a_wrong_sign_is_refused() {
        assert_eq!(decode("/a%20%ED%95%9c").as_deref(), Some("/a 한"));
        for wrong in ["%", "%2", "%zz", "%ed%95", "%c0%af", "%ed%a0%80"] {
            assert_eq!(decode(wrong), None, "{wrong}");
        }
    }
}
