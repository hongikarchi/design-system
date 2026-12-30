//! Which files of a project a file imports. It decides whether a part is used, and a part nobody uses may be deleted, so
//! a doubt counts as a use: an address that is neither a file here nor a package the project names is matched by its end.

use super::contents::Facts;
use super::css::without_comments;
use super::files::{ends_in, read_bytes, text_of};
use super::layout::file_named;
use crate::js::json;
use crate::js::path::{extension, folder_of, join, name_of};
use crate::js::pattern::{any_case, pattern};
use regex::Regex;
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};
use std::io;
use std::sync::{LazyLock, OnceLock};

const ENDINGS: [&str; 17] = [
    "",
    ".ts",
    ".tsx",
    ".mts",
    ".js",
    ".jsx",
    ".mjs",
    ".d.ts",
    ".css",
    ".scss",
    "/index.ts",
    "/index.tsx",
    "/index.js",
    "/index.jsx",
    "/index.mjs",
    "/index.css",
    "/index.scss",
];

/// What a file names, as it is written.
struct Named {
    addresses: Vec<String>,
    /// The patterns of `import.meta.glob`.
    globs: Vec<String>,
}

/// The addresses a script, a stylesheet or a page loads.
fn addresses(file: &str, text: &str, sure: bool) -> Vec<String> {
    static CSS: LazyLock<[Regex; 2]> = LazyLock::new(|| {
        [
            pattern(r#"@(?:import|use|forward)\s+(?:url\(\s*)?['"]?([^'")\s;]+)"#),
            pattern(r#"url\(\s*['"]?([^'")\s]+)"#),
        ]
    });
    static SCRIPT: LazyLock<[Regex; 7]> = LazyLock::new(|| {
        [
            pattern(r#"\bfrom\s*['"]([^'"\n]+)['"]"#),
            pattern(r#"\bimport\s*['"]([^'"\n]+)['"]"#),
            pattern(
                r#"\b(?:import|require|require\.resolve)\(\s*(?:\/\*[\s\S]*?\*\/\s*)?['"`]([^'"`\n]+)['"`]"#,
            ),
            pattern(r#"\bnew URL\(\s*['"`]([^'"`\n]+)['"`]\s*,\s*import\.meta\.url"#),
            pattern(r#"\bvi\.mock\(\s*['"`]([^'"`\n]+)['"`]"#),
            pattern(r#"\b(?:src|href)\s*=\s*["']([^"'\n]+)["']"#),
            // a build script may only name the file it copies, without importing it
            pattern(r#"['"`]([^'"`\n?#]+\.\w+)(?:[?#][^'"`\n]*)?['"`]"#),
        ]
    });
    let script = if sure {
        &SCRIPT[..SCRIPT.len() - 1]
    } else {
        &*SCRIPT
    };
    let without;
    let (patterns, text) = if ends_in(file, &["css", "scss", "sass", "less"]) {
        without = without_comments(text);
        (CSS.iter().chain(&[]), &*without)
    } else if ends_in(file, &["vue", "svelte", "htm", "html"]) {
        (script.iter().chain(&*CSS), text)
    } else {
        (script.iter().chain(&[]), text)
    };
    let mut seen = HashSet::new();
    let found = patterns.flat_map(|one| one.captures_iter(text));
    let found = found.map(|found| found.extract::<1>().1[0]);
    found
        .filter(|address| seen.insert(*address))
        .map(str::to_owned)
        .collect()
}

fn globs(text: &str) -> Vec<String> {
    static GLOB: LazyLock<Regex> = LazyLock::new(|| {
        pattern(r#"import\.meta\.glob(?:<[^(]*>)?\(\s*(\[[^\]]*\]|['"`][^'"`]+['"`])"#)
    });
    static ONE: LazyLock<Regex> = LazyLock::new(|| pattern(r#"['"`]([^'"`]+)['"`]"#));
    let all = GLOB
        .captures_iter(text)
        .map(|found| found.extract::<1>().1[0]);
    let all = all.flat_map(|list| ONE.captures_iter(list));
    all.map(|one| one[1].to_owned()).collect()
}

/// The files a glob names, or nothing when it is too long to be asked.
fn matcher(glob: &str) -> Option<Regex> {
    let mut source = String::from("^");
    let mut rest = glob;
    let mut in_list = false;
    while let Some(char) = rest.chars().next() {
        let (written, length) = match char {
            '*' if rest.starts_with("**/") => ("(?:.*/)?".into(), 3),
            '*' if rest.starts_with("**") => (".*".into(), 2),
            '*' => ("[^/]*".into(), 1),
            '?' => ("[^/]".into(), 1),
            '{' if !in_list && rest.contains('}') => {
                in_list = true;
                ("(?:".into(), 1)
            }
            ',' if in_list => ("|".into(), 1),
            '}' if in_list => {
                in_list = false;
                (")".into(), 1)
            }
            _ => (regex::escape(&rest[..char.len_utf8()]), char.len_utf8()),
        };
        source += &written;
        rest = &rest[length..];
    }
    Regex::new(&(source + "$")).ok()
}

/// JSON with comments and trailing commas, as a tsconfig may be; `null` when it does not parse.
fn read_loose(root: &str, file: &str) -> io::Result<Value> {
    static COMMENT: LazyLock<Regex> =
        LazyLock::new(|| pattern(r#"("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\/"#));
    static COMMA: LazyLock<Regex> = LazyLock::new(|| pattern(r#""(?:\\.|[^"\\])*"|,\s*([}\]])"#));
    let text = read_bytes(root, file)?
        .and_then(text_of)
        .unwrap_or_default();
    let bare = COMMENT.replace_all(&text, "$1");
    let bare = COMMA.replace_all(&bare, |found: &regex::Captures| {
        found
            .get(1)
            .map_or(&found[0], |bracket| bracket.as_str())
            .to_owned()
    });
    Ok(json::parse(&bare).unwrap_or_default())
}

/// A short name a project gives a folder in tsconfig's `paths`: what stands before the star, and where it leads.
struct Alias {
    name: String,
    star: bool,
    to: Vec<String>,
}

fn aliases(root: &str, file: &str) -> io::Result<Vec<Alias>> {
    let read = read_loose(root, file)?;
    let options = &read["compilerOptions"];
    let base = options["baseUrl"]
        .as_str()
        .unwrap_or(".")
        .replace('\\', "/");
    let without_star = |path: &str| path.strip_suffix('*').unwrap_or(path).to_owned();
    let alias = |(name, to): (&String, &Value)| Alias {
        name: without_star(name),
        star: name.ends_with('*'),
        to: to
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .map(|one| join(&base, &without_star(one)))
            .collect(),
    };
    Ok(options["paths"]
        .as_object()
        .into_iter()
        .flatten()
        .map(alias)
        .collect())
}

/// A path and every shorter end of it: `a/b/c.ts`, `b/c.ts`, `c.ts`.
fn ends(path: &str) -> impl Iterator<Item = &str> {
    let shorter = path.match_indices('/').map(|(at, _)| &path[at + 1..]);
    std::iter::once(path).chain(shorter)
}

/// Follows the addresses in a project's files.
pub struct Imports<'a> {
    root: &'a str,
    /// Whether a doubt is left out: what a file needs is asked then, not what it may use.
    sure: bool,
    /// Each from the project's root.
    project_files: Vec<&'a str>,
    files: HashSet<&'a str>,
    aliases: Vec<Alias>,
    packages: HashSet<String>,
    /// Every file by each of its ends. Made when the first address is in doubt.
    by_end: OnceLock<HashMap<&'a str, Vec<&'a str>>>,
}

impl<'a> Imports<'a> {
    pub fn new(root: &'a str, project_files: Vec<&'a str>) -> io::Result<Self> {
        static CONFIG: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"^(tsconfig[\w.-]*|jsconfig)\.json$"));
        let mut files: HashSet<&str> = project_files.iter().copied().collect();
        let always = ["tsconfig.json", "jsconfig.json"];
        let always: Vec<&str> = always
            .into_iter()
            .filter(|file| files.insert(file))
            .collect();
        let mut named = Vec::new();
        for file in project_files
            .iter()
            .chain(&always)
            .filter(|file| CONFIG.is_match(file))
        {
            named.extend(aliases(root, file)?);
        }
        let manifest = read_loose(root, "package.json")?;
        let kinds = [
            "dependencies",
            "devDependencies",
            "peerDependencies",
            "optionalDependencies",
        ];
        let packages = kinds.iter().filter_map(|kind| manifest[kind].as_object());
        Ok(Imports {
            root,
            sure: false,
            project_files,
            files,
            aliases: named,
            packages: packages.flat_map(Map::keys).cloned().collect(),
            by_end: OnceLock::new(),
        })
    }

    /// The same, without what is in doubt.
    pub fn sure(root: &'a str, project_files: Vec<&'a str>) -> io::Result<Self> {
        let imports = Imports::new(root, project_files)?;
        Ok(Imports {
            sure: true,
            ..imports
        })
    }

    fn is_package(&self, address: &str) -> bool {
        let parts = if address.starts_with('@') { 2 } else { 1 };
        let end = address
            .match_indices('/')
            .nth(parts - 1)
            .map_or(address.len(), |(at, _)| at);
        self.packages.contains(&address[..end])
    }

    /// The files whose path ends so.
    fn ending(&self, end: &str) -> &[&'a str] {
        let all = self.by_end.get_or_init(|| {
            let mut all: HashMap<&str, Vec<&str>> = HashMap::new();
            for file in &self.project_files {
                for end in ends(file) {
                    all.entry(end).or_default().push(file);
                }
            }
            all
        });
        all.get(end).map_or(&[], Vec::as_slice)
    }

    /// The file an exact path names; a `.js` in TypeScript may stand for the `.ts` beside it.
    fn at(&self, file: &str) -> Option<&'a str> {
        let written = file.strip_suffix('x').unwrap_or(file).strip_suffix("js");
        let bare = written.map(|bare| bare.strip_suffix(['c', 'm']).unwrap_or(bare));
        let bare = bare.and_then(|bare| bare.strip_suffix('.'));
        let mut path = String::new();
        [Some(file), bare].into_iter().flatten().find_map(|base| {
            ENDINGS.iter().find_map(|ending| {
                path.clear();
                path += base;
                path += ending;
                self.files.get(&*path).copied()
            })
        })
    }

    /// A build may put a file under another folder. The longest matching end is preferred; a file name alone can point
    /// to several parts.
    fn built(&self, address: &str) -> Vec<&'a str> {
        if self.sure || extension(name_of(address.trim_end_matches('/'))).is_empty() {
            return Vec::new();
        }
        let address = address.replace('\\', "/");
        let found = ends(&address)
            .map(|end| self.ending(end))
            .find(|files| !files.is_empty());
        found.unwrap_or_default().to_vec()
    }

    /// The files an address in a file leads to: one, none, or every likely one in doubt.
    pub fn find(&self, from: &str, address: &str) -> Vec<&'a str> {
        static SCHEME: LazyLock<Regex> = LazyLock::new(|| any_case(r"^[a-z][a-z\d+.-]*:"));
        let address = file_named(address);
        if address.is_empty() || address.starts_with("//") || SCHEME.is_match(address) {
            return Vec::new();
        }
        if let Some(beside) = self.at(&join(folder_of(from), address)) {
            return vec![beside];
        }
        if address.starts_with('.') {
            return self.built(address);
        }
        if let Some(from_top) = address.strip_prefix('/') {
            let served = self
                .at(from_top)
                .or_else(|| self.at(&format!("public{address}")));
            return served.map_or_else(|| self.built(address), |served| vec![served]);
        }
        for Alias { name, star, to } in &self.aliases {
            let Some(rest) = address.strip_prefix(&**name) else {
                continue;
            };
            if *star || rest.is_empty() {
                let found = to.iter().find_map(|folder| self.at(&join(folder, rest)));
                if let Some(file) = found {
                    return vec![file];
                }
            }
        }
        if self.is_package(address) {
            return Vec::new();
        }
        if let Some(own) = self.at(address) {
            return vec![own];
        }
        if self.sure {
            return Vec::new();
        }
        let matches = self.built(address);
        if !matches.is_empty() {
            return matches;
        }
        // a short name set elsewhere (a bundler's settings): whatever ends the same is taken for it
        let Some((_, end)) = address.split_once('/') else {
            return Vec::new();
        };
        let ending = |ending: &&str| self.ending(&format!("{end}{ending}")).to_vec();
        ENDINGS.iter().flat_map(ending).collect()
    }

    /// The files of the project that a file imports.
    pub fn of(&self, file: &str) -> io::Result<Vec<&'a str>> {
        static NAMED: [Facts<Named>; 2] = [Facts::new(), Facts::new()];
        let named = &NAMED[usize::from(self.sure)];
        let named = named.of(self.root, file, |text| Named {
            addresses: addresses(file, &text, self.sure),
            globs: globs(&text),
        })?;
        let Some(named) = named else {
            return Ok(Vec::new());
        };
        let mut seen = HashSet::from([file]);
        let mut found = Vec::new();
        let mut add = |file: &'a str| {
            if seen.insert(file) {
                found.push(file);
            }
        };
        named
            .addresses
            .iter()
            .flat_map(|one| self.find(file, one))
            .for_each(&mut add);
        for glob in named.globs.iter().filter(|glob| !glob.starts_with('!')) {
            let from = match glob.strip_prefix('/') {
                Some(from_top) => from_top.into(),
                None if glob.starts_with('.') => join(folder_of(file), glob),
                None => join(folder_of(file), &format!("**/{glob}")),
            };
            if let Some(matcher) = matcher(&from) {
                let matches = self
                    .project_files
                    .iter()
                    .filter(|file| matcher.is_match(file));
                matches.copied().for_each(&mut add);
            }
        }
        Ok(found)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Site;

    #[test]
    fn a_glob_is_read_as_vite_reads_it() {
        for (glob, yes, no) in [
            ("a/*.ts", "a/b.ts", "a/b/c.ts"),
            ("a/**/*.ts", "a/b.ts", "b/a/b.ts"),
            ("a/**", "a/b/c.ts", "b/a"),
            ("a/?.{ts,tsx}", "a/b.tsx", "a/b.jsx"),
            ("a+(b)/{c", "a+(b)/{c", "aab/{c"),
            ("a/{b{c}", "a/b{c", "a/bc"),
        ] {
            let matcher = matcher(glob).unwrap();
            assert!(matcher.is_match(yes), "{glob} {yes}");
            assert!(!matcher.is_match(no), "{glob} {no}");
        }
    }

    #[test]
    fn an_address_in_doubt_counts_as_a_use_and_not_as_a_need() {
        let files = [
            ("src/lib/cards/base.css", ""),
            ("src/lib/tags/base.css", ""),
            ("src/lib/icons/font.css", ""),
            (
                "src/page/index.html",
                r#"<link href="../built/lib/cards/base.css?v=1">"#,
            ),
            (
                "src/page/theme.css",
                r#"@import "/assets/css/base.css#main";"#,
            ),
            (
                "scripts/build.ts",
                "copy('font.css'); copy('src/lib/tags/base.css');",
            ),
        ];
        let site = Site::new(&files);
        let names = || files.iter().map(|(file, _)| *file).collect::<Vec<_>>();
        let doubted = Imports::new(&site.root, names()).unwrap();
        let sure = Imports::sure(&site.root, names()).unwrap();
        for (file, uses) in [
            ("src/page/index.html", &["src/lib/cards/base.css"][..]),
            (
                "src/page/theme.css",
                &["src/lib/cards/base.css", "src/lib/tags/base.css"],
            ),
            (
                "scripts/build.ts",
                &["src/lib/icons/font.css", "src/lib/tags/base.css"],
            ),
        ] {
            assert_eq!(doubted.of(file).unwrap(), uses, "{file}");
            assert!(sure.of(file).unwrap().is_empty(), "{file}");
        }
    }
}
