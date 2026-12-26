//! What `list_code_values` adds to the literals it finds (docs/SPEC.md, "Building a design system back from code"): how
//! each is used, its near-identical entries put with it, and a name to keep it under. Nothing is merged here.

use super::code_values::{CodeEntry, Used};
use super::literals::Kind;
use crate::js::number;
use crate::js::pattern::pattern;
use regex::Regex;
use serde::ser::SerializeMap;
use serde::{Serialize, Serializer};
use std::cmp::{Ordering, Reverse};
use std::collections::HashSet;
use std::sync::LazyLock;

/// An entry is put under another used at least this often,
const NEAR_HOST: usize = 5;
/// and at least this many times as often as it,
const NEAR_TIMES: usize = 2;
/// when the two colours are this close in CIELAB (ΔE 1976),
const NEAR_COLOR: f64 = 3.0;
/// or the two sizes of the same unit this close.
const NEAR_SIZE: f64 = 1.0;
/// A colour of more chroma than this is a point colour, whatever it is used for.
const ACCENT_CHROMA: f64 = 20.0;

/// The role of the property a value stands in.
#[derive(Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum CodeUse {
    Text,
    Ground,
    Line,
    Inner,
    Outer,
    Gap,
    Type,
}

/// The role of a property, by its CSS name.
pub fn use_of(property: &str) -> Option<CodeUse> {
    let starts = |all: &[&str]| all.iter().any(|one| property.starts_with(one));
    Some(match property {
        "font-size" | "font" => CodeUse::Type,
        _ if starts(&["padding"]) => CodeUse::Inner,
        _ if starts(&["margin"]) => CodeUse::Outer,
        _ if property.ends_with("gap") => CodeUse::Gap,
        _ if starts(&["background", "fill"]) => CodeUse::Ground,
        _ if starts(&[
            "border",
            "outline",
            "stroke",
            "column-rule",
            "text-decoration",
        ]) =>
        {
            CodeUse::Line
        }
        _ if property.ends_with("color") => CodeUse::Text,
        _ => return None,
    })
}

/// How often a value is used in each role, the role met first before the others.
struct Uses(Vec<(CodeUse, usize)>);

impl Uses {
    fn of(uses: &[Used]) -> Self {
        let mut counted: Vec<(CodeUse, usize)> = Vec::new();
        for role in uses.iter().filter_map(|one| one.used) {
            match counted.iter_mut().find(|(known, _)| *known == role) {
                Some((_, many)) => *many += 1,
                None => counted.push((role, 1)),
            }
        }
        Uses(counted)
    }

    fn many(&self, role: CodeUse) -> usize {
        let one = self.0.iter().find(|(known, _)| *known == role);
        one.map_or(0, |(_, many)| *many)
    }
}

impl Serialize for Uses {
    fn serialize<S: Serializer>(&self, to: S) -> Result<S::Ok, S::Error> {
        let mut map = to.serialize_map(Some(self.0.len()))?;
        for (role, many) in &self.0 {
            map.serialize_entry(role, many)?;
        }
        map.end()
    }
}

#[derive(Serialize)]
pub struct CodeValue {
    kind: Kind,
    value: String,
    r#where: Vec<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    in_script: bool,
    r#use: Uses,
    name: String,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    near: Vec<CodeValue>,
}

/// A colour's CIELAB, from the red, green and blue of its key (`#rrggbb`, `#rrggbbaa`).
fn lab_of(key: &str) -> [f64; 3] {
    let [r, g, b] = [1, 3, 5].map(|at| {
        let channel = key.get(at..at + 2);
        let channel = channel.and_then(|two| u8::from_str_radix(two, 16).ok());
        let share = f64::from(channel.unwrap_or_default()) / 255.0;
        if share <= 0.04045 {
            share / 12.92
        } else {
            ((share + 0.055) / 1.055).powf(2.4)
        }
    });
    let f = |t: f64| {
        if t > 0.008856 {
            t.cbrt()
        } else {
            7.787 * t + 16.0 / 116.0
        }
    };
    let x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
    let y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    let z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    [116.0 * y - 16.0, 500.0 * (x - y), 200.0 * (y - z)]
}

/// `Math.hypot`, to the last digit: two distances are compared.
fn hypot(sides: &[f64]) -> f64 {
    let largest = sides
        .iter()
        .fold(0.0, |most: f64, side| most.max(side.abs()));
    if largest == 0.0 {
        return 0.0;
    }
    let (mut sum, mut lost) = (0.0, 0.0);
    for side in sides {
        let share = side.abs() / largest;
        let add = share * share - lost;
        let next = sum + add;
        lost = (next - sum) - add;
        sum = next;
    }
    f64::sqrt(sum) * largest
}

/// An entry with what it is compared by.
struct One<'e> {
    entry: &'e CodeEntry,
    uses: Uses,
    /// A colour's place among the colours.
    lab: Option<[f64; 3]>,
    /// A size's number and unit.
    size: Option<(f64, &'e str)>,
}

impl<'e> One<'e> {
    fn of(entry: &'e CodeEntry) -> Self {
        static SIZE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^(-?[\d.]+)([a-z%]+)$"));
        let is_color = entry.kind == Kind::Color;
        let size = SIZE.captures(&entry.key).filter(|_| !is_color);
        One {
            entry,
            uses: Uses::of(&entry.uses),
            lab: is_color.then(|| lab_of(&entry.key)),
            size: size.map(|size| {
                let (_, [number, unit]) = size.extract();
                (number::read(number), unit)
            }),
        }
    }

    /// How far apart two entries of one kind are, or nothing when they are not to be compared: a colour that is not
    /// opaque, sizes of two units.
    fn distance(&self, other: &One) -> Option<f64> {
        if let (Some(a), Some(b)) = (self.lab, other.lab) {
            let opaque = self.entry.key.len() == 7 && other.entry.key.len() == 7;
            return opaque.then(|| hypot(&[a[0] - b[0], a[1] - b[1], a[2] - b[2]]));
        }
        let ((a, of), (b, unit)) = (self.size?, other.size?);
        (of == unit).then(|| (a - b).abs())
    }

    fn light(&self) -> f64 {
        self.lab.map_or(50.0, |lab| lab[0])
    }

    fn many(&self) -> usize {
        self.entry.uses.len()
    }

    /// What a colour is mostly used for.
    fn bucket(&self) -> &'static str {
        if self.lab.is_some_and(|lab| hypot(&lab[1..]) > ACCENT_CHROMA) {
            return "accent";
        }
        let roles = [CodeUse::Text, CodeUse::Ground, CodeUse::Line];
        let [text, ground, line] = roles.map(|role| self.uses.many(role));
        if ground > text && ground >= line {
            "ground"
        } else if line > text && line > ground {
            "line"
        } else {
            "ink"
        }
    }
}

/// A size's name: its number, with its unit unless it is px (`--type-16`, `--space-1-5rem`).
fn size_name(kind: &str, key: &str) -> String {
    static BETWEEN: LazyLock<Regex> = LazyLock::new(|| pattern(r"[^\w]+"));
    let key = key.strip_suffix("px").unwrap_or(key).replace('%', "pct");
    let name = BETWEEN.replace_all(&key, "-");
    let name = name.strip_prefix('-').unwrap_or(&name);
    format!("--{kind}-{}", name.strip_suffix('-').unwrap_or(name))
}

/// Names colours by their most common use and their lightness among the colours of that use.
fn name_colors(all: &[One], some: impl Fn(usize) -> bool, names: &mut [String]) {
    let mut taken: HashSet<String> = names.iter().cloned().collect();
    let some: Vec<usize> = (0..all.len())
        .filter(|&at| all[at].entry.kind == Kind::Color && some(at))
        .collect();
    for bucket in ["ink", "ground", "line", "accent"] {
        let mut these = some.clone();
        these.retain(|&at| all[at].bucket() == bucket);
        these.sort_by(|&a, &b| {
            let (a, b) = (&all[a], &all[b]);
            let lighter = a.light().partial_cmp(&b.light()).unwrap_or(Ordering::Equal);
            match bucket {
                "ink" => lighter,
                "ground" => lighter.reverse(),
                _ => b.many().cmp(&a.many()),
            }
        });
        let mut tried = 0;
        for at in these {
            names[at] = loop {
                tried += 1;
                let name = match tried {
                    1 => format!("--color-{bucket}"),
                    _ => format!("--color-{bucket}-{tried}"),
                };
                if taken.insert(name.clone()) {
                    break name;
                }
            };
        }
    }
}

/// The entries as `list_code_values` gives them.
pub fn suggest(entries: &[CodeEntry]) -> Vec<CodeValue> {
    let all: Vec<One> = entries.iter().map(One::of).collect();
    let mut near: Vec<Vec<usize>> = vec![Vec::new(); all.len()];
    let mut under = vec![false; all.len()];
    // the most used first: an entry joins the closest host found among those used more
    let mut by_use: Vec<usize> = (0..all.len()).collect();
    by_use.sort_by_key(|&at| Reverse(all[at].many()));
    let hosts = by_use.partition_point(|&at| all[at].many() >= NEAR_HOST);
    for &at in &by_use {
        let one = &all[at];
        if one.entry.in_script || !near[at].is_empty() {
            continue;
        }
        let limit = match one.entry.kind {
            Kind::Color => NEAR_COLOR,
            _ => NEAR_SIZE,
        };
        let mut host = None;
        let mut best = f64::INFINITY;
        for &other_at in &by_use[..hosts] {
            let other = &all[other_at];
            if other.many() < NEAR_TIMES * one.many() {
                break;
            }
            if other.entry.kind != one.entry.kind || other.entry.in_script || under[other_at] {
                continue;
            }
            let distance = one.distance(other).unwrap_or(f64::INFINITY);
            if distance <= limit && distance < best {
                (host, best) = (Some(other_at), distance);
            }
        }
        if let Some(host) = host {
            under[at] = true;
            near[host].push(at);
        }
    }
    let mut names: Vec<String> = all
        .iter()
        .map(|one| match one.entry.kind {
            Kind::Color => String::new(),
            Kind::Type => size_name("type", &one.entry.key),
            Kind::Space => size_name("space", &one.entry.key),
        })
        .collect();
    // the entries shown on their own take the first names; their near ones the next
    name_colors(&all, |at| !under[at], &mut names);
    name_colors(&all, |at| under[at], &mut names);
    let shown = |at: usize, near: Vec<CodeValue>| {
        let entry = all[at].entry;
        let place = |one: &Used| format!("{}:{}", one.file, one.line);
        CodeValue {
            kind: entry.kind,
            value: entry.value.clone(),
            r#where: entry.uses.iter().map(place).collect(),
            in_script: entry.in_script,
            r#use: Uses::of(&entry.uses),
            name: names[at].clone(),
            near,
        }
    };
    let alone = (0..all.len()).filter(|&at| !under[at]);
    alone
        .map(|at| {
            shown(
                at,
                near[at].iter().map(|&one| shown(one, Vec::new())).collect(),
            )
        })
        .collect()
}
