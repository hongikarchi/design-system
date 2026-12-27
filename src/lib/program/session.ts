/* session.ts: what the page holds of the program while it is open: the linked projects, the preset, and the open
   project's values and parts, read through api.ts. The catalogue (src/lib/catalog/catalog.ts) and the React screens
   both read it and are told when it changes. */
import {
  api,
  ApiError,
  type AiAccess,
  type Group,
  type Part,
  type PresetDetails,
  type Project,
  type ProjectDetails,
  type ProgramEvent,
  type Value,
} from './api';
import { whenUndoEnds } from './undo-ends';

export interface OpenProject {
  project: Project;
  /** `locked`: the project has no design system yet. */
  state: 'loading' | 'ready' | 'locked' | 'failed';
  error?: ApiError;
  details?: ProjectDetails;
  values: Value[];
  parts: Map<string, Part>;
  /** Its values are here and may be changed; its parts and the rest of `details` are still being read. */
  reading?: boolean;
  /** What changed elsewhere since the person came to the place shown: names of values and parts. */
  outside: Set<string>;
}
export interface Session {
  projects: Project[] | null;
  preset: PresetDetails | null;
  open: OpenProject | null;
  ai: AiAccess | null;
  /** Why `projects` or `preset` is null once it was read. */
  problem: { projects?: ApiError; preset?: ApiError };
}

/** The most recent preset update seen in this window, by project, while it can be undone. Earlier writes remain in
    활동. */
export const presetUpdates = new Map<string, string>();

let session: Session = { projects: null, preset: null, open: null, ai: null, problem: {} };
const listeners = new Set<() => void>();
const set = (next: Partial<Session>) => {
  session = { ...session, ...next };
  listeners.forEach((fn) => fn());
};
export const getSession = () => session;
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const asApiError = (e: unknown) =>
  e instanceof ApiError ? e : new ApiError('failed', e instanceof Error ? e.message : String(e));

/** The linked projects and the preset, read when the page opens and when the server is back. Each on its own: one that
    cannot be read leaves the others standing. */
export async function startSession(): Promise<void> {
  const problem: Session['problem'] = {};
  const [projects, preset, ai] = await Promise.all([
    api.list_projects().catch((e: unknown) => {
      problem.projects = asApiError(e);
      return null;
    }),
    api
      .list_presets()
      .then(([first]) => (first ? api.get_preset({ preset: first.id }) : null))
      .catch((e: unknown) => {
        problem.preset = asApiError(e);
        return null;
      }),
    api.ai_access(),
  ]);
  set({ projects, preset, ai, problem });
}

/* a read that a later one has overtaken changes nothing */
let turn = 0;

/** Reads the open project again: after a write, after a change elsewhere, and for 다시 보기. */
export async function readAgain(outside: string[] = []): Promise<void> {
  const was = session.open;
  if (!was) return;
  const mine = (turn += 1);
  const id = was.project.id;
  try {
    const list = api.list_projects();
    const read = api.list_values({ project: id });
    const rest = Promise.all([api.get_project({ project: id }), api.list_parts({ project: id })]);
    rest.catch(() => {}); // told below, once the values are here
    const [projects, values] = await Promise.all([list, read]);
    if (mine !== turn) return;
    const listed = projects.find((p) => p.id === id);
    /* a project being opened shows its values at once: who uses its parts takes longer to find out */
    if (was.state === 'loading' && listed?.design_system)
      set({ projects, open: { ...was, project: listed, state: 'ready', reading: true, values } });
    const [details, parts] = await rest;
    if (mine !== turn) return;
    set({
      projects,
      open: {
        project: details,
        state: details.design_system ? 'ready' : 'locked',
        details,
        values,
        parts: new Map(parts.map((p) => [p.id, p])),
        outside: new Set([...(session.open?.outside ?? []), ...outside]),
      },
    });
  } catch (e) {
    if (mine === turn) set({ open: { ...was, state: 'failed', error: asApiError(e) } });
  }
}

/** Opens a project, or none. An id that is not linked opens as the error it is. */
export async function openProject(id: string | null): Promise<void> {
  turn += 1;
  if (id === null) return set({ open: null });
  const project = session.projects?.find((p) => p.id === id) ?? {
    id,
    name: id,
    root: '',
    layout: 'none' as const,
    branch: null,
    missing: false,
    design_system: false,
  };
  set({ open: { project, state: 'loading', values: [], parts: new Map(), outside: new Set() } });
  await readAgain();
}

export async function unlinkProject(id: string): Promise<void> {
  await api.delete_project({ project: id });
  await readProjects();
  if (session.open?.project.id === id) await openProject(null);
}
export async function readProjects(): Promise<void> {
  set({ projects: await api.list_projects(), problem: { preset: session.problem.preset } });
}

/** The person has left the place: what changed elsewhere is no longer marked. */
export function seen(): void {
  if (session.open?.outside.size) set({ open: { ...session.open, outside: new Set() } });
}

/** Follows the event stream: a change made elsewhere is read and marked. Nothing is heard while the server is away, so
    everything is read again when it is back. */
export const follow = (notice: (event: ProgramEvent) => void) =>
  api.events(
    (e) => {
      if (e.kind === 'written') {
        if (e.entry.operation === 'update_design_system') {
          presetUpdates.set(e.project, e.entry.id);
          whenUndoEnds(e.entry.time, () => {
            if (presetUpdates.get(e.project) !== e.entry.id) return;
            presetUpdates.delete(e.project);
            if (session.open?.project.id === e.project) set({ open: { ...session.open } });
          });
        }
        if (e.entry.operation === 'undo_write' && presetUpdates.get(e.project) === e.entry.subject)
          presetUpdates.delete(e.project);
      }
      if (e.kind === 'changed' && e.project === session.open?.project.id)
        /* a write of the screen may be another window's: it is read, and not marked */
        void readAgain(e.source === 'screen' ? [] : e.names);
      /* with no names it is the project itself that changed: its branch, its folder, or whether it is linked */
      if (e.kind === 'changed' && !e.names.length) void readProjects().catch(() => {});
      notice(e);
    },
    (reached) => {
      if (reached) {
        presetUpdates.clear();
        void startSession().then(() => readAgain());
      } else void api.ai_access().then((ai) => set({ ai }));
    },
  );

/* ---------- what is true of the open project ---------- */

export const groups: { id: Group; ko: string }[] = [
  { id: 'color', ko: '색' },
  { id: 'type', ko: '글자' },
  { id: 'space', ko: '간격' },
  { id: 'radius', ko: '모서리' },
  { id: 'line', ko: '선' },
  { id: 'other', ko: '기타' },
];
const systemNames: Record<string, string> = {
  'lib/ui': 'UI 시스템',
  'lib/drawing': '도면 시스템',
  'lib/layout': '레이아웃 시스템',
  'lib/templates': '페이지 템플릿',
};
export const layoutNames: Record<Project['layout'], string> = {
  web: 'web 틀',
  mapped: '디자인 파일 위치',
  none: '없음',
};

export interface PresetPart {
  id: string;
  ko: string;
  /** A whole system: the button that adds it says so. */
  whole: boolean;
}
/** The part of the preset that brings a catalogue item: its own component, or a whole system. */
export function partOf(item: { id: string; ko: string }): PresetPart | null {
  const id = session.preset?.items[item.id];
  if (!id) return null;
  const whole = !!session.preset!.offers.find((o) => o.id === id)?.whole;
  return { id, ko: whole ? (systemNames[id] ?? id) : item.ko, whole };
}

export const valueOf = (name: string) => session.open?.values.find((v) => v.name === name);
/** The name a value refers to, when it is a reference and nothing else. */
export const refOf = (text: string | null) => /^var\((--[\w-]+)\)$/.exec(text ?? '')?.[1];

/** What changes with a value, through references to the end: the other values, then the project's parts. */
export function changesWith(name: string): { values: string[]; parts: string[] } {
  const values = session.open?.values ?? [];
  const parts = [...(session.open?.parts.values() ?? [])];
  const found = new Set([name]);
  for (let grew = true; grew;) {
    grew = false;
    for (const v of values) {
      if (found.has(v.name)) continue;
      const texts = [v.value, ...Object.values(v.themes).map((t) => t.value)].join(' ');
      if ([...texts.matchAll(/var\((--[\w-]+)/g)].some((m) => found.has(m[1]!))) {
        found.add(v.name);
        grew = true;
      }
    }
  }
  return {
    values: [...found].slice(1),
    parts: parts.filter((p) => p.values.some((v) => found.has(v))).map((p) => p.id),
  };
}
