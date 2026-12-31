/* sample.ts: the sample behind api.ts for looking at the screens and checking them without a server: every operation
   answered from memory, and every write kept until the page is reloaded. No file is read or written. What it holds at
   the start is sample-content.ts; the rules of the operations are here.

   `?sample=<situation>` in the address makes the operations behave as they do when something is wrong or missing, so
   that each state of docs/SPEC.md, "Screens", can be opened, looked at and checked; `situations` lists them. */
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
  type Preview,
  type ProgramEvent,
  type Project,
  type Value,
  type ValueChange,
  type Write,
  type Written,
} from '../../../contracts/operations';
import {
  at,
  broughtBy,
  codeParts,
  competition,
  DARK,
  darkLine,
  first,
  folders,
  linked,
  linkedProjects,
  MAP,
  offers,
  office,
  officeValues,
  partFiles,
  pastActivity,
  preset,
  presetPart,
  rawDecls,
  skipped,
  startValues,
  VALUES,
  valueDiff,
  type Entry,
  type Held,
  type Text,
} from './sample-content';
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
  outside: 'a value and the map change outside the program a moment after the page opens',
  'page-by-hand': "the project's page is filled in by a template",
  'ai-off': 'another program has taken the port',
} as const;
export type Situation = keyof typeof situations;

const asked =
  typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('sample');
const is = (s: Situation) => asked === s;
const never = () => new Promise<never>(() => {});
const pause = () => new Promise((done) => setTimeout(done, 120));

/* ---------- the values ---------- */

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

/* ---------- the projects ---------- */

const nothing = (fromPreset = false): Held => ({ values: [], parts: [], map: null, fromPreset });
let projects: Project[] = is('no-projects') ? [] : linkedProjects;
const held: Record<string, Held> = {
  'office-site': is('bare') ? nothing(true) : office(),
  competition: competition(),
};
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

/* ---------- the activity and the events ---------- */

const listeners = new Set<(e: ProgramEvent) => void>();
const tell = (e: ProgramEvent) => listeners.forEach((fn) => fn(e));
let count = 0;
const entry = (e: Entry): ActivityEntry => ({
  ...e,
  id: `p${(count += 1)}`,
  time: (e.time ? new Date(`${new Date().toDateString()} ${e.time}`) : new Date()).toISOString(),
});
let activity: ActivityEntry[] = is('nothing') ? [] : pastActivity.map(entry);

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
/* the look each project's page names; none, the default */
const looks: Record<string, string> = {};
const lookOf = (project: string) => looks[project] ?? 'default';
const update_look = write<{ project: string; look: string; file?: string }>(
  'update_look',
  ({ project, look }) => {
    if (!systemOf(project).fromPreset)
      throw new ApiError('not_from_preset', wordsOf({ code: 'not_from_preset' }));
    if (is('page-by-hand'))
      throw new ApiError(
        'page_by_hand',
        wordsOf({ code: 'page_by_hand', reason: 'templated' }),
        ['index.html'],
        [],
        'templated',
      );
    const tag = (name: string) =>
      `<html lang="ko"${name === 'default' ? '' : ` data-theme="${name}"`}>`;
    const was = lookOf(project);
    return {
      subject: look,
      names: [],
      files:
        was === look
          ? []
          : [
              {
                path: 'index.html',
                change: 'changed',
                lines: [
                  { kind: 'same', old: 1, new: 1, text: '<!doctype html>' },
                  { kind: 'del', old: 2, text: tag(was) },
                  { kind: 'add', new: 2, text: tag(look) },
                  { kind: 'same', old: 3, new: 3, text: '  <head>' },
                ],
              },
            ],
      apply: () => {
        looks[project] = look;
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

let codeValues = startValues();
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
    (e) =>
      e.id === write &&
      e.project === project &&
      (e.operation === 'update_design_system' || e.operation === 'update_look'),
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
        if (update.operation === 'update_design_system') brought = false;
        else
          looks[project] =
            /data-theme="([\w-]+)"/.exec(
              update.files[0]!.lines.find((l) => l.kind === 'del')!.text,
            )?.[1] ?? 'default';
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
      look: h.fromPreset ? { id: is('page-by-hand') ? null : lookOf(project) } : null,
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
  update_look,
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
      if (is('outside')) {
        heldOf(project).map = { ...noMap(), public: { 'public/logo.svg': 'logo.svg' } };
        listen({ kind: 'changed', project, source: 'outside', names: ['--color-accent', 'card'] });
      }
    };
    const timer = is('agent') || is('outside') ? setTimeout(later, 1500) : undefined;
    return () => {
      clearTimeout(timer);
      listeners.delete(listen);
    };
  },
  // the sample content has no project whose pages could be opened
  page_address: () => Promise.reject(new ApiError('unreachable', '')),
  async ai_access() {
    return is('ai-off') ? { on: false, port: 47180, why: 'port_taken' } : { on: true, port: 47180 };
  },
};
