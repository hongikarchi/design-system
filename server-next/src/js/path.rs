//! Node's `path`.

/// `path.extname` of a file's name: from its last point, unless that is where the name begins.
pub fn extension(name: &str) -> &str {
    match name.rfind('.') {
        None | Some(0) => "",
        Some(at) if name == ".." => &name[at + 1..],
        Some(at) => &name[at..],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_extension_is_what_node_takes_for_one() {
        for (name, found) in [
            ("a.b.css", ".css"),
            ("a.", "."),
            (".hidden", ""),
            (".hidden.js", ".js"),
            ("..", ""),
            ("a", ""),
            ("", ""),
        ] {
            assert_eq!(extension(name), found, "{name}");
        }
    }
}
