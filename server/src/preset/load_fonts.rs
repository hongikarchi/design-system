//! Fonts are declared in a stylesheet of `public/fonts/`, which a page has to load. The program may not write a page,
//! but a value file can import that stylesheet by its served address, and whatever shows the values loads them too.

use super::presets::OpenPreset;
use super::taking::Changes;
use crate::errors::{Refusal, failed};
use crate::js::number::is_space;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use crate::js::uri;
use crate::project::css::without_comments;
use crate::project::edit_css::{Edit, apply_edits, line_end};
use crate::project::files::{
    below, each, ends_in, is_read, is_under, line_of, read_bytes, read_json, text_of,
};
use crate::project::git::project_files;
use crate::project::layout::WEB_FONTS;
use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

/// Whether the project is built by Vite, which finds `/fonts/fonts.css` in `public/` wherever a stylesheet imports it.
pub fn uses_vite(root: &str) -> Result<bool, Refusal> {
    let manifest = read_json(root, "package.json")?.unwrap_or_default();
    let kinds = ["dependencies", "devDependencies"];
    let mut kinds = kinds.iter().filter_map(|kind| manifest.get(*kind));
    Ok(kinds.any(|packages| packages.get("vite").is_some()))
}

/// Whether a file, a stylesheet's comments left out, names the served address.
pub fn names(root: &str, file: &str, served: &str) -> Result<bool, Refusal> {
    if !is_read(file) {
        return Ok(false);
    }
    let text = read_bytes(root, file)?.and_then(text_of);
    let mut text = text.unwrap_or_default();
    if file.ends_with(".css") {
        text = without_comments(&text);
    }
    Ok(text.contains(&served[1..]))
}

/// Whether a page, a script or a stylesheet of the project names the served file.
pub fn is_loaded(root: &str, served: &str) -> Result<bool, Refusal> {
    let files = project_files(root)?;
    let named: Result<Vec<bool>, Refusal> = each(&files.all, |file| names(root, file, served))
        .into_iter()
        .collect();
    Ok(named?.contains(&true))
}

/// A stylesheet with an import added before everything but its opening comments: after a rule it would not count.
pub fn with_import(text: &str, served: &str) -> String {
    static OPENING: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"^\uFEFF?(?:\s*(?:\/\*[\s\S]*?\*\/|@charset[^;]*;))*"));
    static IMPORT: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*@import\b"));
    let eol = line_end(text);
    let opening = OPENING.find(text).map_or(0, |opening| opening.end());
    let rest = &text[opening..];
    let gap = rest.len() - rest.trim_start_matches(is_space).len();
    let before = if opening > 0 { eol } else { "" };
    let goes_on = !IMPORT.is_match(rest) && !trim(rest).is_empty();
    let after = eol.repeat(1 + usize::from(goes_on));
    let line = format!("{before}@import '{served}';{after}");
    apply_edits(text, vec![Edit::new(opening..opening + gap, line)])
}

/// A family as another package or service names it: `Inter Variable` and `inter` are one.
fn plain_name(family: &str) -> String {
    static VARIABLE: LazyLock<Regex> = LazyLock::new(|| pattern(r"\bvariable\b"));
    let family = family.to_lowercase();
    let mut family = VARIABLE.replace(&family, "").into_owned();
    family.retain(|char| char.is_ascii_lowercase() || char.is_ascii_digit());
    family
}

/// The families a stylesheet declares, by their plain names.
fn families_in(css: &str) -> Vec<String> {
    static FACE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(r#"@font-face\s*\{[^}]*?font-family:\s*(?:'([^;'"}]+)'|"([^;'"}]+)"|([^;'"}]+))"#)
    });
    let faces = FACE.captures_iter(css);
    let family = faces.filter_map(|face| face.iter().skip(1).flatten().next());
    family.map(|family| plain_name(family.as_str())).collect()
}

/// The text with its comments blanked out, so that the lines keep their numbers. What the pattern holds in a group stays.
fn blank(text: &str, comments: &Regex) -> String {
    let blanked = comments.replace_all(text, |found: &regex::Captures| {
        let kept = found.get(1).map_or("", |kept| kept.as_str());
        let blank = |char| if char == '\n' { '\n' } else { ' ' };
        let comment = found[0][kept.len()..].chars().map(blank);
        kept.chars().chain(comment).collect::<String>()
    });
    blanked.into_owned()
}

/// One way a file loads fonts: where it stands, what tells it from another way, and the families it brings.
struct Loader {
    line: usize,
    way: String,
    families: Vec<String>,
}

/// How one file loads any of the preset's families.
struct Loaders<'a> {
    /// The address of the preset's stylesheet, without its first `/`.
    served: &'a str,
    /// The preset's families.
    all: &'a [String],
    found: Vec<Loader>,
}

impl Loaders<'_> {
    fn add(&mut self, way: String, line: usize, families: Vec<String>) {
        let families: Vec<String> = families
            .into_iter()
            .filter(|family| self.all.contains(family))
            .collect();
        // the weights of one family a package gives one by one are one way
        if !families.is_empty() && self.found.iter().all(|one| one.way != way) {
            self.found.push(Loader {
                line,
                way,
                families,
            });
        }
    }

    fn load(&mut self, address: &str, line: usize) -> Result<(), Refusal> {
        static PACKAGE: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"@fontsource(?:-variable)?\/([\w-]+)"));
        static SERVICE: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"\bfonts\.(?:googleapis|bunny)\."));
        static FAMILY: LazyLock<Regex> = LazyLock::new(|| pattern(r"family=([^&:]+)"));
        let near = address.strip_prefix("./");
        let near = near
            .or_else(|| address.strip_prefix('/'))
            .unwrap_or(address);
        if near.strip_prefix("public/").unwrap_or(near) == self.served {
            self.add(format!("the stylesheet {line}"), line, self.all.to_vec());
            return Ok(());
        }
        if let Some(package) = PACKAGE.captures(address) {
            let families = vec![plain_name(&package[1])];
            self.add(format!("package {}", &package[1]), line, families);
            return Ok(());
        }
        if SERVICE.is_match(address) {
            for family in FAMILY.captures_iter(address) {
                let name = uri::decode(&family[1]).ok_or_else(|| failed("URI malformed"))?;
                let families = vec![plain_name(&name.replace('+', " "))];
                self.add(format!("service {}", &family[1]), line, families);
            }
        }
        Ok(())
    }

    /// A link of a page, an import of a stylesheet or a script, whether of the preset's stylesheet, of a package or of a
    /// font service, or a declaration of its own.
    fn read(&mut self, file: &str, text: &str) -> Result<(), Refusal> {
        static PAGE_COMMENT: LazyLock<Regex> = LazyLock::new(|| pattern(r"<!--[\s\S]*?-->"));
        static LINK: LazyLock<Regex> = LazyLock::new(|| any_case(r"<link\b[^>]*>"));
        static HREF: LazyLock<Regex> = LazyLock::new(|| any_case(r#"href=["']([^"']+)"#));
        static REL: LazyLock<Regex> = LazyLock::new(|| any_case(r#"rel=["']?stylesheet"#));
        static COMMENT: LazyLock<Regex> = LazyLock::new(|| pattern(r"\/\*[\s\S]*?\*\/"));
        static IMPORT: LazyLock<Regex> = LazyLock::new(|| {
            pattern(r#"@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^"')\s;]+))"#)
        });
        static FACE: LazyLock<Regex> = LazyLock::new(|| pattern(r"@font-face\b"));
        // the start of a line, as JavaScript tells one
        static SCRIPT_COMMENT: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"\/\*[\s\S]*?\*\/|(^|[\n\r\u2028\u2029])[ \t]*\/\/.*"));
        static SCRIPT_IMPORT: LazyLock<Regex> = LazyLock::new(|| {
            pattern(
                r#"(?:^|[\n\r\u2028\u2029])([ \t]*import\s+(?:[^'"\n]*\sfrom\s+)?["']([^"']+)["'])"#,
            )
        });
        if ends_in(file, &["htm", "html"]) {
            let said = blank(text, &PAGE_COMMENT);
            for link in LINK.find_iter(&said) {
                let address = HREF.captures(link.as_str());
                if let Some(address) = address.filter(|_| REL.is_match(link.as_str())) {
                    self.load(&address[1], line_of(&said, link.start()))?;
                }
            }
        } else if ends_in(file, &["css", "scss", "sass", "less"]) {
            let said = blank(text, &COMMENT);
            for one in IMPORT.captures_iter(&said) {
                let address = one.iter().skip(1).flatten().next();
                let address = address.map_or("", |address| address.as_str());
                self.load(address, line_of(&said, one.get_match().start()))?;
            }
            // a family is declared in many pieces
            if let Some(own) = FACE.find(&said) {
                let line = line_of(&said, own.start());
                self.add("its own".into(), line, families_in(&said));
            }
        } else if !ends_in(file, &["mdx", "svg"]) {
            let said = blank(text, &SCRIPT_COMMENT);
            for one in SCRIPT_IMPORT.captures_iter(&said) {
                let start = one.get(1).map_or(0, |line| line.start());
                self.load(&one[2], line_of(&said, start))?;
            }
        }
        Ok(())
    }
}

/// The lines of a project, as `file:line`, that load the same family of the preset's fonts more than once on a page, as
/// the project stands after a change. Two pages that each load it once are no fault.
pub fn loaded_twice(
    root: &str,
    preset: &OpenPreset,
    changes: &Changes,
) -> Result<Vec<String>, Refusal> {
    let after = |file: &str| -> Result<String, Refusal> {
        let bytes = match changes.get(file) {
            Some(change) => change.after.clone(),
            None => read_bytes(root, file)?,
        };
        Ok(bytes.and_then(text_of).unwrap_or_default())
    };
    let mut sheet = None;
    for file in preset.files.iter().filter(|file| file.is_font_sheet()) {
        if !after(&file.to)?.is_empty() {
            sheet = Some(file);
            break;
        }
    }
    let Some(sheet) = sheet else {
        return Ok(Vec::new());
    };
    let served = sheet.served().trim_start_matches('/');
    // what it brings in the project: a family whose line was taken out is not loaded by it
    let text = without_comments(&after(&sheet.to)?);
    let mut families = families_in(&text);
    for file in preset.files.iter().filter(|file| file.is_font_css()) {
        if text.contains(below(WEB_FONTS, &file.to)) {
            families.extend(families_in(&after(&file.to)?));
        }
    }
    let mut seen = HashSet::new();
    families.retain(|family| seen.insert(family.clone()));

    let listing = project_files(root)?;
    let mut seen = HashSet::new();
    let changed = changes.iter().map(|change| &change.path);
    let files: Vec<&String> = listing
        .all
        .iter()
        .chain(changed)
        .filter(|file| is_read(file) && !is_under(file, WEB_FONTS) && seen.insert(*file))
        .collect();
    let found = each(&files, |file| -> Result<Vec<Loader>, Refusal> {
        let mut loaders = Loaders {
            served,
            all: &families,
            found: Vec::new(),
        };
        loaders.read(file, &after(file)?)?;
        Ok(loaders.found)
    });
    let mut loaders: Vec<(&str, Loader)> = Vec::new();
    for (file, found) in files.iter().zip(found) {
        loaders.extend(found?.into_iter().map(|one| (file.as_str(), one)));
    }

    let mut twice = HashSet::new();
    for family in &families {
        let of = loaders.iter().enumerate();
        let of = of.filter(|(_, (_, one))| one.families.contains(family));
        let of: Vec<(usize, &str)> = of.map(|(at, (file, _))| (at, *file)).collect();
        let mut per_page: HashMap<&str, usize> = HashMap::new();
        for (_, file) in &of {
            if ends_in(file, &["htm", "html"]) {
                *per_page.entry(file).or_default() += 1;
            }
        }
        let everywhere = of.len() - per_page.values().sum::<usize>();
        if everywhere + per_page.values().max().unwrap_or(&0) > 1 {
            twice.extend(of.iter().map(|(at, _)| *at));
        }
    }
    let lines = loaders.iter().enumerate();
    let lines = lines.filter(|(at, _)| twice.contains(at));
    Ok(lines
        .map(|(_, (file, one))| format!("{file}:{}", one.line))
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_import_goes_before_everything_but_the_opening_comments() {
        let line = "@import '/f.css';";
        for (text, after) in [
            ("", format!("{line}\n")),
            (":root {}\n", format!("{line}\n\n:root {{}}\n")),
            ("@import 'a';\n", format!("{line}\n@import 'a';\n")),
            (
                "\u{feff}/* a */\r\n@charset 'x';\r\n\r\n:root {}",
                format!("\u{feff}/* a */\r\n@charset 'x';\r\n{line}\r\n\r\n:root {{}}"),
            ),
        ] {
            assert_eq!(with_import(text, "/f.css"), after);
        }
    }

    #[test]
    fn a_file_loads_a_family_in_many_ways() {
        let all = ["inter".to_owned(), "notosans".into()];
        let ways = |file: &str, text: &str| {
            let mut loaders = Loaders {
                served: "fonts/fonts.css",
                all: &all,
                found: Vec::new(),
            };
            loaders.read(file, text).unwrap();
            let found = loaders.found.into_iter();
            let said = found.map(|one| format!("{} {} {:?}", one.line, one.way, one.families));
            said.collect::<Vec<_>>()
        };
        let page = "<!--\n<link rel=stylesheet href='/fonts/fonts.css'>\n-->\n<LINK href=\"/fonts/fonts.css\" rel=\"stylesheet\">\n<link rel='stylesheet' href='https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400&family=Lato'>";
        assert_eq!(
            ways("a.html", page),
            [
                r#"4 the stylesheet 4 ["inter", "notosans"]"#,
                r#"5 service Noto+Sans ["notosans"]"#,
            ]
        );
        let sheet = "/* @import '/fonts/fonts.css'; */\n@import url( './public/fonts/fonts.css' );\n@font-face { src: x; font-family: \"Inter Variable\"; }\n@font-face{font-family:Lato}";
        assert_eq!(
            ways("a.css", sheet),
            [
                r#"2 the stylesheet 2 ["inter", "notosans"]"#,
                r#"3 its own ["inter"]"#,
            ]
        );
        let script = "// import '@fontsource/inter';\n/* a */ import '@fontsource/inter/400.css';\nimport '@fontsource/inter/700.css';\n  import x from \"@fontsource-variable/noto-sans\";\nconst a = 1; import '/fonts/fonts.css';";
        assert_eq!(
            ways("a.tsx", script),
            [
                r#"2 package inter ["inter"]"#,
                r#"4 package noto-sans ["notosans"]"#,
            ]
        );
    }
}
