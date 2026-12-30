// Writes each item's `tokens: [...]` list from what its stylesheet block really uses, src/lib/ui/parts.css from ui.css,
// and the end of each look that is drawn as panels (PANEL_LOOKS, src/tokens/ui/themes/) from the panels of layout.css and
// navigation.css.
//   node scripts/sync-tokens.ts [topic ...]      (no topic: every topic with both files, and every layout topic)
//   node scripts/sync-tokens.ts --check          writes nothing; lists the files it would change and exits 1 if
//                                                 any (tests/sync-tokens.test.ts runs it, so `npm run check` does)
// A block starts at the marked comment "/* ===== <id> · <name> =====" and runs to the next one.
// Roles come from src/tokens/tokens.ts; a custom property that is not a role (a private --_x) is left out.
// Shared pieces styled before the first marked block (.ui-input, .ui-label ...) count for every
// item of the file whose markup uses their class.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { drawing, layout, ui } from '../src/tokens/tokens.ts';

/** a CSS rule of the layout or drawing stylesheets: the subject of each selector, and the declarations */
interface Rule {
  subjects: string[];
  body: string;
}
/** what this tool reads of catalog.json */
interface Catalog {
  topics: { items: { id: string; kind?: string }[] }[];
}

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lib = path.join(repo, 'src', 'lib');
const root = path.join(lib, 'ui'); // the UI topics
const drawRoot = path.join(lib, 'drawing');
const layoutRoot = path.join(lib, 'layout');
const layoutTopicsDir = path.join(lib, 'catalog', 'layout'); // the layout system's catalogue topics
/** every role path, in the registries' order: ui, drawing, layout */
const roles = [...ui, ...drawing, ...layout].flatMap((g) => g.items.map((t) => t.path));
/** a list as the tool writes it and as Prettier spreads it are the same list */
const sameList = (a: string, b: string): boolean =>
  a.replace(/\s+|,(?=\s*\])/g, '') === b.replace(/\s+|,(?=\s*\])/g, '');
/** the topic files to write, written at the end in Prettier's form (the same .prettierrc.json as npm run format) */
const pending: [string, string][] = [];
const byVar = new Map(roles.map((r) => ['--' + r.replaceAll('/', '-'), r]));
const rolesUsed = (body: string): string[] =>
  [...body.matchAll(/var\((--[a-z0-9-]+)/g)]
    .map((x) => byVar.get(x[1]!))
    .filter((r): r is string => !!r);
const dir = path.join(root, 'topics');
/* a vocabulary term (kind: 'term') lists the roles its concept is about, set by hand; the roles its
   sample's furniture uses are not its values, so terms are left alone here */
const catFile = path.join(lib, 'catalog', 'catalog.json');
const kinds = new Map(
  fs.existsSync(catFile)
    ? (JSON.parse(fs.readFileSync(catFile, 'utf8')) as Catalog).topics.flatMap((t) =>
        t.items.map((i) => [i.id, i.kind] as const),
      )
    : [],
);
/* layout topic -> its file. The topics are moving from `.js` (registered with UI.topic(...)) to `.ts` (registered by
   index.ts; sample.ts is not a topic): a `.ts` file wins over a `.js` file of the same name. */
const layoutFiles = new Map<string, string>();
for (const f of fs.readdirSync(layoutTopicsDir)) {
  const name = f.slice(0, -3);
  if (f.endsWith('.ts') && f !== 'index.ts' && f !== 'sample.ts') layoutFiles.set(name, f);
  else if (
    f.endsWith('.js') &&
    !layoutFiles.has(name) &&
    /UI\.topic\(/.test(fs.readFileSync(path.join(layoutTopicsDir, f), 'utf8'))
  )
    layoutFiles.set(name, f);
}
const layoutTopics = [...layoutFiles.keys()];
const check = process.argv.includes('--check');
/** a line of progress; --check says only what is out of step */
const say = (line: string): void => void (check || console.log(line));
const named = process.argv.slice(2).filter((a) => a !== '--check');
const topics = named.length
  ? named
  : [
      ...fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && !f.endsWith('.test.ts'))
        .map((f) => f.slice(0, -3)),
      ...layoutTopics,
    ];

/* A layout topic has no stylesheet of its own: its parts are styled in the layout system's files. An item's roles
   are those of every rule whose subject carries the item's class, one of its __pieces, or a class named in the item's
   `classes: [...]`. The subject is the last compound of a selector that names a layout- (or draw-) class, so
   ".layout-toc__names b" counts for the index and ".layout-page[data-mode=dark] .layout-caption" for the caption,
   not for the page. A class draw-* is looked up in the drawing system's stylesheets (a mark the page borrows). */
const rulesOf = (file: string): Rule[] =>
  [
    ...fs
      .readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map((m) => ({
    subjects: m[1]!.split(',').map(
      (x) =>
        x
          .trim()
          .split(/\s+|>|~|\+/)
          .filter(Boolean)
          .reverse()
          .find((c) => /\.(layout|draw)-/.test(c)) || '',
    ),
    body: m[2]!,
  }));
/* ui.css holds the pieces every topic shares (.ui-mono, .ui-layer, .ui-float ...); like any other component's, their
   roles are theirs, not those of an item that uses them. Only an item styled there itself (.ui-icon, the icon) takes
   the roles of the rules that name only its own class and pieces (not `.ui-opt > .ui-icon`, which is the row's). */
const uiCss = [
  ...fs
    .readFileSync(path.join(root, 'ui.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .matchAll(/([^{}]+)\{([^{}]*)\}/g),
].map((m) => [m[1]!, m[2]!] as const);
/* a class named inside :not() is one the rule leaves out (ui.css's touch block), not one it styles; the :not() may
   hold brackets of its own, as in :not(:has(...)) */
const withoutNot = (sel: string): string => {
  let out = '';
  for (let i = 0; i < sel.length;) {
    if (!sel.startsWith(':not(', i)) {
      out += sel[i++];
      continue;
    }
    let depth = 0;
    for (i += 4; i < sel.length; i++) {
      if (sel[i] === '(') depth++;
      else if (sel[i] === ')' && --depth === 0) break;
    }
    i++;
  }
  return out;
};
const ownInUi = (id: string): string[] =>
  uiCss
    .filter(([sel]) =>
      withoutNot(sel)
        .split(',')
        .some((one) => {
          const classes = [...one.matchAll(/\.ui-[a-z0-9_-]+/g)].map((c) => c[0]);
          return (
            classes.length > 0 &&
            classes.every((c) => c === `.ui-${id}` || c.startsWith(`.ui-${id}__`))
          );
        }),
    )
    .flatMap(([, body]) => rolesUsed(body));
/** the rules of a block whose selector names the item's class or one of its pieces, as one text */
const rulesNaming = (block: string, id: string): string =>
  [...block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((r) => new RegExp(`\\.ui-${id}(?![a-z0-9-])`).test(r[1]!))
    .map((r) => r[0])
    .join('\n');
const layoutRules = [
  'layout.css',
  'parts.css',
  'parts.a3.css',
  'parts.deck.css',
  'schedule.css',
  'lane-graph.css',
]
  .flatMap((n) => rulesOf(path.join(layoutRoot, n)))
  .concat(
    [
      'draw.css',
      ...fs
        .readdirSync(path.join(drawRoot, 'topics'))
        .filter((n) => n.endsWith('.css'))
        .map((n) => 'topics/' + n),
    ].flatMap((n) => rulesOf(path.join(drawRoot, n))),
  );
function syncLayout(t: string): void {
  const jsFile = path.join(layoutTopicsDir, layoutFiles.get(t)!);
  let js = fs.readFileSync(jsFile, 'utf8'),
    changed = 0,
    n = 0;
  for (const m of [...js.matchAll(/\n(\s*)\{\s*\n\s*id:\s*'([a-z0-9-]+)'/g)].reverse()) {
    const at = m.index,
      rest = js.slice(at + 1),
      next = rest.search(/\n\s*\{\s*\n\s*id:\s*'/),
      scope = next < 0 ? rest : rest.slice(0, next);
    const tm = scope.match(/tokens:\s*\[[^\]]*\]/);
    if (!tm) continue;
    n++;
    const id = m[2]!,
      own = id.startsWith('layout-') ? id : 'layout-' + id;
    const extra =
      ((scope.match(/classes:\s*\[([^\]]*)\]/) || [])[1] || '').match(/[a-z0-9_-]+/g) || [];
    const hit = (c: string): RegExp => new RegExp(`\\.${c}(?![a-z0-9-])`);
    const mine = (r: Rule): boolean =>
      r.subjects.some((sub) =>
        [own, ...extra].some((c) => hit(c).test(sub) || new RegExp(`\\.${c}__`).test(sub)),
      );
    const used = [...new Set(layoutRules.filter(mine).flatMap((r) => rolesUsed(r.body)))];
    used.sort((a, b) => roles.indexOf(a) - roles.indexOf(b));
    const line = `tokens: [${used.map((r) => `'${r}'`).join(', ')}]`;
    if (!sameList(tm[0], line)) {
      js = js.slice(0, at + 1 + tm.index!) + line + js.slice(at + 1 + tm.index! + tm[0].length);
      changed++;
    }
  }
  pending.push([jsFile, js]);
  say(`${t} (layout): ${n} items, ${changed} lists rewritten`);
}

for (const t of topics) {
  if (layoutTopics.includes(t)) {
    syncLayout(t);
    continue;
  }
  const tdir = fs.existsSync(path.join(dir, t + '.ts')) ? dir : path.join(drawRoot, 'topics'); // a drawing topic
  const cssFile = path.join(tdir, t + '.css'),
    jsFile = path.join(tdir, t + '.ts');
  if (!fs.existsSync(cssFile) || !fs.existsSync(jsFile)) {
    say(`${t}: skipped (needs both files)`);
    continue;
  }
  const css = fs.readFileSync(cssFile, 'utf8');
  let js = fs.readFileSync(jsFile, 'utf8');
  const marks = [...css.matchAll(/\/\* =====\s*([a-z0-9-]+)\s*·/g)];
  let changed = 0;
  const missing: string[] = [];
  const shared = new Map<
    string,
    Set<string>
  >(); /* class of a shared piece -> the roles its rules use */
  for (const r of css
    .slice(0, marks.length ? marks[0]!.index : 0)
    .matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const rs = rolesUsed(r[2]!);
    for (const c of r[1]!.matchAll(/\.(ui-[a-z0-9-]+)/g))
      shared.set(c[1]!, new Set([...(shared.get(c[1]!) || []), ...rs]));
  }
  marks.forEach((m, i) => {
    const whole = css.slice(m.index, marks[i + 1]?.index);
    /* a mark may name several items ("chip · 칩, status-count · 상태별 개수"): each then takes the rules of the block
       whose selector names its class or one of its pieces */
    const ids = [...whole.slice(0, whole.indexOf('\n')).matchAll(/([a-z0-9-]+)\s*·/g)].map(
      (x) => x[1]!,
    );
    for (const id of ids) syncItem(id, ids.length === 1 ? whole : rulesNaming(whole, id));
  });
  function syncItem(id: string, block: string): void {
    if (kinds.get(id) === 'term') return;
    const at = js.search(new RegExp(`\\bid:\\s*'${id}'`));
    if (at < 0) {
      missing.push(id);
      return;
    }
    const rest = js.slice(at + 1),
      next = rest.search(/\n\s*\{\s*\n?\s*id:\s*'/);
    const scope = next < 0 ? rest : rest.slice(0, next);
    const fromShared = [...shared.keys()]
      .filter(
        (c) =>
          new RegExp(`\\b${c}\\b(?!_)`).test(scope) ||
          new RegExp(`\\.${c}\\b(?!_)`).test(block.replace(/\/\*[\s\S]*?\*\//g, '')),
      )
      .flatMap((c) => [...shared.get(c)!]);
    const used = [...new Set([...rolesUsed(block), ...fromShared, ...ownInUi(id)])];
    used.sort((a, b) => roles.indexOf(a) - roles.indexOf(b));
    const tm = scope.match(/tokens:\s*\[[^\]]*\]/);
    if (!tm) return;
    const line = `tokens: [${used.map((r) => `'${r}'`).join(', ')}]`;
    if (!sameList(tm[0], line)) {
      js = js.slice(0, at + 1 + tm.index!) + line + js.slice(at + 1 + tm.index! + tm[0].length);
      changed++;
    }
  }
  pending.push([jsFile, js]);
  say(
    `${t}: ${marks.length} blocks, ${changed} lists rewritten${missing.length ? ', no item for: ' + missing.join(', ') : ''}`,
  );
}

/* parts.css: ui.css for a page that keeps its own look around our parts (issue #428). What names a class of ours stays as
   it is; every other rule is limited to our parts, at the same weight (:where); body becomes the class .ui-page; the
   frames of the samples are left out. */
const IN_OURS = `:where([class^='ui-'], [class*=' ui-'], [class^='ui-'] *, [class*=' ui-'] *)`;
const PARTS_HEAD = `/* parts.css: what every component shares, for a page that keeps its own look around them. Written from ui.css by
   scripts/sync-tokens.ts: change ui.css and run it. Needs tokens.raw.css and tokens.semantic.css. Load it instead of
   ui.css, before the topics' stylesheets.
   It changes no element outside our parts. A box with the class ui-page takes the ground, the ink and the type that
   ui.css gives a whole page: put a finished screen in one, or a single part of ours on a page of another look. */`;
/** the selectors of a list, parted at the commas outside every bracket */
function selectors(list: string): string[] {
  let depth = 0;
  const at = [...list].flatMap((c, i) => {
    if (c === '(') depth++;
    if (c === ')') depth--;
    return c === ',' && !depth ? [i] : [];
  });
  return [...at, list.length].map((end, i) => list.slice(i && at[i - 1]! + 1, end));
}
function partsOf(css: string): string {
  const notes: string[] = [];
  return css
    .replace(/\/\*[\s\S]*?\*\//g, (note) => `\0${notes.push(note) - 1}\0`)
    .replace(
      /((?:\s|\0\d+\0)*)([^{}]*)\{([^{}]*)\}/g,
      (_, before: string, list: string, body: string) => {
        if (list.includes('.demo-')) return '';
        const limited = selectors(list).map((one) => {
          if (/\.ui-|&|^\s*(from|to)\s*$/.test(one)) return one; // `&`: the rule around it says what it holds for
          if (/^\s*(html|body)\s*$/.test(one)) return '.ui-page';
          return one.trim().replace(/(?=::)|$/, IN_OURS);
        });
        return `${before}${limited.join(',')}{${body}}`;
      },
    )
    .replace(/@media[^{}]*\{\s*\}/g, '') // it held nothing but frames of the samples
    .replace(/\0(\d+)\0/g, (_, n: string) => (n === '0' ? PARTS_HEAD : notes[Number(n)]!));
}
pending.push([
  path.join(root, 'parts.css'),
  partsOf(fs.readFileSync(path.join(root, 'ui.css'), 'utf8')),
]);

/* Some looks draw the window as panels where the page says nothing of it (issue #750): the rules of
   ground="panels" and look="framed" once more, for a frame, split view or side menu without the property. They are in the
   look's own file, so they come into a project with it and no other look has them. A frame in which the property is set
   on any of the three is the product's own: nothing of it follows.
   :root alone counts (the look's name stands in a :where), so each rule is one step stronger than the one it is
   written from: the look's file comes before those of the parts. What stands in such a frame is named by its class, not
   by *: after :has() that one has the browser style everything anew at each change of a page, in every look. */
const PANEL_LOOKS = ['neobrutalism', 'bento'];
const PANELS_MARK = '/* ===== the window as panels';
const PANELS_HEAD = `${PANELS_MARK}, where the page sets neither \`ground\` nor \`look\` =====
   Written by scripts/sync-tokens.ts from this file, layout.css and navigation.css: change the rules there and run it. */`;
const SET = `.ui-app-frame:is([data-ground], :has(.ui-split-view[data-ground], .ui-side-nav[data-look]))`;
const panelSheets = ['layout.css', 'navigation.css'].map((f) =>
  fs.readFileSync(path.join(dir, f), 'utf8'),
);
for (const look of PANEL_LOOKS) {
  const file = path.join(repo, 'src', 'tokens', 'ui', 'themes', `${look}.css`);
  const own = fs.readFileSync(file, 'utf8').split(PANELS_MARK)[0]!.trimEnd();
  const root = `:root:where([data-theme='${look}'], [data-mode='${look}'])`;
  const asked = /\.ui-(app-frame|split-view|side-nav)(:is\([^()]*\)|(?:\[[^\]]*\])+)/g;
  const follows = (selector: string): string | null => {
    let found = false;
    const said = selector.trim().replace(asked, (whole, part: string, rest: string) => {
      const property = part === 'side-nav' ? "[data-look='framed']" : "[data-ground='panels']";
      if (!rest.includes(property)) return whole;
      found = true;
      const unset = part === 'side-nav' ? ':not([data-look])' : ':not([data-ground])';
      const free =
        part === 'app-frame' ? `:not(:where(${SET}))` : `:not(:where(${SET} .ui-${part}))`;
      const left = rest.startsWith(':is')
        ? ''
        : rest.replace(property, '').replace('[data-ground]', unset);
      return `.ui-${part}${unset}${left}${free}`;
    });
    if (!found) return null;
    return said.startsWith(':root') ? said : `${root} ${said}`;
  };
  const rules = [own, ...panelSheets].flatMap((css) => {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n');
    let media = '';
    return [...plain.matchAll(/(@(?:media|container)[^{}]*)\{|([^{}]+)\{([^{}]*)\}|\}/g)].flatMap(
      (m) => {
        if (m[1]) media = m[1];
        else if (!m[2]) media = '';
        else {
          const list = selectors(m[2]).flatMap((one) => follows(one) ?? []);
          const rule = `${list.join(',\n')} {${m[3]}}`;
          if (list.length) return [media ? `${media}{${rule}}` : rule];
        }
        return [];
      },
    );
  });
  pending.push([file, `${own}\n\n${PANELS_HEAD}\n${rules.join('\n')}\n`]);
}

const stale: string[] = [];
for (const [file, text] of pending) {
  const out = await prettier.format(text, {
    ...(await prettier.resolveConfig(file)),
    filepath: file,
  });
  if (out === fs.readFileSync(file, 'utf8')) continue;
  stale.push(path.relative(repo, file).split(path.sep).join('/'));
  if (!check) fs.writeFileSync(file, out);
}
if (check && stale.length) {
  console.log(
    `tokens lists, parts.css or the panels of a look out of step with the stylesheets (or not in Prettier's form): ${stale.join(', ')}`,
  );
  console.log('run `node scripts/sync-tokens.ts` and commit what it writes');
  process.exit(1);
}
