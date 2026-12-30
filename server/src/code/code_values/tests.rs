//! What a text gives (of whole projects: `tests/server/code-values.test.ts`).

use super::*;

/// What the literals of a text are that `some` takes, as `kind written`, in the order they are written.
fn found_by(file: &str, text: &str, some: fn(&FileLiteral) -> bool) -> Vec<String> {
    let found = literals_in(file, text).found.unwrap();
    let some = found.literals.iter().filter(|one| some(one));
    some.map(|one| {
        let kind = match one.literal.kind {
            Kind::Color => "color",
            Kind::Type => "type",
            Kind::Space => "space",
        };
        format!("{kind} {}", one.literal.text)
    })
    .collect()
}

fn is_sure(one: &FileLiteral) -> bool {
    one.place != Place::Script && one.variable.is_none()
}

/// What the styles of a text give.
fn found(file: &str, text: &str) -> Vec<String> {
    found_by(file, text, is_sure)
}

/// What only a script's own text gives.
fn loose(text: &str) -> Vec<String> {
    found_by("a.js", text, |one| one.place == Place::Script)
}

fn in_css(text: &str) -> Vec<String> {
    found("a.css", &format!(".a {{ {text} }}"))
}

fn lines(file: &str, text: &str) -> Vec<usize> {
    let found = literals_in(file, text).found.unwrap();
    let sure = found.literals.iter().filter(|one| is_sure(one));
    sure.map(|one| one.line).collect()
}

const NONE: [&str; 0] = [];

#[test]
fn the_same_colour_or_size_written_differently_is_one_entry() {
    let same = |property: &str, values: &[&str]| {
        let text: String = values
            .iter()
            .map(|value| format!(".a {{ {property}: {value} }}\n"))
            .collect();
        let mut keys: Vec<String> = Vec::new();
        for one in literals_in("a.css", &text).found.unwrap().literals {
            if !keys.contains(&one.literal.key) {
                keys.push(one.literal.key);
            }
        }
        keys
    };
    for (values, key) in [
        (
            &[
                "#fff",
                "#FFFFFF",
                "#ffff",
                "white",
                "rgb(255 255 255)",
                "rgb(255,255,255)",
                "rgba(100%, 100%, 100%, 1)",
                "hsl(0 0% 100%)",
                "#ffffffff",
            ][..],
            "#ffffff",
        ),
        (
            &[
                "hsl(120deg 100% 25%)",
                "green",
                "hsla(120, 100%, 25.1%, 100%)",
            ],
            "#008000",
        ),
        (
            &["rgb(0 0 0 / 50%)", "rgba(0,0,0,.5)", "#00000080"],
            "#00000080",
        ),
    ] {
        assert_eq!(same("color", values), [key]);
    }
    assert_eq!(
        same("font-size", &["16px", "16.0PX", "12pt", "calc( 16px )"]),
        ["16px", "calc(16px)"]
    );
    assert_eq!(
        same("font-size", &[".5rem", "0.50rem", "8px"]),
        ["0.5rem", "8px"]
    );
}

#[test]
fn shorthands_give_each_of_their_literals() {
    for (text, gives) in [
        (
            "margin: 0 auto 12px -8px !important",
            &["space 12px", "space -8px"][..],
        ),
        (
            "padding: 4px 4px; padding-inline-start: 1em; row-gap: 2%",
            &["space 4px", "space 4px", "space 1em", "space 2%"],
        ),
        (
            "font: italic 700 14px/1.5 'Noto 16px', Tan; font: inherit",
            &["type 14px"],
        ),
        (
            "border: 1px solid red; box-shadow: 0 1px 2px rgb(0 0 0 / .2), 0 0 #ABC",
            &["color red", "color rgb(0 0 0 / .2)", "color #ABC"],
        ),
        (
            "background: url(#fff) no-repeat, linear-gradient(teal, #123 40%)",
            &["color teal", "color #123"],
        ),
    ] {
        assert_eq!(in_css(text), gives, "{text}");
    }
}

#[test]
fn calc_counts_whole_and_only_when_nothing_in_it_is_a_reference() {
    for (text, gives) in [
        (
            "padding: calc(100% - 32px) calc(var(--space-8) + 4px)",
            &["space calc(100% - 32px)"][..],
        ),
        (
            "font-size: clamp(1rem, 2vw + 4px, 3rem)",
            &["type clamp(1rem, 2vw + 4px, 3rem)"],
        ),
        ("padding: max(16px, env(safe-area-inset-bottom))", &[]),
        (
            "color: rgb(var(--ink) / .5); background: color-mix(in srgb, #fff 20%, red)",
            &["color #fff", "color red"],
        ),
    ] {
        assert_eq!(in_css(text), gives, "{text}");
    }
}

#[test]
fn what_only_looks_like_a_literal_is_none() {
    for text in [
        r##"content: "#fff red"; animation: red 1s; grid-area: tan; font-family: Tan"##,
        "color: darkred-ish; color: $red; color: var(--red); color: transparent",
        "width: 12px; line-height: 20px; color: #ff; color: #12345; margin: 0px",
    ] {
        assert_eq!(in_css(text), NONE, "{text}");
    }
    assert_eq!(
        in_css("/* color: #111; */ color: /* #222 */ #333"),
        ["color #333"]
    );
    let selectors = "#fff a:hover, .red { } a:not(.x) { } @media (min-width: 9px) { }";
    assert_eq!(found("a.css", selectors), NONE);
}

#[test]
fn a_minified_file_reads_right_and_a_mistake_costs_no_more_than_its_block() {
    let min = "a{color:#FFF;margin:0 2px}@media(max-width:9px){b:hover{font:12px/1 a;gap:1px}}";
    assert_eq!(
        found("a.min.css", min),
        ["color #FFF", "space 2px", "type 12px", "space 1px"]
    );
    assert_eq!(lines("a.css", min), [1; 4]);
    let wrong = "a { b: (; color: tan }\n} c { content: \"x\n; color: red } d { color: blue }";
    assert_eq!(found("a.css", wrong), ["color red", "color blue"]);
}

#[test]
fn scss_has_comments_variables_maps_and_interpolation() {
    let text = "// color: #111;
$brand: #222; $name: red; $family: Tan, serif;
$map: (red: #333, size: 4px);
.a { .red-#{$x} & { color: rgba(#444, .5); margin: $gap 5px; padding: #{$a}px; } }";
    assert_eq!(
        found("a.scss", text),
        [
            "color #222",
            "color red",
            "color #333",
            "color #444",
            "space 5px"
        ]
    );
}

#[test]
fn a_page_gives_its_styles_the_colours_of_svg_and_old_tags_and_its_scripts() {
    let page = r##"<!-- <p style="color:#111"> -->
<style>.a { color: #222 } </style>
<a href="#fed" title="color: #123" style='margin: 3px; font-family: &quot;x&quot;; color: #333'>#456</a>
<svg><path fill="#444" stroke=tan d="M0 0"/><text font-size="12">red</text></svg>
<script>el.style.color = '#555'; const s = '#789';</script>
<script type="application/json">{ "style": { "color": "#abc" } }</script>"##;
    assert_eq!(
        found("a.html", page),
        [
            "color #222",
            "space 3px",
            "color #333",
            "color #444",
            "color tan",
            "type 12px",
            "color #555"
        ]
    );
    assert_eq!(lines("a.html", page), [2, 3, 3, 4, 4, 4, 5]);
}

#[test]
fn style_objects_of_a_script_are_found_wherever_they_are_declared() {
    let text = r##"
const box: React.CSSProperties = { padding: 8, color: 'red' };
const styles = { card: { gap: '4px' }, 'title': { color: on ? '#111' : "#222" } };
const chart = { color: 'blue', padding: 3 };
export const label = { fontSize: 11, color: `#333` };
export const A = () => <div style={{ ...base, margin: '0 -2px', fontSize: big ? 20 : 1.5, zIndex: 9 }}>
  <b style={box} title="color: #999" /><i style={styles.card} /><i style={styles[x]} fill="#888" />
</div>;
const base = { background: 'linear-gradient(' + a + ', #444)', lineHeight: 2 };
const theme = { primary: '#777' };"##;
    assert_eq!(
        found("a.tsx", text),
        [
            "space 8px",
            "color red",
            "space 4px",
            "color #111",
            "color #222",
            "type 11px",
            "color #333",
            "space -2px",
            "type 20px",
            "type 1.5px",
            "color #444"
        ]
    );
}

#[test]
fn the_style_of_an_element_and_style_attributes_in_html_written_as_text_are_found() {
    let text = r##"
el.style.marginTop = '6px'; el.style.cssText = "color:#111;padding:" + p + "px";
el.setAttribute('style', 'color: #222'); Object.assign(el.style, { color: '#333' });
el.innerHTML = '<p style="color:' + c + ';gap:7px">' + (ok ? '<b style=\'color:#444\'>' : '') +
  "<i style=\"color:#555\">";
el.innerHTML = `<p class="${a ? 'red' : ''}" style="color: ${c}; font-size: 13px; padding: ${n}px 9px">
  <b style="background:#666">`;
const re = /style="color:#999"/; // style="color:#888"`"##;
    assert_eq!(
        found("a.js", text),
        [
            "space 6px",
            "color #111",
            "color #222",
            "color #333",
            "space 7px",
            "color #444",
            "color #555",
            "type 13px",
            "space 9px",
            "color #666"
        ]
    );
    assert_eq!(lines("a.js", text).last(), Some(&7));
}

#[test]
fn a_style_attribute_filled_by_an_expression_is_read_in_every_outcome() {
    let filled = r##"
a = `<b style="${on ? 'color:#111;gap:1px' : ''}"><b style="top:0;color:${on ? '#222' : off || 'red'};margin:${8}px ${on ? '2px' : 4}">`;
b = '<b style="' + (on ? 'color:#333' : x) + '" title="' + (on ? 'color:#444' : y) + '">';"##;
    assert_eq!(
        found("a.js", filled),
        [
            "color #111",
            "space 1px",
            "color #222",
            "color red",
            "space 2px",
            "color #333"
        ]
    );
}

#[test]
fn outside_the_styles_what_a_script_draws_with_is_found() {
    let text = r##"
const palette = { a: '#111111', b: 'teal', c: ['tan', 0x222222] }, tones = ['#333', 'hsl(0 50% 50%)'];
function line(x, color = '#444', width = 1) { return `<path stroke="${color}" fill="#555" d="M0"/>`; }
const text = (p, t, size = 14, fill = '#666') => `<text font-size="${size}" fill="${fill}">${t}</text>`;
const label = (p, t, big) => text(p, t, big);
line(1, on ? '#777' : '#888', 2); text(p, 'x', 11); label(p, 'y', 22);
ctx.font = '700 13px Arial'; ctx.fillStyle = 'navy'; node.setAttribute('font-size', 12);
css = '.a { color: #999; margin: 4px; font-size: 15px }'; css += '<style>b { color: #aaa }</style>';
grid = '1px solid #bbb'; s += '<text font-size="9">' + '<text font-size=".2">';`"##;
    let text = text.trim_end_matches('`');
    assert_eq!(
        loose(text),
        [
            "color #111111",
            "color teal",
            "color tan",
            "color #222222",
            "color #333",
            "color hsl(0 50% 50%)",
            "color #444",
            "color #555",
            "type 14px",
            "color #666",
            "color #777",
            "color #888",
            "type 11px",
            "type 22px",
            "type 13px",
            "color navy",
            "type 12px",
            "color #999",
            "type 15px",
            "color #aaa",
            "color #bbb",
            "type 9px"
        ]
    );
}

#[test]
fn an_address_a_key_a_number_or_a_word_that_only_looks_like_a_colour_is_none() {
    let text = r##"
document.querySelector('#abc123'); $('#fff'); go('#add'); go('#face'); link.href = '#a1b2c3';
const x = { href: '#def', id: '#123456', '#999999': 1 }; if (location.hash === '#111') map['#222222'];
fix = 'see #123 and #a1b2c3'; issue = '#1234'; log('red'); const size = 14; mask = 0xffffff;
expect(y).toBe('#000102'); a = '<a href="#fed">'; b = 'url(#abc)'; c = '#12345'; // '#333'"##;
    assert_eq!(loose(text), NONE);
}

#[test]
fn a_type_size_in_a_drawing_with_units_of_its_own_is_no_size_in_pixels() {
    for (head, size, gives) in [
        (r#"viewBox="0 0 42 29""#, "12", &[][..]),
        (r#"width="420" viewBox="0 0 42000 29700""#, "250", &[]),
        (r#"width="400" viewBox="0 0 400 200""#, ".23", &[]),
        (r#"viewBox="0 0 640 200""#, "11", &["type 11px"]),
        (r#"viewBox="0 0 42 29""#, "12px", &["type 12px"]),
    ] {
        let page = format!(r#"<svg {head}><text font-size="{size}">a</text></svg>"#);
        assert_eq!(found("a.html", &page), gives, "{page}");
    }
    let after = r#"<svg viewBox="0 0 9 9"></svg><text font-size="11">"#;
    assert_eq!(found("a.html", after), ["type 11px"]);
}

#[test]
fn a_script_with_types_is_read_whatever_its_name() {
    let typed = "const s: { color: string } = { color: '#111' }; el.style.color = s.color;\n\
        el.style.color = '#222' as string;";
    for file in ["a.ts", "a.tsx", "a.js", "a.mjs"] {
        assert_eq!(found(file, typed), ["color #222"], "{file}");
    }
}

#[test]
fn a_file_nested_as_deep_as_its_size_allows_does_not_end_the_program() {
    // half as large as a file may be: these are built to be tried out, and need more of the stack
    const SIZE: usize = 512 * 1024;
    let shapes = [
        ("a.js", "x=", "["),
        ("a.js", "", "{"),
        ("a.js", "x=", "!"),
        ("a.js", "x=", "a=>"),
        ("a.js", "", "a:"),
        ("a.js", "x=", "a=x="),
        ("a.js", "x=", "1+"),
        ("a.tsx", "x=", "<a>"),
        ("a.ts", "type X=", "["),
        ("a.ts", "type X=", "A<"),
        ("a.css", "", "a{"),
        ("a.html", "", "<svg>"),
    ];
    let left = crate::project::files::each_deep(&shapes, |(file, begins, open)| {
        let text = format!("{begins}{}", open.repeat(SIZE / open.len()));
        let read = literals_in(file, &(text + " // color"));
        read.found.is_some_and(|found| found.literals.is_empty())
    });
    assert_eq!(left, vec![true; shapes.len()]);
}
