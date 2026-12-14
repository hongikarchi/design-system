/* sample.ts: the sample data the program's screens show until the API exists (issue #60; docs/SPEC.md, "Screens").
   The open sample project, 사무실 웹사이트, took this repository's office preset, so its values are read from this
   repository's own value files (their text, through Vite's ?raw) and its parts' values from the catalogue: nothing
   shown as a value is made up. Projects, paths, branches, times and the code findings are made-up examples of an
   office web project. */
import raw from '../../tokens/ui/tokens.raw.css?raw';
import { projectIdOf, type Place } from './nav';
import semantic from '../../tokens/ui/tokens.semantic.css?raw';
import dark from '../../tokens/ui/themes/dark.css?raw';
import catalog from '../catalog/catalog.json';

export type Group = 'color' | 'type' | 'space' | 'radius' | 'line' | 'other';
export const groups: { id: Group; ko: string }[] = [
  { id: 'color', ko: '색' },
  { id: 'type', ko: '글자' },
  { id: 'space', ko: '간격' },
  { id: 'radius', ko: '모서리' },
  { id: 'line', ko: '선' },
  { id: 'other', ko: '기타' },
];

export interface SampleValue {
  name: string;
  group: Group;
  /** As written in the file: a literal or var(--other). */
  value: string;
  /** The name it refers to, when it is a reference. */
  ref?: string;
  /** What it comes to, following references. */
  resolved: string;
  /** The value under the theme `dark`, when the theme declares it. */
  dark?: string;
  file: string;
  line: number;
}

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

const rawDecls = declsOf(raw);
/** The sample project's value file, and every value it declares. */
export const valueFile = 'src/tokens/ui/tokens.semantic.css';
export const semanticDecls = declsOf(semantic);
const darkDecls = new Map(declsOf(dark).map((d) => [d.name, d.value]));
const all = new Map([...rawDecls, ...semanticDecls].map((d) => [d.name, d.value]));

/** A value with every var(--x) replaced by what x comes to. */
export function resolve(value: string, depth = 0): string {
  if (depth > 8) return value;
  return value.replace(/var\((--[\w-]+)\)/g, (m, n: string) =>
    all.has(n) ? resolve(all.get(n)!, depth + 1) : m,
  );
}

/** The group of a value, from the first word of its name, else from the form of what it resolves to. */
export const groupNameOf = (name: string, value: string): Group => {
  const first = name.slice(2).split('-')[0];
  if (first === 'color') return 'color';
  if (first === 'type' || first === 'font') return 'type';
  if (first === 'space') return 'space';
  if (first === 'radius') return 'radius';
  if (first === 'line') return 'line';
  return /^#|rgb|hsl|color-mix/.test(value) ? 'color' : 'other';
};

/** The project's values: the roles of tokens.semantic.css (the raw values they point at are the file's own). */
export const values: SampleValue[] = semanticDecls
  .filter((d) => !/category/.test(d.name))
  .map((d) => {
    const ref = /^var\((--[\w-]+)\)$/.exec(d.value)?.[1];
    return {
      name: d.name,
      group: groupNameOf(d.name, resolve(d.value)),
      value: d.value,
      ref,
      resolved: resolve(d.value),
      dark: darkDecls.get(d.name),
      file: 'src/tokens/ui/tokens.semantic.css',
      line: d.line,
    };
  });

export const valuesOf = (g: Group) => values.filter((v) => v.group === g);

export interface SampleProject {
  id: string;
  name: string;
  root: string;
  layout: string;
  branch: string;
  missing?: boolean;
  /** No values yet: the web template's placeholders, or no layout. */
  noDesignSystem?: boolean;
}

export const projects: SampleProject[] = [
  {
    id: 'office-site',
    name: '사무실 웹사이트',
    root: '/work/office-site/web',
    layout: 'web 틀',
    branch: 'main',
  },
  {
    id: 'competition',
    name: '공모전 제출 페이지',
    root: '/work/competition-entry',
    layout: '대응 파일',
    branch: 'design-system_cta-colour',
  },
  {
    id: 'archive',
    name: '자료실',
    root: '/work/archive-site',
    layout: '없음',
    branch: 'main',
    missing: true,
  },
  {
    id: 'exhibition',
    name: '전시 안내 사이트',
    root: '/work/exhibition/web',
    layout: '없음',
    branch: 'main',
    noDesignSystem: true,
  },
];
/** The project the program opens on: the office website, with the office preset's whole design system. */
export const openProject = projects[0]!;
/* the projects given a design system on the screen (빈 디자인 시스템 만들기, 전체 적용), until the page is reloaded:
   there is no back end, so this is all the write does */
const systemMade = new Set<string>();
/** Marks a project as having a design system now: the office preset's, as the sample shows it. */
export function makeSystem(id: string) {
  systemMade.add(id);
}

/** The project a place shows (nav.ts, projectIdOf). */
export function projectOf(p: Place): SampleProject {
  const project = projects.find((x) => x.id === projectIdOf(p)) ?? openProject;
  return systemMade.has(project.id)
    ? { ...project, noDesignSystem: false, layout: 'web 틀' }
    : project;
}
/** The project whose folder is gone. */
export const missingProject = projects.find((p) => p.missing)!;

interface CatalogItem {
  id: string;
  ko: string;
  kind?: string;
  tokens?: string[];
}
const items = (catalog as { topics: { id: string; items: CatalogItem[] }[] }).topics.flatMap((t) =>
  t.items.map((i) => ({ ...i, topic: t.id })),
);

export interface SamplePart {
  name: string;
  ko: string;
  path: string;
  used: boolean;
  /** The values it uses, as CSS names. */
  values: string[];
  /** The files of the project that import it. */
  usedBy: string[];
}

const partNames = [
  'button',
  'text-field',
  'select',
  'modal',
  'table',
  'tag',
  'card',
  'banner',
  'toast',
  'list',
];
const usedBy: Record<string, string[]> = {
  button: ['src/pages/Home.tsx', 'src/pages/Projects.tsx', 'src/components/modal/Modal.tsx'],
  'text-field': ['src/pages/Contact.tsx'],
  select: ['src/pages/Contact.tsx'],
  table: ['src/pages/Projects.tsx'],
  tag: ['src/pages/Projects.tsx', 'src/components/card/Card.tsx'],
  card: ['src/pages/Home.tsx', 'src/pages/Projects.tsx'],
  list: ['src/pages/News.tsx'],
};
export const parts: SamplePart[] = partNames.map((id) => {
  const it = items.find((i) => i.id === id);
  return {
    name: id,
    ko: it?.ko || id,
    path: `src/components/${id}`,
    used: !!usedBy[id],
    values: (it?.tokens || []).map((t) => '--' + t.replace('/', '-')),
    usedBy: usedBy[id] || [],
  };
});

export const fonts = [
  { name: 'Inter', path: 'public/fonts/inter', use: '로마자, 숫자' },
  { name: 'Noto Sans KR', path: 'public/fonts/noto-sans-kr', use: '한글' },
  { name: 'JetBrains Mono', path: 'public/fonts/jetbrains-mono', use: '이름, 경로, 코드' },
];

export const preset = {
  id: 'office',
  name: '사무실 기본',
  version: '3bdc078',
  values: values.length,
  parts: items.filter((i) => i.kind === 'component').length,
};

/** What 코드에서 찾기 found in the office website's code (its pages and styles, as 부품 names them): literals outside
    its value files. */
export const codeValues = [
  {
    kind: 'color',
    value: '#1a1a1a',
    count: 23,
    where: ['src/styles/home.css:12', 'src/styles/news.css:4', 'src/pages/Contact.tsx:88'],
  },
  {
    kind: 'color',
    value: '#ff4d1a',
    count: 9,
    where: ['src/styles/home.css:40', 'src/components/Hero.tsx:17'],
  },
  { kind: 'color', value: '#f5f5f3', count: 7, where: ['src/styles/layout.css:3'] },
  {
    kind: 'type',
    value: '15px',
    count: 31,
    where: ['src/styles/home.css:20', 'src/styles/news.css:9'],
  },
  { kind: 'type', value: '28px', count: 4, where: ['src/pages/Contact.tsx:41'] },
  {
    kind: 'space',
    value: '24px',
    count: 18,
    where: ['src/styles/layout.css:14', 'src/styles/home.css:51'],
  },
  { kind: 'space', value: '13px', count: 2, where: ['src/styles/news.css:30'] },
] as const;
export const codeKinds: Record<string, string> = { color: '색', type: '글자 크기', space: '간격' };

export const codeParts = [
  { name: 'Hero', file: 'src/components/Hero.tsx', usedBy: ['src/pages/Home.tsx'] },
  {
    name: 'NewsCard',
    file: 'src/components/NewsCard.tsx',
    usedBy: ['src/pages/News.tsx', 'src/pages/Home.tsx'],
  },
  { name: 'Footer', file: 'src/components/Footer.tsx', usedBy: ['src/App.tsx'] },
];
export const skippedFiles = ['public/data/news.json (2.4 MB)'];

/** The map of the competition page, which keeps its values in its own files. */
export const mapRows: Record<string, [string, string][]> = {
  tokens: [['src/styles/tokens.css', 'tokens.css']],
  components: [
    ['src/components/Button', 'button'],
    ['src/components/Modal', 'modal'],
  ],
  lib: [],
  fonts: [['public/fonts', '.']],
  images: [['public/images/brand', 'brand']],
  public: [],
};
export const mapKinds: { id: string; ko: string; note: string }[] = [
  { id: 'tokens', ko: '값', note: '값이 선언된 CSS 파일' },
  { id: 'components', ko: '부품', note: '부품 하나가 폴더 하나' },
  { id: 'lib', ko: '시스템', note: '통째로 가져온 시스템 폴더' },
  { id: 'fonts', ko: '글꼴', note: '글꼴 파일이 있는 폴더' },
  { id: 'images', ko: '그림', note: '페이지가 그대로 불러오는 그림' },
  { id: 'public', ko: '공개 파일', note: '그 밖에 그대로 내보내는 파일' },
];

export interface ActivityEntry {
  time: string;
  project: string;
  operation: string;
  what: string;
  source: '화면' | '에이전트';
  state: '미리봄' | '씀' | '지남' | '낡음' | '거절됨';
}
export const activity: ActivityEntry[] = [
  {
    time: '03:12',
    project: '사무실 웹사이트',
    operation: 'update_value',
    what: '--color-cta',
    source: '에이전트',
    state: '미리봄',
  },
  {
    time: '03:05',
    project: '사무실 웹사이트',
    operation: 'create_part',
    what: 'select',
    source: '화면',
    state: '씀',
  },
  {
    time: '02:58',
    project: '공모전 제출 페이지',
    operation: 'update_project_map',
    what: 'design-system.map.json',
    source: '화면',
    state: '씀',
  },
  {
    time: '02:40',
    project: '공모전 제출 페이지',
    operation: 'delete_value',
    what: '--color-brand',
    source: '화면',
    state: '거절됨',
  },
  {
    time: '02:31',
    project: '사무실 웹사이트',
    operation: 'update_value',
    what: '--space-4',
    source: '에이전트',
    state: '지남',
  },
];

export type DiffLine = {
  kind: 'add' | 'del' | 'same' | 'gap';
  old?: number;
  new?: number;
  text: string;
};
export interface DiffFile {
  path: string;
  uncommitted?: boolean;
  lines: DiffLine[];
}

const cta = semanticDecls.find((d) => d.name === '--color-cta')!;
/** The change the change dialog previews: --color-cta pointed at the accent instead of its own raw value. */
export const sampleDiff: DiffFile[] = [
  {
    path: 'src/tokens/ui/tokens.semantic.css',
    uncommitted: true,
    lines: [
      { kind: 'gap', text: `@@ ${cta.line - 1} @@` },
      {
        kind: 'same',
        old: cta.line - 1,
        new: cta.line - 1,
        text: semantic.split('\n')[cta.line - 2]!,
      },
      { kind: 'del', old: cta.line, text: semantic.split('\n')[cta.line - 1]! },
      { kind: 'add', new: cta.line, text: '  --color-cta: var(--color-accent);' },
      { kind: 'same', old: cta.line + 1, new: cta.line + 1, text: semantic.split('\n')[cta.line]! },
    ],
  },
  {
    path: 'src/tokens/tokens.ts',
    lines: [
      { kind: 'gap', text: '@@ 41 @@' },
      { kind: 'del', old: 42, text: `      cta: '${resolve(cta.value)}',` },
      { kind: 'add', new: 42, text: `      cta: '${resolve('var(--color-accent)')}',` },
    ],
  },
];
/** What else changes with --color-cta: the values that refer to it, and the project's parts that use it. */
export const alsoChanges = usersOf('--color-cta');

/** What uses a value: the values that refer to it, and the project's parts that use it. */
export function usersOf(name: string): string[] {
  return [
    ...semanticDecls.filter((d) => d.value.includes(`var(${name})`)).map((d) => d.name),
    ...parts.filter((p) => p.values.includes(name)).map((p) => p.name),
  ];
}

const lastColor = semanticDecls.filter((d) => d.name.startsWith('--color-')).at(-1)!;
/** The value the delete preview removes: the last colour, which nothing uses. */
export const deletedValue = lastColor.name;
/** The previews of the other writes the change dialog shows: a value added, a part added, the map saved. */
export type OtherWrite = 'create' | 'part' | 'map' | 'create-system' | 'apply' | 'keep' | 'delete';
export const otherDiffs: Record<OtherWrite, DiffFile[]> = {
  create: [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'gap', text: `@@ ${lastColor.line} @@` },
        {
          kind: 'same',
          old: lastColor.line,
          new: lastColor.line,
          text: semantic.split('\n')[lastColor.line - 1]!,
        },
        { kind: 'add', new: lastColor.line + 1, text: '  --color-highlight: #ffd84a;' },
      ],
    },
  ],
  part: [
    {
      path: 'src/components/select/Select.tsx',
      lines: [
        { kind: 'add', new: 1, text: "import '../../lib/ui/topics/form.css';" },
        {
          kind: 'add',
          new: 2,
          text: 'export function Select({ label, options, ...rest }: SelectProps) {',
        },
        { kind: 'gap', text: '…' },
      ],
    },
    {
      path: 'design-system.map.json',
      lines: [
        { kind: 'gap', text: '@@ 4 @@' },
        { kind: 'same', old: 4, new: 4, text: '    "src/components/button": "button",' },
        { kind: 'add', new: 5, text: '    "src/components/select": "select",' },
      ],
    },
  ],
  map: [
    {
      path: 'design-system.map.json',
      lines: [
        { kind: 'gap', text: '@@ 3 @@' },
        { kind: 'same', old: 3, new: 3, text: '  "components": {' },
        { kind: 'same', old: 4, new: 4, text: '    "src/components/Button": "button",' },
        { kind: 'add', new: 5, text: '    "src/components/Modal": "modal"' },
        { kind: 'same', old: 5, new: 6, text: '  },' },
      ],
    },
  ],
  'create-system': [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'add', new: 1, text: ':root {' },
        { kind: 'add', new: 2, text: '  /* colour: the values of the project are added here */' },
        { kind: 'add', new: 3, text: '}' },
      ],
    },
    {
      path: 'design-system.map.json',
      lines: [
        { kind: 'add', new: 1, text: '{' },
        {
          kind: 'add',
          new: 2,
          text: '  "tokens": { "src/tokens/ui/tokens.semantic.css": "tokens.css" }',
        },
        { kind: 'add', new: 3, text: '}' },
      ],
    },
  ],
  apply: [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'add', new: 1, text: ':root {' },
        ...semanticDecls.slice(0, 3).map((d, i) => ({
          kind: 'add' as const,
          new: i + 2,
          text: `  ${d.name}: ${d.value};`,
        })),
        { kind: 'gap', text: `… ${preset.values - 3}` },
      ],
    },
    {
      path: 'src/components/',
      lines: [{ kind: 'add', new: 1, text: `button/ tag/ text-field/ … (${preset.parts})` }],
    },
  ],
  keep: [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'gap', text: `@@ ${lastColor.line} @@` },
        {
          kind: 'same',
          old: lastColor.line,
          new: lastColor.line,
          text: semantic.split('\n')[lastColor.line - 1]!,
        },
        { kind: 'add', new: lastColor.line + 1, text: '  --color-point: #ff4d1a;' },
      ],
    },
    {
      path: 'src/styles/home.css',
      lines: [
        { kind: 'gap', text: '@@ 40 @@' },
        { kind: 'del', old: 40, text: '  color: #ff4d1a;' },
        { kind: 'add', new: 40, text: '  color: var(--color-point);' },
      ],
    },
  ],
  delete: [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'gap', text: `@@ ${lastColor.line} @@` },
        { kind: 'del', old: lastColor.line, text: semantic.split('\n')[lastColor.line - 1]! },
      ],
    },
  ],
};

/** Where a value opens: 값 at its group, its row marked. */
export function valuePlace(name: string): Place {
  const group = values.find((v) => v.name === name)?.group;
  return { screen: 'values', item: name, ...(group && group !== 'color' ? { state: group } : {}) };
}

const declOf = (name: string) => semanticDecls.find((d) => d.name === name);
/** Where the value file declares a value, with what the theme `dark` gives it; undefined when it does not. */
export const declarationOf = (name: string): (Decl & { dark?: string }) | undefined => {
  const d = declOf(name);
  return d && { ...d, dark: darkDecls.get(name) };
};
/** What 바꾸기 sets a value to in the sample: a colour points at the accent, any other value at its group's next
    value (or the one before, for the last). */
export function newValueOf(name: string): string {
  const v = values.find((x) => x.name === name);
  if (!v || v.group === 'color') return 'var(--color-accent)';
  const list = valuesOf(v.group);
  const i = list.indexOf(v);
  const other = list[i + 1] ?? list[i - 1];
  return other ? `var(${other.name})` : v.value;
}
/** The preview of 바꾸기 on a value: its line in the value file. --color-cta's is sampleDiff, with the mirror. */
export function changeDiff(name: string): DiffFile[] {
  const d = declOf(name);
  if (!d || name === '--color-cta') return sampleDiff;
  const line = semantic.split('\n')[d.line - 1]!;
  return [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'gap', text: `@@ ${d.line} @@` },
        { kind: 'del', old: d.line, text: line },
        { kind: 'add', new: d.line, text: `  ${name}: ${newValueOf(name)};` },
      ],
    },
  ];
}
/** The preview of 지우기 on a value nothing uses: its line removed. */
export function deleteDiff(name: string): DiffFile[] {
  const d = declOf(name);
  if (!d) return otherDiffs.delete;
  return [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'gap', text: `@@ ${d.line} @@` },
        { kind: 'del', old: d.line, text: semantic.split('\n')[d.line - 1]! },
      ],
    },
  ];
}

/** The preview of adding a part from the preset: its folder, or the whole layout system. select's is the pictures'. */
export function partDiff(name: string): DiffFile[] {
  if (name === '레이아웃 시스템')
    return [
      {
        path: 'src/lib/layout/',
        lines: [
          {
            kind: 'add',
            new: 1,
            text: 'layout.css frames.ts grid.ts parts/ … (레이아웃 시스템 전체)',
          },
        ],
      },
    ];
  const Name = name.replace(/(^|-)(\w)/g, (_, _d: string, c: string) => c.toUpperCase());
  return [
    {
      path: `src/components/${name}/${Name}.tsx`,
      lines: [
        { kind: 'add', new: 1, text: "import '../../lib/ui/ui.css';" },
        { kind: 'add', new: 2, text: `export function ${Name}(props: ${Name}Props) {` },
        { kind: 'gap', text: '…' },
      ],
    },
  ];
}

/** The name 디자인 시스템에 넣기 suggests for a found value: its kind's group and a word for it. */
export const suggestedName: Record<string, string> = {
  '#1a1a1a': '--color-heading',
  '#ff4d1a': '--color-point',
  '#f5f5f3': '--color-paper',
  '15px': '--type-body-web',
  '28px': '--type-title-web',
  '24px': '--space-section',
  '13px': '--space-tight',
};
const cssProperty: Record<string, string> = { color: 'color', type: 'font-size', space: 'padding' };
/** The preview of keeping one found value: the value added after its group's last, and its first use pointed at it.
    #ff4d1a's is the pictures'. */
export function keepDiff(value: string): DiffFile[] {
  const found = codeValues.find((v) => v.value === value);
  if (!found) return otherDiffs.keep;
  const name = suggestedName[value] ?? `--${found.kind}-new`;
  const last =
    semanticDecls.filter((d) => groupNameOf(d.name, d.value) === found.kind).at(-1) ?? lastColor;
  const [file, at] = found.where[0]!.split(':');
  const line = Number(at);
  return [
    {
      path: 'src/tokens/ui/tokens.semantic.css',
      lines: [
        { kind: 'gap', text: `@@ ${last.line} @@` },
        {
          kind: 'same',
          old: last.line,
          new: last.line,
          text: semantic.split('\n')[last.line - 1]!,
        },
        { kind: 'add', new: last.line + 1, text: `  ${name}: ${value};` },
      ],
    },
    {
      path: file!,
      lines: [
        { kind: 'gap', text: `@@ ${line} @@` },
        { kind: 'del', old: line, text: `  ${cssProperty[found.kind]}: ${value};` },
        { kind: 'add', new: line, text: `  ${cssProperty[found.kind]}: var(${name});` },
      ],
    },
  ];
}
