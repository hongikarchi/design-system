//! Numbers as JavaScript reads and writes them.

/// `Number(text)`: an empty text is 0, one that is no number is `NaN`.
pub fn read(text: &str) -> f64 {
    let text = text.trim_matches(is_space);
    if text.is_empty() {
        return 0.0;
    }
    for (start, base) in [("0x", 16), ("0o", 8), ("0b", 2)] {
        if text
            .get(..2)
            .is_some_and(|two| two.eq_ignore_ascii_case(start))
        {
            let digits: Option<Vec<u32>> = text[2..].chars().map(|c| c.to_digit(base)).collect();
            return match digits {
                Some(digits) if !digits.is_empty() => digits
                    .iter()
                    .fold(0.0, |sum, &digit| sum * f64::from(base) + f64::from(digit)),
                _ => f64::NAN,
            };
        }
    }
    let unsigned = text.strip_prefix(['+', '-']).unwrap_or(text);
    // Rust also reads `inf` and `nan`
    if unsigned != "Infinity" && !unsigned.starts_with(|c: char| c.is_ascii_digit() || c == '.') {
        return f64::NAN;
    }
    text.parse().unwrap_or(f64::NAN)
}

/// What JavaScript takes for white space: `trim` and `\s`.
pub fn is_space(char: char) -> bool {
    char == '\u{feff}' || (char.is_whitespace() && char != '\u{85}')
}

/// `String(number)`, as an answer has it: what is no number is `null` in JSON.
pub fn text(number: f64) -> String {
    if !number.is_finite() {
        return "null".into();
    }
    if number == 0.0 {
        return "0".into();
    }
    // the shortest digits that read as the same number, and where the point stands among them
    let shortest = format!("{:e}", number.abs());
    let (digits, power) = shortest.split_once('e').expect("an exponent");
    let digits = digits.replace('.', "");
    let point = power.parse::<i32>().expect("a whole exponent") + 1;
    let many = digits.len() as i32;
    let written = if (many..=21).contains(&point) {
        digits + &"0".repeat((point - many) as usize)
    } else if (1..=21).contains(&point) {
        let (whole, rest) = digits.split_at(point as usize);
        format!("{whole}.{rest}")
    } else if (-5..=0).contains(&point) {
        format!("0.{}{digits}", "0".repeat(-point as usize))
    } else {
        let (first, rest) = digits.split_at(1);
        let dot = if rest.is_empty() { "" } else { "." };
        let sign = if point > 0 { "+" } else { "-" };
        format!("{first}{dot}{rest}e{sign}{}", (point - 1).abs())
    };
    if number < 0.0 {
        format!("-{written}")
    } else {
        written
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_are_read_as_javascript_reads_them() {
        for (text, number) in [
            ("", 0.0),
            (" \u{feff}47180\n", 47180.0),
            ("0x10", 16.0),
            ("0B11", 3.0),
            (".5", 0.5),
            ("5.", 5.0),
            ("-1e3", -1000.0),
            ("-Infinity", f64::NEG_INFINITY),
        ] {
            assert_eq!(read(text), number, "{text:?}");
        }
        for text in [
            "inf", "NaN", "1 2", "0x", "0xg", "-0x1", "1_0", "\u{85}1", "é1", ".",
        ] {
            assert!(read(text).is_nan(), "{text:?}");
        }
    }

    #[test]
    fn numbers_are_written_as_javascript_writes_them() {
        for (number, written) in [
            (-0.0, "0"),
            (100.0, "100"),
            (1e21, "1e+21"),
            (123456789012345680000.0, "123456789012345680000"),
            (0.000001, "0.000001"),
            (1.5e-7, "1.5e-7"),
            (-12.25, "-12.25"),
            (f64::MAX, "1.7976931348623157e+308"),
            (5e-324, "5e-324"),
        ] {
            assert_eq!(text(number), written);
        }
    }
}
