// Asks a server everything it can be asked, one way in, for server-answers.ts: on projects made in a folder of its own,
// what a person or an agent does with them from the linking to the undoing, what is odd, what is wrong, and what is no
// operation at all. It judges nothing; it writes down what was said and what was written.
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { promisify } from 'node:util';
import {
  API_PATH,
  MCP_PATH,
  type ActivityEntry,
  type ApiErrorBody,
  type CodePart,
  type CodeValue,
  type OperationName,
  type Part,
  type PresetDetails,
  type Preview,
  type PreviewPage,
  type Project,
  type ProjectDetails,
  type Value,
} from '../../contracts/operations.ts';
import { operations } from '../../server/src/operations/index.ts';
import { ROOT } from './edge.ts';
import { LINKS, MADE, ODD, WHOLE, WRONG, type Files } from './server-odd.ts';
import { hear, onOneConnection, say, wire, type Ask } from './server-wire.ts';

const sha = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
/** Not waited for by the other parts, which are asked meanwhile. */
export const git = async (folder: string, ...args: string[]): Promise<string> =>
  (
    await promisify(execFile)(
      'git',
      ['-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', folder, ...args],
      { maxBuffer: 256 * 1024 * 1024, windowsHide: true },
    )
  ).stdout.trim();
export const put = (root: string, files: Files): void => {
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  }
};
const commit = async (root: string): Promise<void> => {
  await git(root, '-c', 'core.autocrlf=false', 'add', '-A');
  await git(root, 'commit', '-q', '--allow-empty', '-m', 'step');
};

export interface Step {
  /** The operation, or what else was asked of the server. */
  name: string;
  what: string;
  good: boolean;
  answer: unknown;
}
export type Way = 'api' | 'mcp';

/** A page as the program brings one, with a file of every kind it may hold. */
const PAGE: Files = {
  'index.html': '<!doctype html><script type="module" src="/assets/index-1.js"></script>\n',
  'assets/index-1.js': 'export {};\n',
  ...Object.fromEntries(
    'css HTML htm ico jpg jpeg js json map mjs pdf png svg txt webmanifest webp woff woff2 gif xyz'
      .split(' ')
      .map((kind) => [`kinds/a.${kind}`, Buffer.from([0x89, 0xff, 0x0d, 0x0a])]),
  ),
};

const freePort = (): Promise<number> =>
  new Promise((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => done(port));
    });
  });

/** The longest a server may take for its start or for an answer, and for its end: one that hangs is a fault, and is named. */
const LATE = 2 * 60 * 1000;
const LATE_END = 30 * 1000;
/** From when to when the server was asked something, with a moment to spare for two programs' clocks. */
type Moment = [from: number, to: number];
interface Server {
  port: number;
  settings: string;
  /** When it had started. */
  since: number;
  /** Of each preview, when it was made, as it says itself, and when it was asked for and asked to be written. */
  moments: Map<string, { made: number; asked: Moment[] }>;
  /** The first line it prints, or nothing when it ended before. */
  told: string;
  send(
    to: string,
    body?: string,
    headers?: Record<string, string>,
  ): Promise<{ status: number; text: string }>;
  /** Ends it; gives its exit code and what it complained of. */
  end(): Promise<{ code: number | null; errors: string }>;
}
async function start(server: string, at: string, port: number, withParent = true): Promise<Server> {
  const source = /\.[cm]?[jt]s$/.test(server);
  const settings = path.join(at, 'settings');
  put(path.join(at, 'page'), PAGE);
  const running = spawn(
    source ? process.execPath : server,
    [...(source ? [server] : []), ...(withParent ? ['--with-parent'] : [])],
    {
      env: {
        ...process.env,
        // what git is told by the server's own caller is not for the projects
        GIT_DIR: path.join(at, 'no-git'),
        DESIGN_SYSTEM_PORT: String(port),
        DESIGN_SYSTEM_DATA: settings,
        DESIGN_SYSTEM_HOME: path.join(at, 'home'),
        DESIGN_SYSTEM_PAGE: path.join(at, 'page'),
        DESIGN_SYSTEM_PRESET: ROOT,
      },
    },
  );
  let errors = '';
  running.stderr.setEncoding('utf8').on('data', (text: string) => (errors += text));
  const ended = new Promise<number | null>((done) => running.once('close', done));
  const told = await Promise.race([
    new Promise<string>((done) => running.stdout.once('data', (text) => done(String(text)))),
    ended.then(() => ''),
    setTimeout(LATE, '', { ref: false }),
  ]);
  return {
    port,
    settings,
    since: Date.now(),
    moments: new Map(),
    told,
    async send(to, body, headers) {
      try {
        const answer = await fetch(`http://127.0.0.1:${port}${to}`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json, text/event-stream',
            connection: 'close', // the server ends one that rests while files are copied here
            ...headers,
          },
          body,
          signal: AbortSignal.timeout(LATE),
        });
        const text = await answer.text();
        // every answer of an operation has the same headers: one that has others is told by them
        const kind = ['content-type', 'cache-control'].map((name) => answer.headers.get(name));
        if (to.startsWith(API_PATH) && kind.join() !== 'application/json; charset=utf-8,no-store')
          return { status: answer.status, text: JSON.stringify({ kind }) };
        return { status: answer.status, text };
      } catch (error) {
        const asked = `${path.basename(server)}, ${to} ${body?.slice(0, 200) ?? ''}`;
        throw new Error(`no answer: ${asked}`, { cause: error });
      }
    },
    async end() {
      running.stdin.end();
      const code = await Promise.race([ended, setTimeout(LATE_END, undefined, { ref: false })]);
      if (code !== undefined) return { code, errors };
      running.kill();
      throw new Error(
        `${path.basename(server)} goes on after the program that started it${errors}`,
      );
    },
  };
}
const HELD_FOR = 10 * 60 * 1000;
/** The times of an answer, each as what it says: that a preview is held for ten minutes, that an entry of the activity
    is of a preview that was asked for and came to its state when that was asked for and after the preview (a stale one
    at any time since: another write made it so), and that a newer one does not come after an older one. */
function inWords(answer: any, input: any, [from, to]: Moment, { since, moments }: Server): unknown {
  const made = answer?.expires_at && Date.parse(answer.expires_at) - HELD_FOR;
  if (made) moments.set(answer.preview, { made, asked: [] });
  moments.get(answer?.preview ?? input.preview)?.asked.push([from, to]);
  const within = (time: number, all: Moment[]): boolean =>
    all.some(([a, b]) => a <= time && time <= b);
  if (answer?.expires_at) {
    const right = within(made, [[from, to]]);
    return { ...answer, expires_at: right ? '<ten minutes on>' : '<not ten minutes on>' };
  }
  if (!Array.isArray(answer) || !answer[0]?.time) return answer;
  return answer.map((entry, i) => {
    const time = Date.parse(entry.time);
    const { state } = entry;
    const known = moments.get(entry.id);
    // only what is refused without a preview has an entry of its own
    if (!known && state !== 'refused') return { ...entry, time: '<a wrong time: of no preview>' };
    const { made, asked } = known ?? { made: 0, asked: [] };
    const right =
      state === 'previewed'
        ? within(time, asked.slice(0, 1))
        : time > made && within(time, !known || state === 'stale' ? [[since, to]] : asked.slice(1));
    const after = i > 0 && entry.time > answer[i - 1].time;
    return {
      ...entry,
      time: `<${right ? 'the right time' : 'a wrong time'}${after ? ', after an older' : ''}>`,
    };
  });
}
/** Asks a server for an operation one way in. */
async function operate(
  server: Server,
  way: Way,
  name: OperationName,
  input: object,
): Promise<{ good: boolean; answer: unknown }> {
  const from = Date.now() - 1000;
  const { good, answer } = await sent(server, way, name, input);
  return { good, answer: inWords(answer, input, [from, Date.now() + 1000], server) };
}
async function sent(
  { send }: Server,
  way: Way,
  name: OperationName,
  input: object,
): Promise<{ good: boolean; answer: unknown }> {
  if (way === 'api') {
    const { status, text } = await send(`${API_PATH}/${name}`, JSON.stringify(input));
    const answer: unknown = JSON.parse(text);
    return status === 200
      ? { good: true, answer }
      : { good: false, answer: { ...(answer as object), status } };
  }
  const params = { name, arguments: input };
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params });
  const { status, text: event } = await send(MCP_PATH, body);
  if (status !== 200) return { good: false, answer: { status, text: event } };
  const { result } = JSON.parse(/^data: (.*)$/m.exec(event)?.[1] ?? event);
  const { text } = result.content[0];
  // input of the wrong form is refused by the MCP kit, in a sentence
  return {
    good: !result.isError,
    answer: !result.isError || text.startsWith('{') ? JSON.parse(text) : { sentence: text },
  };
}

/** What was asked of a server, and of the one beside it whatever that has. */
export interface Asked {
  steps: Step[];
  /** The two servers' answers to the same questions, in the same order. */
  beside: [Step[], Step[]];
  /** What the one beside does not have yet, and how often that was asked. */
  lacks: Map<string, number>;
}

/** What a server is asked. Each part has a server of its own, so that they are asked at the same time. */
export type PartOf = 'the forms' | 'from the code' | 'from the preset' | 'odd ones';

export interface Task {
  server: string;
  way: Way;
  part: PartOf;
  /** A git folder it is asked about; without one it is about a project made here. */
  from?: string;
  /** A server that is still being made, asked on the same folders whatever writes nothing there. */
  beside?: string;
  /** An earlier version of the preset: where its files lie, and its commit. */
  older: { folder: string; commit: string };
}

/** Starts a server, asks it one part one way in, and gives what it said. All it does is in the folder `at`. */
export async function ask(at: string, task: Task): Promise<Asked> {
  const { server, way, part, from, beside, older } = task;
  fs.mkdirSync(at);
  const own = await start(server, at, await freePort());
  const other = beside ? await start(beside, path.join(at, 'beside'), await freePort()) : null;
  const steps: Step[] = [];
  const twins: [Step[], Step[]] = [[], []];
  const lacks = new Map<string, number>();
  /** A preview's id, and the other server's of the same one. */
  const previews = new Map<string, string>();
  /** The writes that were made, which the other server knows nothing of. */
  const made = new Set<string>();
  let version = '';
  /** What differs from run to run and says nothing: where the copy and the server lie, times, ids, the preset's commit. */
  const tidy = (text: string, { port }: Server = own): string => {
    // a path in a file's own text stands in an answer as JSON writes it twice over
    const once = JSON.stringify(at).slice(1, -1);
    const twice = JSON.stringify(once).slice(1, -1);
    for (const root of [twice, once, at, at.replaceAll('\\', '/')])
      text = text.replaceAll(root, '<folder>');
    if (version) text = text.replaceAll(version, '<version>');
    return text
      .replaceAll(new RegExp(`(?<=127\\.0\\.0\\.1:|localhost:|Port )${port}\\b`, 'g'), '<port>')
      .replaceAll(new RegExp(`(?<=port\\\\*":)${port}\\b`, 'g'), '0')
      .replace(/\b[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\b/g, '<id>')
      .replace(/\b\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g, '<time>')
      .replace(/(?<=checkout":")[\da-f]{16}\b/g, '<checkout>');
  };
  const step = (name: string, what: string, good: boolean, answer: unknown, of = own): Step => ({
    name,
    what,
    good,
    answer: JSON.parse(tidy(JSON.stringify(answer ?? null), of)) as unknown,
  });
  const record = (name: string, what: string, good: boolean, answer: unknown): void =>
    void steps.push(step(name, what, good, answer));
  /** The previews of two writes sent at once, when the second came first (`odd`): the activity is written down with the
      states of the two changed about, as if the first had. */
  let turned: string[] = [];
  const asSent = (entries: ActivityEntry[]): ActivityEntry[] =>
    entries.map((entry) =>
      turned.includes(entry.id)
        ? { ...entry, state: entry.state === 'written' ? 'stale' : 'written' }
        : entry,
    );
  /** Asks for an operation and records the answer. `what` tells one asking from another. */
  const call = async <T>(name: OperationName, input: object, what = ''): Promise<T> => {
    const { good, answer } = await operate(own, way, name, input);
    const inTurn = good && name === 'list_activity' ? asSent(answer as ActivityEntry[]) : answer;
    record(name, what, good, inTurn);
    if (other) await twin(other, name, input, steps.at(-1)!, answer);
    return answer as T;
  };
  /** Asks the server beside the same, unless that writes into the folder both look at or tells of what was written. */
  const twin = async (other: Server, name: OperationName, input: object, mine: Step, said: any) => {
    const { preview, write } = input as { preview?: string; write?: string };
    const { writes } = operations.find((one) => one.name === name)!;
    const written = name === 'undo_write' || name === 'list_activity';
    if (mine.good && (written || (writes && preview))) return void made.add(preview ?? '');
    if (preview && (made.has(preview) || !previews.has(preview))) return;
    if (write && made.has(write)) return;
    const theirs = await operate(other, way, name, {
      ...input,
      ...(preview && { preview: previews.get(preview) }),
    });
    if ((theirs.answer as { code?: string } | null)?.code === 'not_there') {
      lacks.set(name, (lacks.get(name) ?? 0) + 1);
      // it goes on with the projects the other has
      if (mine.good && /^(create|delete)_project$/.test(name)) {
        const list = fs.readFileSync(path.join(own.settings, 'projects.json'), 'utf8');
        put(other.settings, { 'projects.json': list });
      }
      return;
    }
    if (mine.good && theirs.good && said?.preview && !preview)
      previews.set(said.preview, (theirs.answer as Preview).preview!);
    twins[0].push(mine);
    twins[1].push(step(name, mine.what, theirs.good, theirs.answer, other));
  };
  /** Records what a server does that is no operation, and what the one beside it does then. */
  const both = async (
    name: string,
    what: string,
    ask: (server: Server) => Promise<unknown>,
  ): Promise<void> => {
    const beside = lacks.has(name) ? null : other;
    const [mine, theirs] = await Promise.all([ask(own), beside && ask(beside)]);
    record(name, what, true, mine);
    if (!beside) return;
    twins[0].push(steps.at(-1)!);
    twins[1].push(step(name, what, true, theirs, beside));
  };
  /** Asks what is no operation, as it goes over the wire. */
  const overTheWire = async (name: string, asks: Ask[]): Promise<void> => {
    for (const one of asks) {
      record(name, one[0], true, await say(own.port, one));
      if (!other) continue;
      const theirs = await say(other.port, one);
      if (theirs.status === 501) lacks.set(name, (lacks.get(name) ?? 0) + 1);
      else {
        twins[0].push(steps.at(-1)!);
        twins[1].push(step(name, one[0], true, theirs, other));
      }
    }
  };
  /** Every file of a project but git's own, by what it holds, and every folder. */
  const files = (root: string, what: string): void => {
    const held = fs
      .readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((one) => one.isFile() || one.isDirectory())
      .map((one) => {
        const file = path.relative(root, path.join(one.parentPath, one.name)).replaceAll('\\', '/');
        return one.isFile() ? file : file + '/';
      })
      .filter((file) => !/^(\.git(\/|$)|node_modules\/)/.test(file)) // a second working folder has a file .git
      .sort()
      .map((file) => {
        if (file.endsWith('/')) return [file, 'a folder'];
        const bytes = fs.readFileSync(path.join(root, file));
        return [file, sha(file === 'design-system.json' ? tidy(bytes.toString()) : bytes)];
      });
    record('the files', what, true, Object.fromEntries(held));
  };

  const link = async (name: string, from: string | Files = MADE) => {
    const root = path.join(at, name);
    if (typeof from === 'string')
      await git(at, 'clone', '-q', '-c', 'core.autocrlf=false', from, root);
    else {
      put(root, from);
      await git(root, 'init', '-q', '-b', 'main');
      await commit(root);
    }
    return linkFolder(name, root);
  };
  const linkFolder = async (name: string, folder: string) => {
    // a git folder may hold its web project in a folder of its own
    const linked = await call<Project>('create_project', { path: folder }, name);
    const { id: project, root = folder } = linked;
    const on = <T>(op: OperationName, input: object = {}, what = name): Promise<T> =>
      call<T>(op, { project, ...input }, what);
    /** Both steps of a write, and a look at the change in between; what the first step says. */
    const write = async (op: OperationName, input: object, what = name): Promise<Preview> => {
      const shown = await on<Preview>(op, { ...input, dry_run: true }, what + ', first step');
      const { preview } = shown;
      if (!preview) return shown;
      const file = (await on<PreviewPage>('get_preview', { preview }, what)).files.at(-1)?.path;
      if (file) await on('get_preview', { preview, path: file }, `${what}, one file`);
      await on('get_preview', { preview, path: 'src', from: 2 }, `${what}, the second page`);
      await on(op, { ...input, preview }, what + ', second step');
      files(root, `after ${op}, ${what}`);
      return shown;
    };
    const undo = async (shown: Preview): Promise<void> =>
      void (await write('undo_write', { write: shown.preview }));
    const look = async (when: string) => {
      const what = `${name} ${when}`;
      return {
        ...(await on<ProjectDetails>('get_project', {}, what)),
        declared: await on<Value[]>('list_values', {}, what),
        own: await on<Part[]>('list_parts', {}, what),
        code: await on<{ values: CodeValue[] }>('list_code_values', {}, what),
        inCode: await on<{ parts: CodePart[] }>('list_code_parts', {}, what),
        figma: await on('get_figma_variables', {}, what),
      };
    };
    return { root, name, project, on, write, undo, look };
  };

  /** Values to take from the code: the first few of each kind, with those near them. */
  const chosen = (values: CodeValue[]) =>
    (['color', 'type', 'space'] as const).flatMap((kind) =>
      values
        .filter((one) => one.kind === kind && !one.in_script)
        .filter((one, i, all) => all.findIndex(({ name }) => name === one.name) === i)
        .slice(0, 3)
        .map(({ value, name, near }) => ({
          ...{ kind, value, name, group: kind },
          ...(near && { merge: near.map((one) => one.value) }),
        })),
    );

  /** What a person does with a project whose colours and sizes stand in its code. */
  const fromCode = async (name: string, from?: string): Promise<void> => {
    const { root, project, on, write, undo, look } = await link(name, from);
    await call('create_project', { path: root }, 'a linked one');
    const before = await look('as it comes');
    if (!before.design_system) {
      await on('create_value', { name: '--color-a', value: '#fff', group: 'color', dry_run: true });
      await on('create_part', { preset: 'office', part: 'button', dry_run: true });
    }
    const values = chosen(before.code.values);
    const out = before.code.values[0]?.where[0]?.replace(/:\d+$/, '');
    const taken = await write('create_values_from_code', { values });
    // the page as it was before the write and as it is now
    if (way === 'api')
      for (const when of ['before', 'now', 'then'])
        for (const file of ['index.html', 'src/site.css', 'public/dot.png', 'src/none.css'])
          record(
            'the pages of a write',
            `${when}, ${file}`,
            true,
            await say(own.port, [
              '',
              'GET',
              `${API_PATH}/pages/${project}/${taken.preview}/${when}/${file}`,
            ]),
          );
    // what is not to be had there, and names with a % the page did not escape
    if (way === 'api') {
      const unknown = 'not-known-to-git.txt';
      put(root, { [unknown]: 'x' });
      const now = `${project}/${taken.preview}/now`;
      for (const [what, at, headers] of [
        ['as another', `${now}/public/dot.png`, { host: 'example.com' }],
        ['what git does not know', `${now}/${unknown}`],
        ['above it', `${now}/..%2fsettings%2fprojects.json`],
        ['a %', `${now}/public/100%.txt`],
        ['a % as it should be', `${now}/public/100%25.txt`],
        ['nothing but a %', `${now}/%`],
        ['bytes that are no UTF-8', `${now}/public/%b0%a1%.txt`],
        ['a project of a %', '%/%/now/a'],
      ] as [what: string, at: string, headers?: Record<string, string>][])
        record(
          'the pages of a write',
          what,
          true,
          await say(own.port, ['', 'GET', `${API_PATH}/pages/${at}`, headers]),
        );
      fs.rmSync(path.join(root, unknown));
    }
    const changed = taken.files?.find((one) => one.change === 'changed')?.path;
    if (changed) {
      const bytes = fs.readFileSync(path.join(root, changed));
      fs.appendFileSync(path.join(root, changed), '\n');
      await on('undo_write', { write: taken.preview, dry_run: true }, 'changed since');
      fs.writeFileSync(path.join(root, changed), bytes);
    }
    await undo(taken);
    await write('create_values_from_code', { values, leave_out: [out] }, 'one file left out');
    const last = await write('create_values_from_code', { values }, 'names that are there');
    await commit(root);

    const { declared } = await look('with values');
    const [first, second] = declared;
    if (!first || !second) {
      const { code, message } = last as Partial<ApiErrorBody>;
      const refused = code ? `: ${code}, ${message}` : '';
      throw new Error(`${name}: no values came from the code${refused}`);
    }
    const change = (value: string, more = {}) => ({
      changes: [{ name: first.name, value, ...more }],
    });
    await write('update_value', change(`var(${second.name})`));
    await write('update_value', change('#12345'), 'no colour');
    await write('update_value', change(`var(${first.name})`), 'a ring');
    await write('update_value', change('#123456', { theme: 'none' }), 'no such theme');
    for (const [name, value, group] of [
      ['--color-answer', '#0a7d4f', 'color'],
      ['--space-answer', '#0a7d4f', 'space'],
      ['--space-answer', '12px', 'space'],
      ['--color-answer', '#0a7d4f', 'color'],
      ['answer', '1', 'other'],
    ])
      await write('create_value', { name, value, group }, `${name} ${group}`);
    await write('delete_value', { name: '--color-answer' });
    for (const { name } of declared.slice(0, 4))
      await on('delete_value', { name, dry_run: true }, name);

    // the two steps held to each other
    const input = change('#654321');
    const { preview } = await on<Preview>('update_value', { ...input, dry_run: true });
    await on('update_value', input, 'no preview');
    await on('update_value', { ...change('#654322'), preview }, 'other input');
    fs.appendFileSync(path.join(root, first.file), '\n');
    await on('update_value', { ...input, preview }, 'its file changed meanwhile');
    await commit(root);
    const again = await on<Preview>('update_value', { ...input, dry_run: true }, 'once more');
    await git(root, 'switch', '-q', '-c', 'another');
    await on('update_value', { ...input, preview: again.preview }, 'on another branch');

    const { offers } = await call<PresetDetails>('get_preset', { preset: 'office' });
    for (const { id } of offers.filter((_, i) => i % 40 === 0))
      await on('create_part', { preset: 'office', part: id, dry_run: true }, id);
    for (const part of ['modal', 'button', 'button', 'none'])
      await write('create_part', { preset: 'office', part }, part);
    await commit(root);
    for (const { id } of (await look('with parts')).own.slice(0, 8))
      await on('delete_part', { part: id, dry_run: true }, id);
    await write('delete_part', { part: 'modal' });
    await on('update_design_system', { preset: 'office', dry_run: true }, 'parts only');
    await on('create_design_system', { preset: 'office', dry_run: true }, 'it has one');
    await write('update_project_map', { map: { tokens: { 'none.css': '.' } } }, 'no such file');
    await write('update_project_map', { map: { tokens: { [first.file]: '.' } } });
    await write('connect_ai', {});
    await call('list_activity', { project }, name);
    await look('at the end');
  };

  /** What a person does with a project that takes the whole preset, and later its newer version. */
  const fromPreset = async (name: string, from?: string): Promise<void> => {
    const { root, on, write, undo, look } = await link(name, from);
    await write('create_design_system', { preset: 'office' });
    await commit(root);
    // each file of the preset as an earlier version had it
    const file = path.join(root, 'design-system.json');
    const record = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      source: { commit: string };
      files: Record<string, { from: string; sha256: string }>;
    };
    /** The files that are not the same in both versions: only there an update has something to hold against ours. */
    const newer: string[] = [];
    for (const [to, one] of Object.entries(record.files)) {
      const old = path.join(older.folder, one.from);
      if (fs.existsSync(old)) {
        if (!fs.readFileSync(old).equals(fs.readFileSync(path.join(root, to)))) newer.push(to);
        fs.copyFileSync(old, path.join(root, to));
        one.sha256 = sha(fs.readFileSync(old));
      } else {
        fs.rmSync(path.join(root, to));
        delete record.files[to];
      }
    }
    // two files the preset no longer has: one as it came, one the project changed
    for (const [name, ours] of [
      ['Gone', ''],
      ['Changed', '/* ours */\n'],
    ]) {
      const [to, text] = [`src/components/dropped/${name}.ts`, `export const ${name} = 1;\n`];
      put(root, { [to]: text + ours });
      record.files[to] = { from: `src/lib/ui/dropped/${name}.ts`, sha256: sha(text) };
    }
    record.source.commit = older.commit;
    fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
    // what the project made of it: a value, two parts, one file taken out
    const parts = Object.keys(record.files).filter((to) =>
      /^src\/components\/(?!dropped)/.test(to),
    );
    const sheet = newer.find((to) => to.endsWith('tokens.semantic.css'));
    const part = newer.find((to) => parts.includes(to));
    if (!sheet || !part) throw new Error(`${older.commit} has the same values or the same parts`);
    const text = fs.readFileSync(path.join(root, sheet), 'utf8');
    put(root, { [sheet]: text.replace(/(--color-[a-z-]+: )[^;]+/, '$1#123456') });
    for (const to of new Set([parts[0]!, part]))
      fs.appendFileSync(path.join(root, to), '\n/* ours */\n');
    fs.rmSync(path.join(root, parts.at(-1)!));
    await commit(root);
    await look('at an earlier version');
    await on('create_part', { preset: 'office', part: 'person', dry_run: true }, 'a newer part');
    const brought = await write('update_design_system', { preset: 'office' });
    await look('brought up to date');
    await undo(brought);
    await write('update_design_system', { preset: 'office' }, 'again');
    const page = (tag: string) =>
      put(root, { 'index.html': `<!doctype html>\r\n${tag}\r\n</html>\r\n` });
    page('<html lang="ko">');
    await commit(root);
    const dressed = await write('update_look', { look: 'neobrutalism' });
    await look('in a look');
    await undo(dressed);
    fs.rmSync(path.join(root, 'src/tokens/ui/themes/neobrutalism.css'), { force: true });
    await write('update_look', { look: 'neobrutalism' }, 'its file was gone');
    await write('update_look', { look: 'dark' }, 'another look');
    await write('update_look', { look: 'default' }, 'back to the first');
    await write('update_look', { look: 'none' }, 'no such look');
    for (const tag of [
      '<html data-theme="brand">',
      '<html data-mode="dark">',
      '<html lang="{{ lang }}">',
      '<html><html>',
      '<body>',
    ]) {
      page(tag);
      await on('update_look', { look: 'dark', dry_run: true }, tag);
      await on('get_project', {}, tag);
    }
    fs.rmSync(path.join(root, 'index.html'));
    await on('update_look', { look: 'dark', dry_run: true }, 'no page');
    await look('at the end');
  };

  /** A repository in the ways it may stand: on no branch, its branches packed, a second working folder of it, a folder in
      it that is a link, and no repository any more. */
  const standing = async (): Promise<void> => {
    const crlf = '[mcp_servers.other]\r\nurl = "x"\r\n';
    const one = await link('stands', { ...WHOLE, '.codex/config.toml': crlf });
    const { root } = one;
    const size = (value: string) => ({ changes: [{ name: '--space-m', value }] });
    await one.write('connect_ai', {});
    await git(root, 'switch', '-q', '--detach');
    await one.on('get_project', {}, 'on no branch');
    await one.write('update_value', size('9px'), 'on no branch');
    await commit(root);
    await git(root, 'switch', '-q', '-C', 'main');
    await git(root, 'pack-refs', '--all');
    await one.on('get_project', {}, 'its branches packed');
    await one.write('update_value', size('10px'), 'its branches packed');
    await commit(root);
    await git(root, 'worktree', 'add', '-q', '-b', 'side/way', path.join(at, 'second-folder'));
    const second = await linkFolder('second-folder', path.join(at, 'second-folder'));
    await second.on('get_project');
    await second.write('update_value', size('11px'));
    const [tokens, away] = [path.join(root, 'src/tokens'), path.join(at, 'away')];
    fs.cpSync(tokens, away, { recursive: true });
    fs.rmSync(tokens, { recursive: true });
    fs.symlinkSync(away, tokens, 'junction');
    await one.on('list_values', {}, 'a link to another folder');
    await one.on('update_value', { ...size('12px'), dry_run: true }, 'a link to another folder');
    fs.rmSync(away, { recursive: true });
    await one.on('list_values', {}, 'a link to nowhere');
    await one.on(
      'create_value',
      { name: '--space-l', value: '12px', group: 'space', dry_run: true },
      'a link to nowhere',
    );
    fs.rmSync(tokens);
    put(root, WHOLE);
    fs.renameSync(path.join(root, '.git'), path.join(at, 'git-away'));
    for (const name of ['get_project', 'list_values', 'list_code_values'] as const)
      await one.on(name, {}, 'no repository any more');
    await one.on('update_value', { ...size('12px'), dry_run: true }, 'no repository any more');
  };

  /** What is not there, what is another project's, and a project in which little is as usual: two values on one line,
      a folder with the name of another, a map that is a list, a file for values without a place for them. */
  const unusual = async (): Promise<void> => {
    const one = await link('one', {
      ...WHOLE,
      'src/tokens/tokens.css': ':root { --a: 1px; --b: 2px; }\n',
    });
    const space = (name: string) => ({ name, value: '3px', group: 'space' });
    await one.on('list_parts');
    await one.on('delete_value', { name: '--b', dry_run: true }, 'two on one line');
    await one.on('delete_value', { name: '--none', dry_run: true }, 'not there');
    await one.on('delete_part', { part: 'none', dry_run: true }, 'not there');
    await one.on('get_preview', { preview: 'none' }, 'not there');
    await one.on('undo_write', { write: 'none', dry_run: true }, 'not there');
    const made = await one.write('create_value', space('--space-c'));
    await one.on('undo_write', { write: made.preview, dry_run: true }, 'of a new value');
    const again = path.join(at, 'next/one');
    put(again, { 'index.html': '<p>' });
    await git(again, 'init', '-q', '-b', 'main');
    await commit(again);
    const two = await linkFolder('one again', again);
    const { preview } = await one.on<Preview>('create_value', {
      ...space('--space-d'),
      dry_run: true,
    });
    await two.on('get_preview', { preview }, 'of another project');
    put(one.root, { 'design-system.map.json': '[]' });
    await call('list_projects', {}, 'a map that is a list');
    put(one.root, {
      'design-system.map.json': '{ "tokens": { "src/empty.css": "." } }',
      'src/empty.css': '.a { gap: 0 }\n',
    });
    await one.on('create_value', { ...space('--space-e'), dry_run: true }, 'no :root');
  };

  /** Whether the server can be reached at another address than its own: the one this PC has in its network, where
      another PC would ask, and two more that are only this PC's. */
  const elsewhere = async (): Promise<void> => {
    const address = Object.values(os.networkInterfaces())
      .flat()
      .find((one) => one && !one.internal && one.family === 'IPv4')?.address;
    const open = (host: string, port: number): Promise<string> =>
      new Promise((done) => {
        const asked = net.connect({ host, port, timeout: 3000 });
        const say = (what: string) => () => (asked.destroy(), done(what));
        asked.on('connect', say('open')).on('timeout', say('closed')).on('error', say('closed'));
      });
    for (const [what, host] of [
      ['from another PC', address],
      ['at another address of this PC', '127.0.0.2'],
      ['at the newer address of this PC', '::1'],
    ] as const)
      if (host) await both('the address', what, ({ port }) => open(host, port));
  };

  /** What the event stream tells of a write, and of a file changed outside the program. */
  const events = async (): Promise<void> => {
    const ours = (await hear(own.port))!;
    const { root, write } = await link('heard', WHOLE);
    record('the events', 'a linking', true, await ours.next(1));
    await write('update_value', { changes: [{ name: '--color-ink', value: '#010203' }] });
    record('the events', 'a write', true, await ours.next(3));
    const theirs = other && (await hear(other.port));
    // the stream's own first line; by then it has had its first look, which the next is held against
    if (theirs) await theirs.next(1);
    else if (other) lacks.set('the events', 1);
    const next = (server: Server) => (server === own ? ours : theirs!).next(1);
    put(root, { 'src/tokens/tokens.css': WHOLE['src/tokens/tokens.css']! });
    await both('the events', 'a file changed outside', next);
    put(root, { 'src/components/note/Note.tsx': 'export const Note = () => null;\n' });
    await both('the events', 'a part changed outside', next);
    await git(root, 'switch', '-q', '-c', 'side');
    await both('the events', 'another branch', next);
    ours.stop();
    theirs?.stop();
  };

  /** What is written in odd forms, and what is wrong in one way after another. */
  const odd = async (): Promise<void> => {
    const files = Object.entries(ODD);
    const strange = await link('odd', Object.fromEntries(files));
    const { code } = await strange.look('as it comes');
    await strange.write('create_values_from_code', { values: chosen(code.values) });
    await strange.look('with values');
    const { root, on } = await link('whole', WHOLE);
    await on('get_project');
    for (const [what, files, name, input] of WRONG) {
      for (const [file, content] of Object.entries(files))
        if (content === null) fs.rmSync(path.join(root, file));
        else put(root, { [file]: content });
      const { preview } = await on<{ preview?: string }>(name, input, what);
      if (preview) {
        const shown = await on<PreviewPage>('get_preview', { preview }, what);
        const first = shown.files?.[0]?.path;
        if (first) await on('get_preview', { preview, path: first }, what + ', its first file');
      }
      for (const file of Object.keys(files))
        if (WHOLE[file] === undefined) fs.rmSync(path.join(root, file), { force: true });
        else put(root, { [file]: WHOLE[file] });
    }
    await events();
    await standing();
    await unusual();
    await elsewhere();
    const pair = await link('at once', {
      ...WHOLE,
      '.mcp.json': '{\r\n  "n": 1.0,\r\n  "mcpServers": {}\r\n}\r\n',
    });
    await pair.write('connect_ai', {});
    const { project } = pair;
    const asked = [];
    for (const [name, value] of [
      ['--color-ink', '#010203'],
      ['--space-m', '20px'],
    ]) {
      const input = { project, changes: [{ name, value }] };
      const { answer } = await operate(own, way, 'update_value', { ...input, dry_run: true });
      asked.push({ ...input, preview: (answer as Preview).preview, line: `${name}: ${value};` });
    }
    const came = await Promise.all(
      asked.map(({ line: _, ...input }) => operate(own, way, 'update_value', input)),
    );
    // either may come first; of each, whether it was written is told by its answer, by the activity and by the file
    const { answer } = await operate(own, way, 'list_activity', { project });
    const css = fs.readFileSync(path.join(pair.root, 'src/tokens/tokens.css'), 'utf8');
    const ends = asked.map(({ preview, line }, i) => ({
      good: came[i]!.good,
      state: (answer as ActivityEntry[]).find(({ id }) => id === preview)?.state,
      in_file: css.includes(line),
    }));
    if (ends[1]!.good && !ends[0]!.good) {
      turned = asked.map(({ preview }) => preview);
      ends.reverse();
    }
    record('two at once', 'of one file', true, ends);
    const several = path.join(at, 'several');
    put(several, { 'web/index.html': '<p>', 'admin/index.html': '<p>' });
    await call('create_project', { path: several }, 'no repository');
    await git(several, 'init', '-q', '-b', 'main');
    await call('create_project', { path: several }, 'nothing committed');
    await call('delete_project', { project: 'several' }, 'nothing committed');
    await commit(several);
    for (const [what, structure, folder, part] of LINKS) {
      if (structure === null) fs.rmSync(path.join(several, 'structure.json'), { force: true });
      else put(several, { 'structure.json': structure });
      const linked = path.join(several, folder);
      await call('create_project', { path: linked, ...(part && { part }) }, what);
    }
    await call('list_projects', {}, 'of one repository');
    const gone = await link('gone', { 'index.html': '<p style="color: red">' });
    fs.rmSync(gone.root, { recursive: true, maxRetries: 20, retryDelay: 100 });
    for (const name of ['get_project', 'list_values', 'list_code_values'] as const)
      await gone.on(name, {}, 'its folder is gone');
    await call('list_projects', {}, 'one is gone');
  };

  /** A second start at the port that is taken: with a window the page alone is served and says so, without one it ends. */
  const secondStart = async (asset: string): Promise<void> => {
    const second = await start(server, path.join(at, 'second'), own.port);
    const port = Number(/:(\d+) /.exec(second.told)?.[1]);
    const said = [];
    for (const to of [asset, API_PATH + '/ai_access', API_PATH + '/list_projects', MCP_PATH])
      said.push(await say(port, ['', 'GET', to]));
    const ended = await second.end();
    record('a second start', 'with a window', true, {
      told: second.told.replaceAll(String(port), '<its port>'),
      said,
      ...ended,
    });
    const alone = await start(server, path.join(at, 'second'), own.port, false);
    record('a second start', 'without one', true, { told: alone.told, ...(await alone.end()) });
  };

  try {
    for (const one of [own, other])
      if (one?.told === '')
        throw new Error(`a server gave no address: ${(await one.end()).errors}`);
    const presets = await operate(own, way, 'list_presets', {});
    if (!presets.good) throw new Error(`no presets: ${JSON.stringify(presets.answer)}`);
    version = (presets.answer as PresetDetails[])[0]!.version;
    const name = from ? 'given' : 'made';
    if (part === 'the forms') {
      record('the start', 'what it prints', true, own.told);
      await call('list_projects', {}, 'none');
      await call('list_presets', {});
      await call('get_preset', { preset: 'none' }, 'none');
      // what is not of the form the operation takes
      for (const { name } of operations)
        for (const [i, input] of [
          { nothing: 1 },
          { project: 5, preset: 5, path: 5 },
          { project: 'none', preset: 'none', path: path.join(at, 'none'), dry_run: 'yes' },
          { project: 'none' },
        ].entries())
          await call(name, input, `not as it takes it, ${i + 1}`);
      if (way === 'api') {
        const { text } = await own.send('/');
        const asset = /"(\/assets\/[^"]+\.js)"/.exec(text)![1]!;
        await overTheWire('the address', wire.address);
        await overTheWire('the page', wire.page(asset));
        await both('the page', 'on one connection', ({ port }) => onOneConnection(port));
        await secondStart(asset);
      } else {
        await overTheWire('the older MCP', wire.older);
        await overTheWire('the newer MCP', wire.newer);
      }
    } else if (part === 'from the code') {
      await fromCode(name, from);
      if (!from) {
        await call('create_design_system', { project: name, dry_run: true }, 'a full one');
        await call('get_ai_connection', {});
        await call('list_projects', {});
        await call('delete_project', { project: name });
        await call('list_projects', {}, 'none again');
      }
    } else if (part === 'from the preset') await fromPreset(name + '-with-preset', from);
    else await odd();
    // the same time gives entries no order
    await call('list_activity', {}, part);

    const list = 'projects.json';
    if (fs.existsSync(path.join(own.settings, list))) {
      record(
        'the list of projects',
        part,
        true,
        fs.readFileSync(path.join(own.settings, list), 'utf8'),
      );
      if (other && !lacks.has('create_project') && !lacks.has('delete_project')) {
        const theirs = fs.readFileSync(path.join(other.settings, list), 'utf8');
        twins[0].push(steps.at(-1)!);
        twins[1].push(step('the list of projects', part, true, theirs));
      }
    }
  } finally {
    for (const one of [own, other]) {
      const { errors, code } = (await one?.end()) ?? {};
      if (errors) console.error(errors);
      if (one === own) record('the end', part, true, code);
      else if (one) {
        twins[0].push(steps.at(-1)!);
        twins[1].push(step('the end', part, true, code, one));
      }
    }
  }
  return { steps, beside: twins, lacks };
}
