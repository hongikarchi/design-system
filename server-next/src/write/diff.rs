//! What a change does to a file, line by line. Of the many ways to tell a change, both servers must tell the same one, so
//! the steps are those of the library the Node server uses (jsdiff 9).

use crate::project::files::text_in;
use serde::Serialize;
use std::rc::Rc;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum LineKind {
    Add,
    Del,
    Same,
    /// Kept lines left out: its text says where the next stand.
    Gap,
}

/// `DiffLine` of contracts/operations.ts.
#[derive(Clone, Debug, Serialize)]
pub struct DiffLine {
    pub kind: LineKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new: Option<u32>,
    pub text: Box<str>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum FileChange {
    Added,
    Changed,
    Deleted,
}

#[derive(Clone, Copy, Debug, Default, Serialize)]
pub struct Counts {
    pub added: usize,
    pub removed: usize,
}

/// `DiffFile` of contracts/operations.ts.
#[derive(Clone, Debug, Serialize)]
pub struct DiffFile {
    pub path: String,
    pub change: FileChange,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub binary: Option<bool>,
    pub lines: Vec<DiffLine>,
    pub size: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub uncommitted: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left_out: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left_out_counts: Option<Counts>,
}

/// How many kept lines stand around a change.
const AROUND: usize = 3;

/// One file's change as the screens and the agents show it: the changed lines with three kept ones around them.
pub fn diff_of(file: &str, before: Option<&[u8]>, after: Option<&[u8]>) -> DiffFile {
    let change = match (before, after) {
        (None, _) => FileChange::Added,
        (_, None) => FileChange::Deleted,
        _ => FileChange::Changed,
    };
    let lines = text_in(before.unwrap_or_default())
        .zip(text_in(after.unwrap_or_default()))
        .map(|(old, new)| lines_of(old, new));
    DiffFile {
        path: file.into(),
        change,
        binary: lines.is_none().then_some(true),
        lines: lines.unwrap_or_default(),
        size: after.or(before).unwrap_or_default().len(),
        uncommitted: None,
        left_out: None,
        left_out_counts: None,
    }
}

/// Lines that follow each other and fared the same.
struct Step {
    kind: LineKind,
    many: usize,
    before: Option<Rc<Step>>,
}

impl Drop for Step {
    /// One after the other: a long change is a long chain.
    fn drop(&mut self) {
        let mut next = self.before.take();
        while let Some(step) = next {
            next = Rc::into_inner(step).and_then(|mut step| step.before.take());
        }
    }
}

/// A way through both texts as far as it came: its last line of the old one, and the steps to there.
struct Way {
    old: isize,
    last: Option<Rc<Step>>,
}

impl Way {
    /// The way with one line more, that came or went.
    fn with(&self, kind: LineKind) -> Way {
        let step = match &self.last {
            Some(last) if last.kind == kind => Step {
                kind,
                many: last.many + 1,
                before: last.before.clone(),
            },
            last => Step {
                kind,
                many: 1,
                before: last.clone(),
            },
        };
        Way {
            old: self.old + isize::from(kind == LineKind::Del),
            last: Some(Rc::new(step)),
        }
    }

    /// Goes on for as long as both texts say the same; gives its last line of the new one.
    fn go_on(&mut self, diagonal: isize, old: &[&str], new: &[&str]) -> isize {
        let (from_old, from_new) = (self.old + 1, self.old - diagonal + 1);
        let rest = old[from_old as usize..].iter();
        let many = rest
            .zip(&new[from_new as usize..])
            .take_while(|(a, b)| a == b)
            .count();
        if many > 0 {
            self.old += many as isize;
            self.last = Some(Rc::new(Step {
                kind: LineKind::Same,
                many,
                before: self.last.take(),
            }));
        }
        self.old - diagonal
    }
}

/// The shortest way from one text to the other, as what became of how many lines.
fn steps(old: &[&str], new: &[&str]) -> Vec<(LineKind, usize)> {
    let told = |way: Way| {
        let mut all = Vec::new();
        let mut next = way.last.as_ref();
        while let Some(step) = next {
            all.push((step.kind, step.many));
            next = step.before.as_ref();
        }
        all.reverse();
        all
    };
    let (old_end, new_end) = (old.len() as isize, new.len() as isize);
    let mut way = Way {
        old: -1,
        last: None,
    };
    let at = way.go_on(0, old, new);
    if way.old + 1 >= old_end && at + 1 >= new_end {
        return told(way);
    }
    // of each diagonal the way that came furthest: 0, -1, 1, -2, 2, …
    let place = |diagonal: isize| {
        let twice = 2 * diagonal.unsigned_abs();
        if diagonal < 0 { twice - 1 } else { twice }
    };
    let mut best = vec![Some(way)];
    // a way at the end of one text has only the other one to go through: beyond it there is nothing shorter
    let (mut lowest, mut highest) = (isize::MIN, isize::MAX);
    for edits in 1.. {
        best.resize_with(place(edits + 1) + 1, || None);
        let mut diagonal = lowest.max(-edits);
        while diagonal <= highest.min(edits) {
            let gone = best[place(diagonal - 1)].take();
            let come = best[place(diagonal + 1)].as_ref();
            let gone = gone.filter(|way| way.old + 1 < old_end);
            let come = come.filter(|way| (0..new_end).contains(&(way.old - diagonal)));
            let next = match (gone, come) {
                (Some(gone), Some(come)) if gone.old < come.old => Some(come.with(LineKind::Add)),
                (Some(gone), _) => Some(gone.with(LineKind::Del)),
                (None, Some(come)) => Some(come.with(LineKind::Add)),
                (None, None) => None,
            };
            let next = match next {
                Some(mut way) => {
                    let at = way.go_on(diagonal, old, new);
                    let (old_done, new_done) = (way.old + 1 >= old_end, at + 1 >= new_end);
                    if old_done && new_done {
                        return told(way);
                    }
                    if old_done {
                        highest = highest.min(diagonal - 1);
                    }
                    if new_done {
                        lowest = lowest.max(diagonal + 1);
                    }
                    Some(way)
                }
                None => None,
            };
            best[place(diagonal)] = next;
            diagonal += 2;
        }
    }
    unreachable!("every text becomes every other one")
}

/// The lines shown of a change from one text to another.
fn lines_of(old: &str, new: &str) -> Vec<DiffLine> {
    let old: Vec<&str> = old.split_inclusive('\n').collect();
    let new: Vec<&str> = new.split_inclusive('\n').collect();
    let steps = steps(&old, &new);
    let mut shown = Vec::new();
    // how many lines of each text are behind, and where the lines shown together began
    let (mut old_at, mut new_at) = (0, 0);
    let mut open: Option<(usize, usize, usize)> = None;
    for (i, &(kind, many)) in steps.iter().enumerate() {
        if kind != LineKind::Same {
            if open.is_none() {
                let kept = if i == 0 {
                    0
                } else {
                    steps[i - 1].1.min(AROUND)
                };
                open = Some((shown.len(), old_at - kept, new_at - kept));
                shown.push(gap(String::new()));
                for back in (1..=kept).rev() {
                    let line = old[old_at - back];
                    push(&mut shown, kind_same(old_at - back, new_at - back), line);
                }
            }
            for _ in 0..many {
                if kind == LineKind::Add {
                    push(&mut shown, (kind, None, Some(new_at)), new[new_at]);
                    new_at += 1;
                } else {
                    push(&mut shown, (kind, Some(old_at), None), old[old_at]);
                    old_at += 1;
                }
            }
            continue;
        }
        if let Some(began) = open {
            let joins = many <= 2 * AROUND && i + 1 < steps.len();
            let kept = if joins { many } else { many.min(AROUND) };
            for on in 0..kept {
                let line = old[old_at + on];
                push(&mut shown, kind_same(old_at + on, new_at + on), line);
            }
            if !joins {
                close(&mut shown, began, old_at + kept, new_at + kept);
                open = None;
            }
        }
        old_at += many;
        new_at += many;
    }
    if let Some(began) = open {
        close(&mut shown, began, old_at, new_at);
    }
    shown
}

type Numbered = (LineKind, Option<usize>, Option<usize>);

fn kind_same(old: usize, new: usize) -> Numbered {
    (LineKind::Same, Some(old), Some(new))
}

fn gap(text: String) -> DiffLine {
    DiffLine {
        kind: LineKind::Gap,
        old: None,
        new: None,
        text: text.into(),
    }
}

fn push(shown: &mut Vec<DiffLine>, (kind, old, new): Numbered, line: &str) {
    let text = line.strip_suffix('\n');
    let number = |at: Option<usize>| at.map(|at| at as u32 + 1);
    let bare = text.unwrap_or(line);
    shown.push(DiffLine {
        kind,
        old: number(old),
        new: number(new),
        text: bare.strip_suffix('\r').unwrap_or(bare).into(),
    });
    if text.is_none() {
        shown.push(gap("\\ No newline at end of file".into()));
    }
}

/// Says before the lines shown together which they are of each text.
fn close(
    shown: &mut [DiffLine],
    (first, old, new): (usize, usize, usize),
    old_at: usize,
    new_at: usize,
) {
    let text = format!(
        "@@ -{},{} +{},{} @@",
        old + 1,
        old_at - old,
        new + 1,
        new_at - new
    );
    shown[first].text = text.into();
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shown(old: &str, new: &str) -> Vec<String> {
        let sign = |line: &DiffLine| match line.kind {
            LineKind::Add => format!("+{}", line.text),
            LineKind::Del => format!("-{}", line.text),
            LineKind::Same => format!(" {}", line.text),
            LineKind::Gap => line.text.to_string(),
        };
        lines_of(old, new).iter().map(sign).collect()
    }

    #[test]
    fn a_change_is_shown_with_three_kept_lines_around_it() {
        let old: String = (1..=20).map(|n| format!("{n}\r\n")).collect();
        let new = old
            .replace("\n5\r\n", "\nfive\r\n")
            .replace("\n20\r\n", "\n");
        assert_eq!(
            shown(&old, &new),
            [
                "@@ -2,7 +2,7 @@",
                " 2",
                " 3",
                " 4",
                "-5",
                "+five",
                " 6",
                " 7",
                " 8",
                "@@ -17,4 +17,3 @@",
                " 17",
                " 18",
                " 19",
                "-20",
            ]
        );
        let near = old
            .replace("\n5\r\n", "\nfive\r\n")
            .replace("\n12\r\n", "\ntwelve\r\n");
        assert_eq!(shown(&old, &near).len(), 1 + 3 + 2 + 6 + 2 + 3);
        assert!(shown(&old, &old).is_empty());
    }

    #[test]
    fn a_last_line_without_its_end_says_so() {
        assert_eq!(
            shown("a\nb", "a\nb\n"),
            [
                "@@ -1,2 +1,2 @@",
                " a",
                "-b",
                "\\ No newline at end of file",
                "+b"
            ]
        );
        assert_eq!(
            shown("", "a"),
            ["@@ -1,0 +1,1 @@", "+a", "\\ No newline at end of file"]
        );
    }

    #[test]
    fn what_is_no_text_has_no_lines() {
        let diff = diff_of("a.png", None, Some(b"a\0"));
        assert_eq!(
            (diff.binary, diff.lines.len(), diff.size),
            (Some(true), 0, 2)
        );
        assert_eq!(diff.change, FileChange::Added);
        let gone = diff_of("a", Some(b"abc"), None);
        assert_eq!((gone.change, gone.size), (FileChange::Deleted, 3));
    }

    #[test]
    fn a_long_change_is_told_without_going_deep() {
        let old: String = (0..60_000).map(|n| format!("{n}\n")).collect();
        let new: String = (0..60_000)
            .map(|n| {
                if n % 200 == 0 {
                    "x\n".into()
                } else {
                    format!("{n}\n")
                }
            })
            .collect();
        assert_eq!(
            shown(&old, &new)
                .iter()
                .filter(|line| line.starts_with('+'))
                .count(),
            300
        );
    }
}
