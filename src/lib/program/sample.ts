/* sample.ts: the sample content behind api.ts for looking at the screens and checking them without a server: every operation answered from memory, and
   every write kept until the page is reloaded. No file is read or written.
   The open project, 사무실 웹사이트, took this repository's office preset, so its values are read from this repository's
   own value files (their text, through Vite's ?raw) and its parts' values from the catalogue: nothing shown as a value
   is made up. Projects, paths, branches, times and the code findings are made-up examples of an office web project.

   `?sample=<situation>` in the address makes the operations behave as they do when something is wrong or missing, so
   that each state of docs/SPEC.md, "Screens", can be opened, looked at and checked; `situations` lists them. */
import semantic from '../../tokens/ui/tokens.semantic.css?raw';
import dark from '../../tokens/ui/themes/dark.css?raw';
import rawValues from '../../tokens/ui/tokens.raw.css?raw';
import map from '../../../design-system.map.json';
import catalog from '../catalog/catalog.json';
import {
  ApiError,
  groups,
  mapKinds,
  type ActivityEntry,
  type Api,
  type CodeValue,
  type ValueFromCode,
  type Declared,
  type DiffFile,
  type DiffLine,
  type Group,
  type MapEntries,
  type Note,
  type OperationName,
  type Part,
  type Preview,
  type ProgramEvent,
  type Project,
  type Value,
  type ValueChange,
  type Write,
  type Written,
} from '../../../contracts/operations';
import { wordsOf } from './words';

export const situations = {
  loading: 'a project is read for ever',
  'reading-parts': 'the values are there, the parts are read for ever',
  error: 'a project cannot be read, for a reason no code names',
  unreadable: 'a value file has a mistake in it',
  'no-projects': 'nothing is linked yet',
  bare: 'the project has no values and no parts',
  nothing: 'no literal and no component is found, and nothing was previewed or written',
  reading: 'the code is read for ever',
  making: 'a preview is made for ever',
  writing: 'a write waits for another for ever',
  newer: 'the preset has a newer version than the project took',
  'preset-unreadable': "the program cannot read its presets' earlier versions",
  stale: 'a file changed after the preview',
  expired: 'the preview is no longer held',
  failed: 'a write fails',
  agent: 'an agent previews a change a moment after the page opens',
  outside: 'a value changes outside the program a moment after the page opens',
  'ai-off': 'another program has taken the port',
} as const;
export type Situation = keyof typeof situations;

const asked =
  typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('sample');
const is = (s: Situation) => asked === s;
const never = () => new Promise<never>(() => {});
const pause = () => new Promise((done) => setTimeout(done, 120));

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
const VALUES = 'src/tokens/ui/tokens.semantic.css';
const DARK = 'src/tokens/ui/themes/dark.css';
const MAP = 'design-system.map.json';
const darkDecls = new Map(declsOf(dark).map((d) => [d.name, d]));
const rawDecls = new Map(declsOf(rawValues).map((d) => [d.name, d.value]));

/** The group of a value: the first word of its name that names one, else the form of what it comes to. */
export const groupOf = (name: string, value: string): Group => {
  const word = name.slice(2).split('-')[0]!;
  if (word === 'font') return 'type';
  if (['color', 'type', 'space', 'radius', 'line'].includes(word)) return word as Group;
  return /^#|^rgb|^hsl|^color/.test(value) ? 'color' : 'other';
};
/** A value as it is held: its texts, from which what it comes to is worked out when it is read. */
interface Text {
  name: string;
  group: Group;
  value: string;
  dark?: string;
  line: number;
}
const officeValues = (): Text[] =>
  declsOf(semantic).map((d) => ({
    ...d,
    group: groupOf(d.name, d.value),
    dark: darkDecls.get(d.name)?.value,
  }));
const first = officeValues();
/** A value's text with every reference followed to a literal. */
const resolve = (values: Text[], text: string, depth = 0): string =>
  depth > 8
    ? text
    : text.replace(/var\((--[\w-]+)\)/g, (whole, n: string) => {
        const to = values.find((v) => v.name === n)?.value ?? rawDecls.get(n);
        return to === undefined ? whole : resolve(values, to, depth + 1);
      });
const refsOf = (text = '') => [...text.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]!);
const refers = (v: Text, name: string) => [...refsOf(v.value), ...refsOf(v.dark)].includes(name);
const darkLine = (name: string) => darkDecls.get(name)?.line ?? 1;
const said = (values: Text[], v: Text): Value => {
  const dark: Declared | undefined =
    v.dark === undefined
      ? undefined
      : { value: v.dark, resolved: resolve(values, v.dark), file: DARK, line: darkLine(v.name) };
  return {
    name: v.name,
    group: v.group,
    value: v.value,
    resolved: resolve(values, v.value),
    refs: refsOf(v.value),
    themes: dark ? { dark } : {},
    file: VALUES,
    line: v.line,
  };
};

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
const folders = new Map(Object.entries(map.components).map(([path, id]) => [id, path]));
const offers = [
  ...[...folders].map(([id, path]) => ({ id, path, whole: false })),
  ...['ui', 'drawing', 'layout', 'templates'].map((s) => ({
    id: `lib/${s}`,
    path: `src/lib/${s}`,
    whole: true,
  })),
];
const broughtBy = Object.fromEntries(
  items.map((i) => [
    i.id,
    folders.has(i.id) ? i.id : i.template ? 'lib/templates' : `lib/${i.system}`,
  ]),
);
const fileOf = (path: string, id: string) =>
  `${path}/${id.replace(/(^|-)(\w)/g, (_, _d: string, c: string) => c.toUpperCase())}.tsx`;
const presetPart = (id: string, used: string[] = []): Part => {
  const { path, whole } = offers.find((o) => o.id === id)!;
  return {
    id,
    path,
    files: whole ? [`${path}/index.ts`] : [fileOf(path, id)],
    values: tokensOf(id),
    used_by: used,
  };
};
const preset = {
  id: 'office',
  name: '사무실 기본',
  version: '3bdc078',
  values: first.length,
  parts: offers.length,
};

/* ---------- the projects ---------- */

interface Held {
  values: Text[];
  parts: Part[];
  map: MapEntries | null;
  fromPreset: boolean;
}
const nothing = (fromPreset = false): Held => ({ values: [], parts: [], map: null, fromPreset });
const office: Held = {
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
};
const competition: Held = {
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
};
const held: Record<string, Held> = {
  'office-site': is('bare') ? nothing(true) : office,
  competition,
};
const linked = (p: Pick<Project, 'id' | 'name' | 'root'> & Partial<Project>): Project => ({
  layout: 'none',
  branch: 'main',
  missing: false,
  design_system: false,
  ...p,
});
let projects: Project[] = is('no-projects')
  ? []
  : [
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
const projectOf = (id: string): Project => {
  const p = projects.find((x) => x.id === id);
  if (!p) throw new ApiError('project_not_found', '이 프로젝트를 찾을 수 없습니다.');
  if (p.missing) throw new ApiError('root_missing', '프로젝트 폴더가 없습니다.', [p.root]);
  return p;
};
const heldOf = (id: string) => (held[id] ??= nothing());
const systemOf = (id: string): Held => {
  if (!projectOf(id).design_system)
    throw new ApiError('no_layout', '이 프로젝트에는 아직 디자인 시스템이 없습니다.');
  return heldOf(id);
};
const nowHas = (p: Project, layout: Project['layout']) => {
  projects = projects.map((x) => (x.id === p.id ? { ...x, layout, design_system: true } : x));
};

/* ---------- the diffs ---------- */

const at = (line: number): DiffLine => ({ kind: 'gap', text: `${line}번째 줄` });
const valueDiff = (v: Text, to: string, theme?: string): DiffLine[] => {
  const line = theme ? darkLine(v.name) : v.line;
  return [
    at(line),
    { kind: 'del', old: line, text: `  ${v.name}: ${theme ? v.dark : v.value};` },
    { kind: 'add', new: line, text: `  ${v.name}: ${to};` },
  ];
};
const partFiles = (id: string, kind: 'add' | 'del' = 'add'): DiffFile[] => {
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

/* ---------- the activity and the events ---------- */

const listeners = new Set<(e: ProgramEvent) => void>();
const tell = (e: ProgramEvent) => listeners.forEach((fn) => fn(e));
let count = 0;
const entry = (e: Omit<ActivityEntry, 'id' | 'time'> & { time?: string }): ActivityEntry => ({
  ...e,
  id: `p${(count += 1)}`,
  time: (e.time ? new Date(`${new Date().toDateString()} ${e.time}`) : new Date()).toISOString(),
});
const value = (name: string) => first.find((v) => v.name === name)!;
const valueFile = (name: string, to: string, uncommitted?: boolean): DiffFile => ({
  path: VALUES,
  change: 'changed',
  ...(uncommitted ? { uncommitted } : {}),
  lines: valueDiff(value(name), to),
});
let activity: ActivityEntry[] = is('nothing')
  ? []
  : [
      entry({
        time: '03:12',
        project: 'office-site',
        operation: 'update_value',
        subject: '--color-cta',
        source: 'agent',
        state: 'previewed',
        files: [valueFile('--color-cta', 'var(--color-accent)', true)],
      }),
      entry({
        time: '03:05',
        project: 'office-site',
        operation: 'create_part',
        subject: 'select',
        source: 'screen',
        state: 'written',
        files: partFiles('select'),
      }),
      entry({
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
      }),
      entry({
        time: '02:40',
        project: 'competition',
        operation: 'delete_value',
        subject: '--color-accent',
        source: 'screen',
        state: 'refused',
        files: [],
      }),
      entry({
        time: '02:31',
        project: 'office-site',
        operation: 'update_value',
        subject: '--space-4',
        source: 'agent',
        state: 'expired',
        files: [valueFile('--space-4', '20px')],
      }),
      entry({
        time: '02:20',
        project: 'office-site',
        operation: 'update_value',
        subject: '--radius-s',
        source: 'agent',
        state: 'stale',
        files: [valueFile('--radius-s', '4px')],
      }),
    ];

/* ---------- the two steps of a write ---------- */

interface Plan {
  /** What it changes, in the activity's words. */
  subject: string;
  /** The values and parts it touches, for the event stream. */
  names: string[];
  files: DiffFile[];
  also?: Preview['also'];
  kept?: DiffFile[];
  notes?: Note[];
  fromCode?: Preview['from_code'];
  apply(): void;
}
/** An operation that writes: `plan` refuses or says what would change; the first step shows it, the second does it. */
function write<Input extends { project: string }>(
  operation: OperationName,
  plan: (input: Input) => Plan,
): Write<Input> {
  const waiting = new Map<string, { plan: Plan; entry: ActivityEntry }>();
  const log = (project: string, more: Pick<ActivityEntry, 'subject' | 'state' | 'files'>) => {
    const e = entry({ project, operation, source: 'screen', ...more });
    activity = [e, ...activity];
    return e;
  };
  const show = (input: Input): Promise<Preview> | Preview => {
    const project = projectOf(input.project);
    let p: Plan;
    try {
      p = plan(input);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'in_use') {
        const { name, part } = input as { name?: string; part?: string };
        log(project.id, { subject: name ?? part ?? '', state: 'refused', files: [] });
      }
      throw e;
    }
    if (is('making')) return never();
    const e = log(project.id, { subject: p.subject, state: 'previewed', files: p.files });
    waiting.set(e.id, { plan: p, entry: e });
    tell({ kind: 'previewed', project: project.id, source: 'screen', entry: e });
    return {
      preview: e.id,
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      branch: project.branch,
      files: p.files,
      also: p.also ?? { values: [], parts: [] },
      notes: p.notes ?? [],
      ...(p.kept && { kept: p.kept }),
      ...(p.fromCode && { from_code: p.fromCode }),
    };
  };
  const keep = async (project: string, id: string): Promise<Written> => {
    const w = waiting.get(id);
    if (!w || is('expired')) {
      if (w) w.entry.state = 'expired';
      throw new ApiError('preview_unknown', '미리보기가 지났습니다.');
    }
    const paths = w.plan.files.map((f) => f.path);
    if (is('stale') || w.entry.state === 'stale') {
      w.entry.state = 'stale';
      throw new ApiError('preview_stale', '미리 본 뒤 파일이 바뀌었습니다.', paths.slice(0, 1));
    }
    if (is('writing')) return never();
    await pause();
    if (is('failed'))
      throw new ApiError('write_failed', '파일을 저장할 수 없습니다.', paths.slice(0, 1));
    waiting.delete(id);
    w.plan.apply();
    w.entry.state = 'written';
    /* the other previews of the same files can no longer be written */
    for (const e of activity)
      if (
        e.state === 'previewed' &&
        e.project === project &&
        e.files.some((f) => paths.includes(f.path))
      )
        e.state = 'stale';
    tell({ kind: 'written', project, source: 'screen', entry: w.entry });
    tell({ kind: 'changed', project, source: 'screen', names: w.plan.names });
    return { files: paths };
  };
  const run = async (input: Input & { dry_run?: true; preview?: string }) => {
    if (input.preview !== undefined) return keep(input.project, input.preview);
    if (!input.dry_run) throw new ApiError('preview_required', '먼저 미리보기를 만들어야 합니다.');
    return show(input);
  };
  return run as unknown as Write<Input>;
}

/** What changes with the named values, through references to the end. */
function changesWith(h: Held, names: string[]): Preview['also'] {
  const found = new Set(names);
  for (let grew = true; grew;) {
    grew = false;
    for (const v of h.values)
      if (!found.has(v.name) && [...found].some((n) => refers(v, n))) {
        found.add(v.name);
        grew = true;
      }
  }
  return {
    values: [...found].filter((n) => !names.includes(n)),
    parts: h.parts.filter((p) => p.values.some((v) => found.has(v))).map((p) => p.id),
  };
}

const COLOUR =
  /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|hsl)a?\(.+\)|(oklch|oklab|lab|lch|color|color-mix)\(.+\)|transparent|black|white)$/i;
const LENGTH = /^(0|-?[\d.]+(px|rem|em|%|vw|vh|ch|ms|s)|(calc|clamp|min|max)\(.+\))$/;
function checkValue(h: Held, name: string, group: Group, text: string) {
  if (!text) throw new ApiError('invalid_value', '값이 비어 있습니다.');
  const ref = /^var\((--[\w-]+)\)$/.exec(text)?.[1];
  if (ref) {
    if (ref === name || (!h.values.some((v) => v.name === ref) && !rawDecls.has(ref)))
      throw new ApiError('invalid_value', `${ref}라는 값이 이 프로젝트에 없습니다.`);
    return;
  }
  if (group === 'color' && !COLOUR.test(text))
    throw new ApiError('invalid_value', '색이 아닙니다. #1d1d1b나 다른 값의 이름을 쓰세요.');
  if (['space', 'radius', 'line'].includes(group) && !LENGTH.test(text))
    throw new ApiError('invalid_value', '길이에 단위가 없습니다. 16px처럼 쓰세요.');
}
const named = (h: Held, name: string): Text => {
  const v = h.values.find((x) => x.name === name);
  if (!v) throw new ApiError('value_not_found', `${name}라는 값이 없습니다.`);
  return v;
};

/* ---------- the operations that write ---------- */

const update_value = write<{ project: string; changes: ValueChange[] }>(
  'update_value',
  ({ project, changes }) => {
    const h = systemOf(project);
    const found = changes.map((c) => {
      const v = named(h, c.name);
      checkValue(h, v.name, v.group, c.value);
      return { ...c, v };
    });
    const file = (path: string, list: typeof found): DiffFile[] =>
      list.length
        ? [
            {
              path,
              change: 'changed',
              lines: list.flatMap((c) => valueDiff(c.v, c.value, c.theme)),
            },
          ]
        : [];
    found.sort((a, b) => a.v.line - b.v.line);
    const names = [...new Set(found.map((c) => c.name))];
    return {
      subject: names.length > 1 ? `${names[0]} 외 ${names.length - 1}개` : names[0]!,
      names,
      files: [
        ...file(
          VALUES,
          found.filter((c) => !c.theme),
        ),
        ...file(
          DARK,
          found.filter((c) => c.theme),
        ),
      ],
      also: changesWith(h, names),
      apply: () =>
        found.forEach(({ v, value: to, theme }) => {
          if (theme) v.dark = to;
          else v.value = to;
        }),
    };
  },
);

const create_value = write<{
  project: string;
  name: string;
  value: string;
  group: Group;
  file?: string;
}>('create_value', ({ project, name, value: text, group }) => {
  const h = systemOf(project);
  if (!/^--[a-z][\w-]*$/i.test(name))
    throw new ApiError('invalid_value', '이름은 --로 시작하고 글자, 숫자, -만 씁니다.', ['name']);
  if (h.values.some((v) => v.name === name))
    throw new ApiError('value_exists', '이미 있는 이름입니다.', [name]);
  checkValue(h, name, group, text);
  const last = h.values.filter((v) => v.group === group).at(-1) ?? h.values.at(-1);
  const line = (last?.line ?? 1) + 1;
  const before: DiffLine[] = last
    ? [
        at(last.line),
        { kind: 'same', old: last.line, new: last.line, text: `  ${last.name}: ${last.value};` },
      ]
    : [];
  return {
    subject: name,
    names: [name],
    files: [
      {
        path: VALUES,
        change: 'changed',
        lines: [...before, { kind: 'add', new: line, text: `  ${name}: ${text};` }],
      },
    ],
    apply: () => {
      const place = last ? h.values.indexOf(last) + 1 : 0;
      h.values.splice(place, 0, { name, group, value: text, line });
    },
  };
});

const delete_value = write<{ project: string; name: string }>('delete_value', (input) => {
  const h = systemOf(input.project);
  const v = named(h, input.name);
  const users = [
    ...h.values.filter((x) => refers(x, v.name)).map((x) => x.name),
    ...h.parts.filter((p) => p.values.includes(v.name)).map((p) => p.id),
  ];
  if (users.length)
    throw new ApiError('in_use', '이 값을 쓰는 곳이 있어 지우지 않았습니다.', users);
  const gone = (path: string, line: number, text: string): DiffFile => ({
    path,
    change: 'changed',
    lines: [at(line), { kind: 'del', old: line, text: `  ${v.name}: ${text};` }],
  });
  return {
    subject: v.name,
    names: [v.name],
    files: [
      gone(VALUES, v.line, v.value),
      ...(v.dark ? [gone(DARK, darkLine(v.name), v.dark)] : []),
    ],
    apply: () => {
      h.values = h.values.filter((x) => x !== v);
    },
  };
});

const create_part = write<{ project: string; preset: string; part: string }>(
  'create_part',
  ({ project, part }) => {
    const h = systemOf(project);
    if (!offers.some((o) => o.id === part))
      throw new ApiError('part_not_found', `${part}라는 부품이 프리셋에 없습니다.`);
    if (h.parts.some((p) => p.id === part))
      throw new ApiError('part_exists', '이 프로젝트에 이미 있는 부품입니다.', [part]);
    if (older())
      throw new ApiError('older_version', wordsOf({ code: 'older_version' }), [
        'src/lib/ui/topics/basics.css',
        'src/lib/ui/ui.css',
      ]);
    return {
      subject: part,
      names: [part],
      files: partFiles(part),
      notes: h.values.length ? [{ code: 'kept', message: '', list: ['--space-2'] }] : [],
      apply: () => {
        h.parts = [...h.parts, presetPart(part)];
      },
    };
  },
);

const delete_part = write<{ project: string; part: string }>('delete_part', (input) => {
  const h = systemOf(input.project);
  const p = h.parts.find((x) => x.id === input.part);
  if (!p) throw new ApiError('part_not_found', `${input.part}라는 부품이 없습니다.`);
  if (p.used_by.length)
    throw new ApiError('in_use', '이 부품을 쓰는 곳이 있어 지우지 않았습니다.', p.used_by);
  return {
    subject: p.id,
    names: [p.id],
    files: partFiles(p.id, 'del'),
    apply: () => {
      h.parts = h.parts.filter((x) => x !== p);
    },
  };
});

/* the sample's project has the preset's version of now, except in the situation `newer`, until it is brought */
let brought = false;
const older = () => is('newer') && !brought;
const newOnes = ['stat-row', 'person', 'side-nav', 'page-header', 'detail-panel'];
const update_design_system = write<{ project: string; preset: string; file?: string }>(
  'update_design_system',
  (input) => {
    projectOf(input.project);
    const line = (path: string, at: number, was: string, now: string): DiffFile => ({
      path,
      change: 'changed',
      lines: [
        { kind: 'gap', text: `@@ -${at},1 +${at},1 @@` },
        { kind: 'del', old: at, text: was },
        { kind: 'add', new: at, text: now },
      ],
    });
    return {
      subject: preset.name,
      names: [],
      files: older()
        ? [
            line(
              'src/lib/ui/ui.css',
              187,
              '  box-shadow: none;',
              '  box-shadow: var(--shadow-float);',
            ),
            line('src/components/button/Button.tsx', 12, "  size = 'm',", "  size = 's',"),
            line(
              'design-system.json',
              4,
              '    "commit": "9c1f2e0"',
              `    "commit": "${preset.version}"`,
            ),
          ]
        : [],
      kept: older()
        ? [line('src/components/card/Card.tsx', 21, '  padded = false,', '  padded = true,')]
        : undefined,
      notes: older()
        ? [
            { code: 'removed', message: '', list: ['src/components/toast'] },
            { code: 'new_parts', message: '', list: newOnes },
            {
              code: 'fonts_twice',
              message: '',
              list: ['index.html:8', 'src/tokens/tokens.css:6'],
            },
          ]
        : [],
      apply: () => {
        brought = true;
      },
    };
  },
);
const create_design_system = write<{ project: string; preset?: string }>(
  'create_design_system',
  (input) => {
    const p = projectOf(input.project);
    if (p.design_system)
      throw new ApiError('has_design_system', '이 프로젝트에는 이미 디자인 시스템이 있습니다.');
    const added = (texts: string[]): DiffLine[] =>
      texts.map((text, i) => ({ kind: 'add', new: i + 1, text }));
    const files: DiffFile[] = input.preset
      ? [
          {
            path: 'src/tokens/tokens.css',
            change: 'added',
            lines: [
              ...added([':root {', ...first.slice(0, 4).map((v) => `  ${v.name}: ${v.value};`)]),
              { kind: 'gap', text: `이어지는 값 ${first.length - 4}개` },
            ],
          },
          { path: 'src/components/', change: 'added', lines: added([`부품 ${folders.size}개`]) },
          {
            path: 'design-system.json',
            change: 'changed',
            lines: added([`{ "source": "${preset.id}" }`]),
          },
        ]
      : [{ path: 'src/tokens/tokens.css', change: 'added', lines: added([':root {', '}']) }];
    return {
      subject: input.preset ? preset.name : 'src/tokens/tokens.css',
      names: [],
      files,
      apply: () => {
        nowHas(p, 'web');
        held[p.id] = input.preset
          ? {
              values: officeValues(),
              parts: offers.map((o) => presetPart(o.id)),
              map: null,
              fromPreset: true,
            }
          : nothing();
      },
    };
  },
);

/* the projects whose own files name the program: the first one from the start */
const aiLinked = new Set(['office-site']);
const connect_ai = write<{ project: string }>('connect_ai', ({ project }) => {
  const p = projectOf(project);
  const added = (path: string, lines: string[]): DiffFile => ({
    path,
    change: 'added',
    lines: lines.map((text, i) => ({ kind: 'add', new: i + 1, text })),
  });
  return {
    subject: '.mcp.json',
    names: [],
    files: aiLinked.has(p.id)
      ? []
      : [
          added('.mcp.json', [
            '{',
            '  "mcpServers": {',
            '    "design-system": {',
            '      "type": "http",',
            '      "url": "http://127.0.0.1:47180/mcp"',
            '    }',
            '  }',
            '}',
          ]),
          added('.codex/config.toml', [
            '[mcp_servers.design-system]',
            'url = "http://127.0.0.1:47180/mcp"',
          ]),
        ],
    apply: () => void aiLinked.add(p.id),
  };
});

const noMap = () => Object.fromEntries(mapKinds.map((k) => [k, {}])) as MapEntries;
const update_project_map = write<{ project: string; map: Partial<MapEntries> }>(
  'update_project_map',
  (input) => {
    const p = projectOf(input.project);
    const h = heldOf(p.id);
    const next = { ...noMap(), ...input.map };
    const rows = (m: MapEntries | null) =>
      m
        ? mapKinds.flatMap((k) =>
            Object.entries(m[k]).map(([from, to]) => `    "${from}": "${to}"`),
          )
        : [];
    const was = rows(h.map);
    const now = rows(next);
    const lines: DiffLine[] = [
      ...was
        .filter((r) => !now.includes(r))
        .map((text, i) => ({ kind: 'del' as const, old: i + 3, text })),
      ...now
        .filter((r) => !was.includes(r))
        .map((text, i) => ({ kind: 'add' as const, new: i + 3, text })),
    ];
    if (!lines.length) throw new ApiError('invalid_value', '바뀐 줄이 없습니다.');
    return {
      subject: MAP,
      names: [],
      files: [{ path: MAP, change: h.map ? 'changed' : 'added', lines }],
      apply: () => {
        h.map = next;
        /* values that were found where the map says */
        if (!p.design_system && Object.keys(next.tokens).length) {
          nowHas(p, 'mapped');
          h.values = officeValues();
        }
      },
    };
  },
);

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
const startValues = (): CodeValue[] => [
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
let codeValues = startValues();
const codeParts = [
  { name: 'Hero', file: 'src/components/Hero.tsx', used_by: ['src/pages/Home.tsx'] },
  {
    name: 'NewsCard',
    file: 'src/components/NewsCard.tsx',
    used_by: ['src/pages/News.tsx', 'src/pages/Home.tsx'],
  },
  { name: 'Footer', file: 'src/components/Footer.tsx', used_by: ['src/App.tsx'] },
];
const skipped = ['public/data/news.json'];

/** The code files a change from code rewrites, with how many uses change in each. */
const create_values_from_code = write<{
  project: string;
  values: ValueFromCode[];
  leave_out?: string[];
  file?: string;
}>('create_values_from_code', ({ project, values, leave_out = [] }) => {
  const p = projectOf(project);
  const all = codeValues.flatMap((v) => [v, ...(v.near ?? [])]);
  const out = new Set(leave_out);
  const files = new Map<string, { uses: number; shifted: number }>();
  const shifts: NonNullable<Preview['from_code']>['shifts'] = [];
  const left: NonNullable<Preview['from_code']>['left'] = [];
  const taken: CodeValue[] = [];
  for (const one of values) {
    if (p.design_system && held[p.id]?.values.some((v) => v.name === one.name))
      throw new ApiError('value_exists', '이미 있는 이름입니다.', [one.name]);
    for (const value of [one.value, ...(one.merge ?? [])]) {
      const entry = all.find((v) => v.kind === one.kind && v.value === value);
      if (!entry) throw new ApiError('invalid_input', '코드에 없는 값입니다.', [value]);
      taken.push(entry);
      const shifted = value !== one.value;
      if (shifted)
        shifts.push({ from: value, to: one.value, name: one.name, uses: entry.where.length });
      for (const at of entry.where) {
        const file = at.split(':')[0]!;
        if (entry.in_script || out.has(file)) {
          left.push({ at, value, why: entry.in_script ? 'in_script' : 'left_out' });
          continue;
        }
        const f = files.get(file) ?? { uses: 0, shifted: 0 };
        files.set(file, { uses: f.uses + 1, shifted: f.shifted + Number(shifted) });
      }
    }
  }
  const list = [...files]
    .map(([path, n]) => ({ path, ...n }))
    .sort((a, b) => b.shifted - a.shifted || b.uses - a.uses);
  return {
    subject: values.map((v) => v.name).join(', '),
    names: values.map((v) => v.name),
    files: [
      {
        path: 'src/tokens/tokens.css',
        change: p.design_system ? 'changed' : 'added',
        lines: [':root {', ...values.map((v) => `  ${v.name}: ${v.value};`), '}'].map(
          (text, i) => ({ kind: 'add', new: i + 1, text }),
        ),
      },
      ...list.map(({ path }): DiffFile => ({
        path,
        change: 'changed',
        lines: [
          {
            kind: 'del',
            old: 9,
            text: '    .hero h1 { margin: 0 0 16px; font-size: 44px; color: #1a1a1a; }',
          },
          {
            kind: 'add',
            new: 10,
            text: '    .hero h1 { margin: 0 0 var(--space-16); font-size: var(--type-44); color: var(--color-ink); }',
          },
        ],
      })),
    ],
    fromCode: { shifts, files: list, left },
    apply: () => {
      if (!p.design_system) {
        nowHas(p, 'web');
        held[p.id] = nothing();
      }
      held[p.id]!.values.push(
        ...values.map((v) => ({ name: v.name, group: v.group, value: v.value, line: 2 })),
      );
      codeValues = codeValues
        .filter((v) => !taken.includes(v))
        .map((v) => ({ ...v, near: v.near?.filter((n) => !taken.includes(n)) }));
    },
  };
});
const undo_write = write<{ project: string; write: string }>('undo_write', ({ project, write }) => {
  const update = activity.find(
    (e) => e.id === write && e.project === project && e.operation === 'update_design_system',
  );
  if (update)
    return {
      subject: write,
      names: [],
      files: update.files.map((f) => ({
        ...f,
        lines: f.lines.map((l) =>
          l.kind === 'del'
            ? { kind: 'add', new: l.old, text: l.text }
            : l.kind === 'add'
              ? { kind: 'del', old: l.new, text: l.text }
              : l,
        ),
      })),
      apply: () => {
        brought = false;
      },
    };
  return {
    subject: write,
    names: [],
    files: [],
    apply: () => {
      codeValues = startValues();
      held[project] = nothing();
    },
  };
});

const figmaName = (css: string) => css.slice(2).replaceAll('-', '/');

export const sampleApi: Api = {
  async list_projects() {
    return projects;
  },
  async create_project({ path, part }) {
    const folder = path.trim().replace(/[\\/]+$/, '');
    const name = folder.split(/[\\/]/).at(-1) ?? '';
    if (!name || name === 'notes')
      throw new ApiError('not_a_repository', '이 폴더는 git 저장소 안에 있지 않습니다.');
    if (!part && name === 'museum')
      throw new ApiError('part_required', '이 저장소에는 웹 부분이 여러 개 있습니다.', [
        'web',
        'admin',
      ]);
    const root = part ? `${folder}/${part}` : folder;
    const same = projects.find((p) => p.root === root || p.root.startsWith(root + '/'));
    if (same) throw new ApiError('already_linked', '이미 연결한 프로젝트입니다.', [same.id]);
    await pause();
    const p = linked({ id: part ? `${name}-${part}` : name, name, root });
    projects = [...projects, p];
    return p;
  },
  async get_project({ project }) {
    if (is('loading') || is('reading-parts')) return never();
    if (is('error')) throw new ApiError('failed', '프로젝트를 읽지 못했습니다.');
    const p = projectOf(project);
    const h = heldOf(project);
    const font = (name: string, folder: string) => ({ name, path: `public/fonts/${folder}` });
    return {
      ...p,
      value_files: h.values.length ? [VALUES, DARK] : [],
      values: Object.fromEntries(
        groups.map((g) => [g, h.values.filter((v) => v.group === g).length]),
      ) as Record<Group, number>,
      parts: { total: h.parts.length, used: h.parts.filter((x) => x.used_by.length).length },
      fonts: h.values.length
        ? [
            font('Inter', 'inter'),
            font('Noto Sans KR', 'noto-sans-kr'),
            font('JetBrains Mono', 'jetbrains-mono'),
          ]
        : [],
      preset: h.fromPreset
        ? {
            id: preset.id,
            name: preset.name,
            version: older() ? '9c1f2e0' : preset.version,
            update: older(),
            new_parts: older() ? newOnes : [],
            ...(is('preset-unreadable') && {
              problem: { code: 'preset_unreadable' as const, message: '', next: [], list: [] },
            }),
          }
        : null,
      map: h.map,
    };
  },
  async delete_project({ project }) {
    projects = projects.filter((p) => p.id !== project);
    return null;
  },
  update_project_map,
  async list_values({ project }) {
    if (is('loading')) return never();
    projectOf(project);
    if (is('unreadable'))
      throw new ApiError('unreadable_file', '값 파일을 읽을 수 없습니다.', [`${VALUES}:41`]);
    const { values } = heldOf(project);
    return values.map((v) => said(values, v));
  },
  create_value,
  update_value,
  delete_value,
  async list_parts({ project }) {
    projectOf(project);
    return heldOf(project).parts;
  },
  create_part,
  delete_part,
  async list_presets() {
    return [preset];
  },
  async get_preset() {
    return { ...preset, offers, items: broughtBy };
  },
  create_design_system,
  update_design_system,
  create_values_from_code,
  undo_write,
  async list_code_values({ project }) {
    projectOf(project);
    if (is('reading')) return never();
    return is('nothing') ? { values: [], skipped: [] } : { values: codeValues, skipped };
  },
  async list_code_parts({ project }) {
    projectOf(project);
    if (is('reading')) return never();
    return is('nothing') ? { parts: [], skipped: [] } : { parts: codeParts, skipped };
  },
  async get_figma_variables({ project }) {
    const { values } = systemOf(project);
    return groups
      .map((name) => ({
        name,
        variables: values
          .filter((v) => v.group === name)
          .map((v) => {
            const text = resolve(values, v.value);
            const size = name === 'color' ? null : /^(-?[\d.]+)(px)?$/.exec(text);
            const ref = /^var\((--[\w-]+)\)$/.exec(v.value)?.[1];
            const type: 'COLOR' | 'FLOAT' | 'STRING' =
              name === 'color' ? 'COLOR' : size ? 'FLOAT' : 'STRING';
            return {
              name: figmaName(v.name),
              type,
              value: size ? Number(size[1]) : text,
              ...(ref && values.some((x) => x.name === ref) ? { alias: figmaName(ref) } : {}),
            };
          }),
      }))
      .filter((c) => c.variables.length);
  },
  async get_ai_connection() {
    return {
      claude: { installed: true, skill: true },
      codex: { installed: true, skill: !is('bare') },
      projects: projects
        .filter((p) => !p.missing)
        .map((p) => ({
          id: p.id,
          name: p.name,
          claude: aiLinked.has(p.id),
          codex: aiLinked.has(p.id),
        })),
    };
  },
  connect_ai,
  async list_activity(input) {
    return activity
      .filter((e) => !input?.project || e.project === input.project)
      .map((e) => ({ ...e }));
  },
  async get_preview({ preview, path }) {
    const files = activity.find((e) => e.id === preview)?.files ?? [];
    const lines = files.find((f) => f.path === path)?.lines ?? [];
    const count = (f: DiffFile, kind: string) => f.lines.filter((l) => l.kind === kind).length;
    return {
      files: files
        .filter((f) => !path || f.path === path || f.path.startsWith(path + '/'))
        .map((f) => {
          const { lines: _, left_out: __, ...row } = f;
          return { ...row, added: count(f, 'add'), removed: count(f, 'del') };
        }),
      lines,
      notes: [],
      next: null,
    };
  },
  events(listen) {
    listeners.add(listen);
    const later = () => {
      const project = 'office-site';
      if (is('agent') && activity[0])
        listen({ kind: 'previewed', project, source: 'agent', entry: activity[0] });
      if (is('outside'))
        listen({ kind: 'changed', project, source: 'outside', names: ['--color-accent', 'card'] });
    };
    const timer = is('agent') || is('outside') ? setTimeout(later, 1500) : undefined;
    return () => {
      clearTimeout(timer);
      listeners.delete(listen);
    };
  },
  async ai_access() {
    return is('ai-off') ? { on: false, port: 47180, why: 'port_taken' } : { on: true, port: 47180 };
  },
};
