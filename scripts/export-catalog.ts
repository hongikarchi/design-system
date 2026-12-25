/* Writes catalog.json: the registry as plain data (topics, items, names, variants, tokens),
   and figma/components.json: for every component, the HTML of its default and of each
   single-property variant, plus the CSS files it needs. Together with figma/variables*.json
   this is enough to build the Figma component set without opening the page.
   It also writes src/lib/catalog/markup.json: the same variants (props and HTML only) of the items that have a React
   component (a folder under src/components/), and the shared line icons by name (the body of each), which their tests
   compare against (src/lib/catalog/markup.ts). It lies under src/, not public/, so a project that brings the
   components and their tests does not ship it; the tests read nothing else of the catalogue.
   The registry is what the catalogue page registers (src/lib/catalog/registry.ts: the UI and drawing systems, the
   layout runtime and the templates, the layout catalogue topics, the role registries of src/tokens/tokens.ts). This
   bundles that module with Vite into one script in memory, runs it without a browser and saves what UI.catalog()
   returns.

     node scripts/export-catalog.ts */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { build } from 'vite';
import { iconDefs } from '../src/lib/ui/icons.ts';
import { cadRecords, cadStandard } from '../src/lib/drawing/cad-records.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // the repository
const pageDir = path.join(root, 'src', 'pages'); // the catalogue page; its stylesheet list is relative to it
const rel = (src: string) => path.relative(root, path.join(pageDir, src)).split(path.sep).join('/'); // a page reference as a path from the repository
const css = fs.readFileSync(path.join(pageDir, 'catalog.css'), 'utf8');

const bundled = await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  root,
  build: {
    write: false,
    minify: false,
    lib: {
      entry: path.join(root, 'src', 'lib', 'catalog', 'registry.ts'),
      formats: ['iife'],
      name: 'Registry',
      fileName: () => 'registry.js',
    },
  },
});
const outputs = (Array.isArray(bundled) ? bundled : [bundled]) as {
  output: { type: string; code?: string }[];
}[];
const code = outputs.flatMap((o) => o.output).find((c) => c.type === 'chunk')?.code;
if (!code) throw new Error('the registry bundle is empty');

/* just enough of a page for the files to register themselves; nothing is drawn */
const nothing: any = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : nothing),
  apply: () => nothing,
  construct: () => nothing,
});
const document = {
  addEventListener() {},
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => nothing,
  body: nothing,
  documentElement: nothing,
};
/* the page's global object is its window, so code that finds UI as a global does so once the bundle sets window.UI */
const sandbox: Record<string, any> = {
  document,
  addEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  console,
  setTimeout,
  clearTimeout,
  navigator: {},
  location: { search: '', hash: '' },
  CustomEvent: class {},
  requestAnimationFrame: () => 0,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'registry.js' });

/* each component's markup: the default, then one property changed at a time (as the page's
   "all variants" panel shows). Items drawn only in a browser are listed as such. */
const UI = sandbox.UI;
/* a drawing topic needs the drawing values and the shared sheet instead of the UI parts; a layout topic needs the
   page medium, the layout sheet and its parts, and a template its own sheet (the files the catalogue page loads from the
   layout values, the layout system and the templates). Paths are from the repository's root. */
const layoutCss = [...css.matchAll(/@import ['"]([^'"]+)['"];/g)]
  .map((m) => rel(m[1]!))
  .filter((c) => /^src\/(tokens\/layout|lib\/layout|lib\/templates)\//.test(c));
const have = (list: string[]) => list.filter((c) => fs.existsSync(path.join(root, c)));
const T = 'src/tokens/',
  L = 'src/lib/';
/* the topics whose marks a drawing topic also draws: a whole drawing, the revision table in the title strip */
const DRAWN_WITH: Record<string, string[]> = {
  building: ['marks', 'labels', 'cad'],
  frames: ['orient', 'building'],
};
const cssFor = (t: string, it: any) => {
  const sys = (UI.topics.find((x: any) => x.id === t) || {}).system;
  if (sys === 'drawing')
    return have([
      T + 'ui/tokens.raw.css',
      T + 'drawing/tokens.draw.css',
      L + 'drawing/draw.css',
      ...(DRAWN_WITH[t] ?? []).map((n) => `${L}drawing/topics/${n}.css`),
      `${L}drawing/topics/${t}.css`,
    ]);
  if (sys === 'layout') {
    const own =
      it && it.template ? layoutCss.filter((c) => c === `${L}templates/${it.template}.css`) : [];
    return have([
      T + 'ui/tokens.raw.css',
      T + 'ui/tokens.semantic.css',
      ...layoutCss.filter((c) => !c.startsWith(L + 'templates/')),
      ...own,
      T + 'drawing/tokens.draw.css',
      L + 'drawing/draw.css',
    ]);
  }
  return have([
    T + 'ui/tokens.raw.css',
    T + 'ui/tokens.semantic.css',
    L + 'ui/ui.css',
    ...[...((it && it.needs) || []), t].flatMap((n: string) => [
      `${L}ui/topics/${n}.css`,
      `${L}ui/topics/${n}.samples.css`,
    ]),
  ]);
};
const comps: any[] = [];
const browserOnly: string[] = [];
for (const it of UI.items.values()) {
  if (
    !it.render ||
    !(it.kind === 'component' || (it.kind === 'template' && it.system === 'layout'))
  )
    continue;
  const d = UI.defaults(it);
  const list: Record<string, string>[] = [{}];
  for (const [k, vals] of Object.entries(it.props as Record<string, string[]>))
    for (const v of vals.slice(1)) list.push({ [k]: v });
  try {
    comps.push({
      id: it.id,
      component: it.figma,
      css: cssFor(it.topic, it),
      variants: list.map((ch) => ({
        figma: Object.entries({ ...d, ...ch })
          .map(([k, v]) => UI.figmaProp(k, v))
          .join(', '),
        changed: ch,
        html: it.render({ ...d, ...ch }),
      })),
    });
  } catch {
    browserOnly.push(it.id);
  }
}
fs.mkdirSync(path.join(root, 'public', 'figma'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'public', 'figma', 'components.json'),
  JSON.stringify(
    {
      note: 'Generated by scripts/export-catalog.ts. Do not edit. Variables are in public/figma/variables*.json; names follow src/lib/catalog/catalog.json "rule". CSS paths are from the repository root.',
      browserOnly,
      components: comps,
    },
    null,
    1,
  ) + '\n',
);
// The registry's markup of each React component and the shared icons, for their tests: kept small and out of public/
// (see the header). A component's folder is its item's class without the UI prefix (ADR-005): `button`, and
// `layout-grid` for the layout system's `grid`.
const reactFolders = new Set(fs.readdirSync(path.join(root, 'src', 'components')));
const folderOf = (id: string) => {
  const it = UI.items.get(id);
  return (it.prefix + it.id).replace(/^ui-/, '');
};
const markup = comps
  .filter((c) => reactFolders.has(folderOf(c.id)))
  .map((c) => ({
    id: c.id,
    variants: c.variants.map((v: any) => ({ changed: v.changed, html: v.html })),
  }));
const markupFile = path.join(root, 'src', 'lib', 'catalog', 'markup.json');
// written in Prettier's form: a project that takes the components checks the form of this file with its own code
fs.writeFileSync(
  markupFile,
  await prettier.format(
    JSON.stringify(
      {
        note: 'Generated by scripts/export-catalog.ts. Do not edit. The registry markup of each item with a React component, and the shared line icons by name, for src/lib/catalog/markup.ts.',
        components: markup,
        icons: iconDefs,
      },
      null,
      1,
    ),
    { ...(await prettier.resolveConfig(markupFile)), filepath: markupFile },
  ),
);
/* the line icons, by name: the shared table of icons.ts (lucide), the one UI.icon and the React Icon draw from.
   Icons a topic adds for itself with UI.icons are its own and stay out. Added after the other sections, so they
   stay as they were. */
const figmaWord = vm.runInContext('window.UI.figmaWord', sandbox) as (s: string) => string;
const icons = {
  note: 'The shared line icons by name: lucide icons on a 24 unit grid, stroke 2 in currentColor, under the licence below. HTML: UI.icon(name, size) writes "svg" with the body; React: <Icon name size> (src/components/icon). Sizes m (size/icon), s, l (src/lib/ui/ui.css). In Figma each is a component named by "figma" (Icons / <Name>); Basics / Icon is the frame of its sizes.',
  svg: '<svg class="ui-icon" data-size="<size>" viewBox="0 0 24 24" aria-hidden="true"><body></svg>',
  licence: fs.readFileSync(path.join(root, 'src', 'lib', 'ui', 'LICENSES', 'lucide.txt'), 'utf8'),
  items: Object.fromEntries(
    Object.entries(iconDefs).map(([name, body]) => [
      name,
      { figma: `Icons / ${figmaWord(name)}`, body },
    ]),
  ),
};
const catalog = vm.runInContext(
  `JSON.stringify({ ...window.UI.catalog(), icons: ${JSON.stringify(icons)} }, null, 2)`,
  sandbox,
);
fs.writeFileSync(path.join(root, 'src', 'lib', 'catalog', 'catalog.json'), catalog + '\n');
/* cad.json: the drawing parts' CAD records, the one file the converter to the office's DWG reads (issue #320) */
const cadFile = path.join(root, 'src', 'lib', 'catalog', 'cad.json');
fs.writeFileSync(
  cadFile,
  await prettier.format(
    JSON.stringify({
      version: 1,
      note: 'Generated by scripts/export-catalog.ts from src/lib/drawing/cad-records.ts. Do not edit. Text heights and sizes outside a block are model mm at 1/100 (x n/100 at 1/n). `definition`, and `at` and `height` of an attribute, are block units: x insert.scale, then x n/100; `words` are block units of the frame. A part is the catalogue item of that id (catalog.json); `from` is one of its parts, or `value:<what>`, a word the caller supplies: stop if it is not given. `format` is the written form, {value} what fills it. `sameAs`: the object of that part, inserted once for both. What a record names in `missing` is not known: stop there, never guess. What it names in `none` the file of the office does not have: nothing is wanted. The attributes of an office block are filled by their order, since two may share a tag. docs/drawing.md, "CAD records".',
      standard: cadStandard,
      parts: cadRecords,
    }),
    { ...(await prettier.resolveConfig(cadFile)), filepath: cadFile },
  ),
);
const data = JSON.parse(catalog) as {
  topics: { id: string; ko: string; items: unknown[] }[];
  tokens: unknown[];
};
console.log(
  `catalog.json: ${data.topics.length} topics, ${data.topics.reduce((n, t) => n + t.items.length, 0)} items, ${data.tokens.length} tokens, ${Object.keys(icons.items).length} icons`,
);
data.topics.forEach((t) =>
  console.log(`  ${t.id.padEnd(16)} ${String(t.items.length).padStart(3)}  ${t.ko}`),
);
console.log(`cad.json: ${Object.keys(cadRecords).length} parts`);
console.log(`markup.json: ${markup.length} components with a React component`);
console.log(
  `figma/components.json: ${comps.length} components, ${comps.reduce((n, c) => n + c.variants.length, 0)} variants${browserOnly.length ? ', drawn only in a browser: ' + browserOnly.join(', ') : ''}`,
);
