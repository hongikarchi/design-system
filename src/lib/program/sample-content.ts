/* sample-content.ts: what the sample holds when the page opens: the values, parts, projects, activity and code findings
   that sample.ts answers from, and the made-up lines its previews show. What may be done with them is sample.ts's.
   The open project, 사무실 웹사이트, took this repository's office preset, so its values are read from this repository's
   own value files (their text, through Vite's ?raw) and its parts' values from the catalogue: nothing shown as a value
   is made up. Projects, paths, branches, times and the code findings are made-up examples of an office web project. */
import semantic from '../../tokens/ui/tokens.semantic.css?raw';
import dark from '../../tokens/ui/themes/dark.css?raw';
import rawValues from '../../tokens/ui/tokens.raw.css?raw';
import map from '../../../design-system.map.json';
import catalog from '../catalog/catalog.json';
import type {
  ActivityEntry,
  CodeValue,
  DiffFile,
  DiffLine,
  Group,
  MapEntries,
  Part,
  Project,
} from '../../../contracts/operations';

/* ---------- the values ---------- */

interface Decl {
  name: string;
  value: string;
  line: number;
}
const declsOf = (css: string): Decl[] =>
  css.split('\n').flatMap((text, i) => {
    const m = /^\s*(--[\w-]+)\s*:\s*([^;]+);/.exec(text);
    return m ? [{ name: m[1]!, value: m[2]!.trim(), line: i + 1 }] : [];
  });
export const VALUES = 'src/tokens/ui/tokens.semantic.css';
export const DARK = 'src/tokens/ui/themes/dark.css';
export const MAP = 'design-system.map.json';
const darkDecls = new Map(declsOf(dark).map((d) => [d.name, d]));
export const rawDecls = new Map(declsOf(rawValues).map((d) => [d.name, d.value]));

/** The group of a value: the first word of its name that names one, else the form of what it comes to. */
const groupOf = (name: string, value: string): Group => {
  const word = name.slice(2).split('-')[0]!;
  if (word === 'font') return 'type';
  if (['color', 'type', 'space', 'radius', 'line'].includes(word)) return word as Group;
  return /^#|^rgb|^hsl|^color/.test(value) ? 'color' : 'other';
};
/** A value as it is held: its texts, from which what it comes to is worked out when it is read. */
export interface Text {
  name: string;
  group: Group;
  value: string;
  dark?: string;
  line: number;
}
export const officeValues = (): Text[] =>
  declsOf(semantic).map((d) => ({
    ...d,
    group: groupOf(d.name, d.value),
    dark: darkDecls.get(d.name)?.value,
  }));
/** The values as the preset has them: no write of the sample reaches these. */
export const first = officeValues();
export const darkLine = (name: string) => darkDecls.get(name)?.line ?? 1;

/* ---------- the parts ---------- */

interface Item {
  id: string;
  template?: string;
  tokens?: string[];
  system?: string;
}
const items = (catalog as { topics: { system?: string; items: Item[] }[] }).topics.flatMap((t) =>
  t.items.map((i) => ({ ...i, system: i.system ?? t.system ?? 'ui' })),
);
const tokensOf = (id: string) =>
  (items.find((i) => i.id === id)?.tokens ?? []).map((t) => '--' + t.replaceAll('/', '-'));
export const folders = new Map(Object.entries(map.components).map(([path, id]) => [id, path]));
export const offers = [
  ...[...folders].map(([id, path]) => ({ id, path, whole: false })),
  ...['ui', 'drawing', 'layout', 'templates'].map((s) => ({
    id: `lib/${s}`,
    path: `src/lib/${s}`,
    whole: true,
  })),
];
export const broughtBy = Object.fromEntries(
  items.map((i) => [
    i.id,
    folders.has(i.id) ? i.id : i.template ? 'lib/templates' : `lib/${i.system}`,
  ]),
);
const fileOf = (path: string, id: string) =>
  `${path}/${id.replace(/(^|-)(\w)/g, (_, _d: string, c: string) => c.toUpperCase())}.tsx`;
export const presetPart = (id: string, used: string[] = []): Part => {
  const { path, whole } = offers.find((o) => o.id === id)!;
  return {
    id,
    path,
    files: whole ? [`${path}/index.ts`] : [fileOf(path, id)],
    values: tokensOf(id),
    used_by: used,
  };
};
export const preset = {
  id: 'office',
  name: '사무실 기본',
  version: '3bdc078',
  values: first.length,
  parts: offers.length,
};

/* ---------- the projects ---------- */

export interface Held {
  values: Text[];
  parts: Part[];
  map: MapEntries | null;
  fromPreset: boolean;
}
/* made anew at each call, since the sample writes into what it holds */
export const office = (): Held => ({
  values: officeValues(),
  parts: [
    presetPart('button', [
      'src/pages/Home.tsx',
      'src/pages/Projects.tsx',
      'src/components/modal/Modal.tsx',
    ]),
    presetPart('text-field', ['src/pages/Contact.tsx']),
    presetPart('select', ['src/pages/Contact.tsx']),
    presetPart('modal'),
    presetPart('table', ['src/pages/Projects.tsx']),
    presetPart('tag', ['src/pages/Projects.tsx', 'src/components/card/Card.tsx']),
    presetPart('card', ['src/pages/Home.tsx', 'src/pages/Projects.tsx']),
    presetPart('banner'),
    presetPart('toast'),
    presetPart('list', ['src/pages/News.tsx']),
  ],
  map: null,
  fromPreset: true,
});
export const competition = (): Held => ({
  values: officeValues(),
  parts: [
    presetPart('button', ['src/pages/Entry.tsx']),
    presetPart('modal', ['src/pages/Entry.tsx']),
    /* a part of the project's own, which no preset has */
    {
      id: 'entry-panel',
      path: 'src/components/EntryPanel',
      files: ['src/components/EntryPanel/EntryPanel.tsx'],
      values: ['--color-accent', '--space-4'],
      used_by: ['src/pages/Entry.tsx'],
    },
  ],
  map: {
    tokens: { 'src/styles/tokens.css': 'tokens.css' },
    components: {
      'src/components/Button': 'button',
      'src/components/Modal': 'modal',
      'src/components/EntryPanel': 'entry-panel',
    },
    lib: {},
    fonts: { 'public/fonts': '.' },
    images: { 'public/images/brand': 'brand' },
    public: {},
  },
  fromPreset: false,
});
export const linked = (p: Pick<Project, 'id' | 'name' | 'root'> & Partial<Project>): Project => ({
  layout: 'none',
  branch: 'main',
  missing: false,
  design_system: false,
  ...p,
});
export const linkedProjects: Project[] = [
  linked({
    id: 'office-site',
    name: '사무실 웹사이트',
    root: '/work/office-site/web',
    layout: 'web',
    design_system: true,
  }),
  linked({
    id: 'competition',
    name: '공모전 제출 페이지',
    root: '/work/competition-entry',
    layout: 'mapped',
    branch: 'design-system_cta-colour',
    design_system: true,
  }),
  linked({ id: 'archive', name: '자료실', root: '/work/archive-site', missing: true }),
  linked({ id: 'exhibition', name: '전시 안내 사이트', root: '/work/exhibition/web' }),
];

/* ---------- the diffs ---------- */

export const at = (line: number): DiffLine => ({ kind: 'gap', text: `${line}번째 줄` });
export const valueDiff = (v: Text, to: string, theme?: string): DiffLine[] => {
  const line = theme ? darkLine(v.name) : v.line;
  return [
    at(line),
    { kind: 'del', old: line, text: `  ${v.name}: ${theme ? v.dark : v.value};` },
    { kind: 'add', new: line, text: `  ${v.name}: ${to};` },
  ];
};
export const partFiles = (id: string, kind: 'add' | 'del' = 'add'): DiffFile[] => {
  const offer = offers.find((o) => o.id === id);
  const line = (n: number, text: string): DiffLine => ({
    kind,
    ...(kind === 'add' ? { new: n } : { old: n }),
    text,
  });
  const path = offer?.path ?? `src/components/${id}`;
  const change = kind === 'add' ? 'added' : 'deleted';
  if (offer?.whole) return [{ path: `${path}/`, change, lines: [line(1, '폴더 전체')] }];
  const Name = id.replace(/(^|-)(\w)/g, (_, _d: string, c: string) => c.toUpperCase());
  return [
    {
      path: `${path}/${Name}.tsx`,
      change,
      lines: [
        line(1, "import '../../lib/ui/ui.css';"),
        line(2, `export function ${Name}(props: ${Name}Props) {`),
        { kind: 'gap', text: '이어지는 줄' },
      ],
    },
    {
      path: 'design-system.json',
      change: 'changed',
      lines: [at(4), line(4, `    "${path}": "${id}",`)],
    },
  ];
};

/* ---------- the activity ---------- */

/** An entry of the activity as it is written down here: a time of today, and no id yet. */
export type Entry = Omit<ActivityEntry, 'id' | 'time'> & { time?: string };
const value = (name: string) => first.find((v) => v.name === name)!;
const valueFile = (name: string, to: string, uncommitted?: boolean): DiffFile => ({
  path: VALUES,
  change: 'changed',
  ...(uncommitted ? { uncommitted } : {}),
  lines: valueDiff(value(name), to),
});
export const pastActivity: Entry[] = [
  {
    time: '03:12',
    project: 'office-site',
    operation: 'update_value',
    subject: '--color-cta',
    source: 'agent',
    state: 'previewed',
    files: [valueFile('--color-cta', 'var(--color-accent)', true)],
  },
  {
    time: '03:05',
    project: 'office-site',
    operation: 'create_part',
    subject: 'select',
    source: 'screen',
    state: 'written',
    files: partFiles('select'),
  },
  {
    time: '02:58',
    project: 'competition',
    operation: 'update_project_map',
    subject: MAP,
    source: 'screen',
    state: 'written',
    files: [
      {
        path: MAP,
        change: 'changed',
        lines: [
          { kind: 'same', old: 4, new: 4, text: '    "src/components/Button": "button",' },
          { kind: 'add', new: 5, text: '    "src/components/Modal": "modal"' },
        ],
      },
    ],
  },
  {
    time: '02:40',
    project: 'competition',
    operation: 'delete_value',
    subject: '--color-accent',
    source: 'screen',
    state: 'refused',
    files: [],
  },
  {
    time: '02:31',
    project: 'office-site',
    operation: 'update_value',
    subject: '--space-4',
    source: 'agent',
    state: 'expired',
    files: [valueFile('--space-4', '20px')],
  },
  {
    time: '02:20',
    project: 'office-site',
    operation: 'update_value',
    subject: '--radius-s',
    source: 'agent',
    state: 'stale',
    files: [valueFile('--radius-s', '4px')],
  },
];

/* ---------- what the code holds ---------- */

/* a hand-made site's values: the same colours and sizes written page by page, some a shade off */
const pages = ['index', 'exhibitions', 'light', 'paper', 'program', 'visit', 'ticket', 'archive'];
const placed = (n: number, from = 0): string[] =>
  Array.from(
    { length: n },
    (_, i) => `${pages[(from + i) % pages.length]}.html:${12 + ((i * 7) % 40)}`,
  );
const found = (
  kind: CodeValue['kind'],
  value: string,
  name: string,
  n: number,
  use: CodeValue['use'],
  near?: CodeValue[],
  from = 0,
): CodeValue => ({ kind, value, where: placed(n, from), use, name, ...(near && { near }) });
export const startValues = (): CodeValue[] => [
  found('color', '#666666', '--color-ink-3', 55, { text: 55 }, [
    found('color', '#676767', '--color-ink-5', 6, { text: 6 }, undefined, 3),
    found('color', '#6b6b6b', '--color-ink-6', 3, { text: 3 }, undefined, 5),
  ]),
  found('color', '#d9481c', '--color-accent', 54, { text: 52, ground: 2 }, [
    found('color', '#d94a1e', '--color-accent-2', 5, { text: 5 }, undefined, 2),
  ]),
  found('color', '#1a1a1a', '--color-ink', 47, { text: 46, ground: 1 }, [
    found('color', '#1b1b1b', '--color-ink-7', 5, { text: 5 }, undefined, 4),
  ]),
  found('color', '#ffffff', '--color-ground', 23, { ground: 22, text: 1 }),
  found('color', '#e2e2de', '--color-line', 21, { line: 21 }),
  found('color', '#f5f5f3', '--color-ground-2', 12, { ground: 10, text: 2 }),
  found('color', '#777777', '--color-ink-4', 6, { text: 6 }),
  found('color', '#222222', '--color-ink-2', 6, { text: 6 }),
  found('type', '13px', '--type-13', 13, { type: 13 }),
  found('type', '14px', '--type-14', 16, { type: 16 }),
  found('type', '15px', '--type-15', 15, { type: 15 }),
  found('type', '16px', '--type-16', 16, { type: 16 }),
  found('type', '18px', '--type-18', 30, { type: 30 }, [
    found('type', '17px', '--type-17', 8, { type: 8 }),
  ]),
  found('type', '28px', '--type-28', 6, { type: 6 }),
  found('type', '44px', '--type-44', 10, { type: 10 }, [
    found('type', '43px', '--type-43', 1, { type: 1 }),
  ]),
  found('space', '8px', '--space-8', 17, { outer: 10, inner: 7 }),
  found('space', '16px', '--space-16', 25, { inner: 16, outer: 9 }),
  found('space', '24px', '--space-24', 35, { outer: 16, gap: 10, inner: 9 }, [
    found('space', '25px', '--space-25', 11, { outer: 11 }),
  ]),
  found('space', '48px', '--space-48', 40, { inner: 28, gap: 10, outer: 2 }),
  found('space', '64px', '--space-64', 19, { inner: 19 }),
  found('color', '#9db8c4', '--color-accent-3', 1, { text: 1 }),
  found('space', '19px', '--space-19', 3, { inner: 3 }),
  found('space', '37px', '--space-37', 1, { outer: 1 }),
  {
    ...found('color', '#2e7d32', '--color-accent-4', 2, {}),
    where: ['js/map.js:4', 'js/map.js:5'],
    in_script: true,
  },
];
export const codeParts = [
  { name: 'Hero', file: 'src/components/Hero.tsx', used_by: ['src/pages/Home.tsx'] },
  {
    name: 'NewsCard',
    file: 'src/components/NewsCard.tsx',
    used_by: ['src/pages/News.tsx', 'src/pages/Home.tsx'],
  },
  { name: 'Footer', file: 'src/components/Footer.tsx', used_by: ['src/App.tsx'] },
];
/** What a search of the code did not read. */
export const skipped = ['public/data/news.json'];
