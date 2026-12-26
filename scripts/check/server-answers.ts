// Every operation of the program's server, asked both ways in: the API the screens use and the tools an agent uses
// (ADR-004). On two copies of the same project the two have to give the same answers, refuse the same and write the same
// files. With another server named, each way in is also held against that one's, word for word and byte for byte.
//   node scripts/check/server-answers.ts [--server <a server>] [--against <another>] [--project <git folder>] [--older <version>]
// A server is an executable or its main.ts; without --server it is this tree's. Two servers have to bring the same preset.
// --older is the version of the preset a project is put back to before it is brought up to date.
// It asks on copies in a temporary folder, each server at a port and with a settings folder of its own.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  API_PATH,
  MCP_PATH,
  type ApiErrorBody,
  type CodePart,
  type CodeValue,
  type OperationName,
  type Part,
  type PresetDetails,
  type Preview,
  type PreviewPage,
  type ProjectDetails,
  type Value,
} from '../../contracts/operations.ts';
import { operations } from '../../server/src/operations/index.ts';
import { forAgent } from '../../server/src/write/summary.ts';
import { ROOT } from './edge.ts';
import { turn } from './turn.ts';
import { checks } from './wait.ts';

const { values: given } = parseArgs({
  options: {
    server: { type: 'string', default: path.join(ROOT, 'server', 'src', 'main.ts') },
    against: { type: 'string' },
    project: { type: 'string' },
    older: { type: 'string', default: 'v0.16.0' },
  },
});
const { ok, end } = checks();
await turn();
const temp = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-answers-')),
);
const sha = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
const git = (folder: string, ...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', folder, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 },
  ).trim();
const put = (root: string, files: Record<string, string | Buffer>): void => {
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  }
};
const commit = (root: string): void => {
  git(root, '-c', 'core.autocrlf=false', 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'step');
};

/** A project without a design system, with what a person's code has in it: also what cannot be read. */
const MADE = {
  'package.json': '{ "dependencies": { "react": "19.0.0", "vite": "8.0.0" } }\n',
  'tsconfig.json':
    '{\n  // short names\n  "compilerOptions": { "paths": { "@/*": ["./src/*"] }, }\n}\n',
  '.gitignore': 'out/\n',
  '.mcp.json': '{ "mcpServers": { "other": { "type": "http", "url": "http://127.0.0.1:1/mcp" } } }',
  'index.html':
    '<!doctype html>\r\n<html>\r\n<head>\r\n  <style>\r\n    body { color: #1a2b3c; padding: 24px; }\r\n  </style>\r\n</head>\r\n<body style="font-size: 15px"></body>\r\n</html>\r\n',
  'about.html': '<html><head><title>a</title></head><body bgcolor="#d0664a"></body></html>',
  'src/site.css':
    '.a { color: #d0664a; background: #1a2b3c; font-size: 15px; padding: 24px 8px; }\n.b { color: #D0664B; gap: 8px; margin: -24px; }\n.c { color: rgb(208, 102, 74); border: 1px solid #1a2b3c; }\n',
  'src/App.tsx':
    "import { Card } from '@/Card';\nexport const App = () => <Card style={{ color: '#d0664a', padding: 24, fontSize: 15 }} />;\nexport default function Page() { return <App />; }\n",
  'src/Card.tsx':
    "import './site.css';\nexport function Card({ style }: { style: object }) {\n  const ink = '#1a2b3c';\n  return <svg fill={ink} style={style}><path stroke=\"#d0664a\" /></svg>;\n}\n",
  'src/broken.tsx': "export const Broken = () => <div style={{ color: '#d0664a' }>;\n",
  'src/latin.css': Buffer.from([0x2e, 0x61, 0x7b, 0x7d, 0xe9, 0x0a]),
  'public/dot.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]),
};

interface Step {
  /** The operation, or what else was asked of the server. */
  name: string;
  what: string;
  good: boolean;
  answer: unknown;
}
type Way = 'api' | 'mcp';

/** Starts a server, asks it everything one way in, and gives what it said. */
async function ask(server: string, way: Way, folder: string): Promise<Step[]> {
  const at = path.join(temp, folder);
  fs.mkdirSync(at);
  const port = await new Promise<number>((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => done(port));
    });
  });
  const source = /\.[cm]?[jt]s$/.test(server);
  const running = spawn(
    source ? process.execPath : server,
    [...(source ? [server] : []), '--with-parent'],
    {
      env: {
        ...process.env,
        DESIGN_SYSTEM_PORT: String(port),
        DESIGN_SYSTEM_DATA: path.join(at, 'settings'),
        DESIGN_SYSTEM_HOME: path.join(at, 'home'),
      },
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  );
  const ended = new Promise((done) => running.once('exit', done));
  const steps: Step[] = [];
  let version = '';
  /** What differs from run to run and says nothing: where the copy lies, times, ids and the preset's commit. */
  const tidy = (text: string): string => {
    for (const root of [JSON.stringify(at).slice(1, -1), at, at.replaceAll('\\', '/')])
      text = text.replaceAll(root, '<folder>');
    if (version) text = text.replaceAll(version, '<version>');
    // the port only as an address or a port: the same number may be a file's size
    return text
      .replaceAll(new RegExp(`(?<=127\\.0\\.0\\.1:)${port}\\b`, 'g'), '<port>')
      .replaceAll(new RegExp(`(?<=port\\\\*":)${port}\\b`, 'g'), '0')
      .replace(/\b[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\b/g, '<id>')
      .replace(/\b\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>');
  };
  const record = (name: string, what: string, good: boolean, answer: unknown): void =>
    void steps.push({
      name,
      what,
      good,
      answer: JSON.parse(tidy(JSON.stringify(answer ?? null))) as unknown,
    });
  const send = async (to: string, body?: string, headers: Record<string, string> = {}) => {
    const answer = await fetch(`http://127.0.0.1:${port}${to}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        connection: 'close', // the server ends one that rests while files are copied here
        ...headers,
      },
      body,
    });
    return { status: answer.status, text: await answer.text() };
  };
  const rpc = async (method: string, params: object): Promise<any> => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
    const { text } = await send(MCP_PATH, body);
    return JSON.parse(/^data: (.*)$/m.exec(text)?.[1] ?? text);
  };
  /** Asks for an operation and records the answer. `what` tells one asking from another. */
  const call = async <T>(name: OperationName, input: object, what = ''): Promise<T> => {
    let good: boolean;
    let answer: unknown;
    if (way === 'api') {
      const { status, text } = await send(`${API_PATH}/${name}`, JSON.stringify(input));
      good = status === 200;
      answer = JSON.parse(text);
      record(name, what, good, good ? answer : { ...(answer as object), status });
    } else {
      const { result } = await rpc('tools/call', { name, arguments: input });
      const { text } = result.content[0];
      good = !result.isError;
      // input of the wrong form is refused by the MCP kit, in a sentence
      answer = good || text.startsWith('{') ? JSON.parse(text) : { sentence: text };
      record(name, what, good, answer);
    }
    return answer as T;
  };
  /** Every file of a project but git's own, by what it holds. */
  const files = (root: string, what: string): void => {
    const held = fs
      .readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((one) => one.isFile())
      .map((one) => path.relative(root, path.join(one.parentPath, one.name)).replaceAll('\\', '/'))
      .filter((file) => !/^(\.git|node_modules)\//.test(file))
      .sort()
      .map((file) => {
        const bytes = fs.readFileSync(path.join(root, file));
        return [file, sha(file === 'design-system.json' ? tidy(bytes.toString()) : bytes)];
      });
    record('the files', what, true, Object.fromEntries(held));
  };

  const link = async (name: string, from?: string) => {
    const root = path.join(at, name);
    if (from) git(temp, 'clone', '-q', '-c', 'core.autocrlf=false', from, root);
    else {
      put(root, MADE);
      git(root, 'init', '-q', '-b', 'main');
      commit(root);
    }
    const project = (await call<{ id: string }>('create_project', { path: root }, name)).id;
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

  /** What a person does with a project whose colours and sizes stand in its code. */
  const fromCode = async (name: string, from?: string): Promise<void> => {
    const { root, project, on, write, undo, look } = await link(name, from);
    await call('create_project', { path: root }, 'a linked one');
    const before = await look('as it comes');
    if (!before.design_system) {
      await on('create_value', { name: '--color-a', value: '#fff', group: 'color', dry_run: true });
      await on('create_part', { preset: 'office', part: 'button', dry_run: true });
    }
    const kinds = ['color', 'type', 'space'] as const;
    const values = kinds.flatMap((kind) =>
      before.code.values
        .filter((one) => one.kind === kind && !one.in_script)
        .filter((one, i, all) => all.findIndex(({ name }) => name === one.name) === i)
        .slice(0, 3)
        .map(({ value, name, near }) => ({
          ...{ kind, value, name, group: kind },
          ...(near && { merge: near.map((one) => one.value) }),
        })),
    );
    const out = before.code.values[0]?.where[0]?.replace(/:\d+$/, '');
    const taken = await write('create_values_from_code', { values });
    await undo(taken);
    await write('create_values_from_code', { values, leave_out: [out] }, 'one file left out');
    await write('create_values_from_code', { values }, 'names that are there');
    commit(root);

    const { declared } = await look('with values');
    const [first, second] = declared;
    if (!first || !second) throw new Error(`${name}: no values came from the code`);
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
    commit(root);

    const { offers } = await call<PresetDetails>('get_preset', { preset: 'office' });
    for (const { id } of offers.filter((_, i) => i % 40 === 0))
      await on('create_part', { preset: 'office', part: id, dry_run: true }, id);
    for (const part of ['modal', 'button', 'button', 'none'])
      await write('create_part', { preset: 'office', part }, part);
    commit(root);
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
    commit(root);
    // each file of the preset as an earlier version had it
    const file = path.join(root, 'design-system.json');
    const record = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      source: { commit: string };
      files: Record<string, { from: string; sha256: string }>;
    };
    for (const [to, one] of Object.entries(record.files)) {
      const old = path.join(temp, 'older', one.from);
      if (fs.existsSync(old)) {
        fs.copyFileSync(old, path.join(root, to));
        one.sha256 = sha(fs.readFileSync(old));
      } else {
        fs.rmSync(path.join(root, to));
        delete record.files[to];
      }
    }
    record.source.commit = git(ROOT, 'rev-parse', `${given.older}^{commit}`);
    fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
    // what the project made of it: a value, a part, one file taken out
    const parts = Object.keys(record.files).filter((to) => to.startsWith('src/components/'));
    const sheet = Object.keys(record.files).find((to) => to.endsWith('tokens.raw.css'))!;
    const text = fs.readFileSync(path.join(root, sheet), 'utf8');
    put(root, { [sheet]: text.replace(/(--raw-light-accent: )#[0-9a-f]+/i, '$1#123456') });
    fs.appendFileSync(path.join(root, parts[0]!), '\n/* ours */\n');
    fs.rmSync(path.join(root, parts.at(-1)!));
    commit(root);
    await look('at an earlier version');
    await on('create_part', { preset: 'office', part: 'person', dry_run: true }, 'a newer part');
    const brought = await write('update_design_system', { preset: 'office' });
    await look('brought up to date');
    await undo(brought);
    await write('update_design_system', { preset: 'office' }, 'again');
    await look('at the end');
  };

  try {
    await Promise.race([
      new Promise((done) => running.stdout.once('data', done)),
      ended.then(() => {
        throw new Error(`${server} ended before it was asked`);
      }),
    ]);
    await call('list_projects', {}, 'none');
    const presets = await call<PresetDetails[]>('list_presets', {});
    version = presets[0]!.version;
    steps.pop(); // said before the version was known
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

    const all = [undefined, ...(given.project ? [path.resolve(given.project)] : [])];
    for (const [i, from] of all.entries()) {
      const name = from ? 'given' : 'made';
      await fromCode(name, from);
      await fromPreset(name + '-with-preset', from);
      if (i === 0) {
        await call('create_design_system', { project: 'made', dry_run: true }, 'empty');
        await call('get_ai_connection', {});
        await call('list_projects', {});
      }
    }
    // the same time gives entries no order
    const last = await call<unknown[]>('list_activity', {}, 'all');
    if (!last.length) throw new Error('nothing was written down');
    await call('delete_project', { project: 'made' });
    await call('list_projects', {}, 'one less');

    // what is asked of the address and is no operation
    if (way === 'api') {
      const at = '/pages/made-with-preset/none/now/';
      for (const [to, body, headers] of [
        ['/none', '{}'],
        ['/list_projects', undefined],
        ['/list_projects', '{'],
        ['/list_projects', '{}', { 'content-type': 'text/plain' }],
        ['/list_projects', '{}', { origin: 'https://example.com' }],
        ['/ai_access', undefined],
        [at + 'index.html', undefined],
        [at + 'none.html', undefined],
        [at + '..%2Fsettings%2Fprojects.json', undefined],
      ] as [string, string | undefined, Record<string, string>?][])
        record(
          'the address',
          `${to} ${body ?? ''}`,
          true,
          await send(API_PATH + to, body, headers),
        );
    } else
      for (const [method, params] of [
        ['tools/list', {}],
        ['tools/call', { name: 'none', arguments: {} }],
        ['none', {}],
      ] as const)
        record('the kit', method, true, await rpc(method, params));
  } finally {
    running.stdin.end();
    await ended;
  }
  return steps;
}

/** Entries written down in the same millisecond come in either order. */
const unordered = ({ name, good, answer }: Step): unknown =>
  name === 'list_activity' && good
    ? (answer as unknown[]).map((one) => JSON.stringify(one)).sort()
    : answer;
/** Where two answers part, and what each says there. */
function parting(a: unknown, b: unknown, at = ''): string | null {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const found = parting((a as any)[key], (b as any)[key], `${at}.${key}`);
      if (found) return found;
    }
    return JSON.stringify(a) === JSON.stringify(b) ? null : `${at}: in another order`;
  }
  const said = (one: unknown): string => String(JSON.stringify(one)).slice(0, 160);
  return a === b ? null : `${at}: ${said(a)} and ${said(b)}`;
}
async function hold(title: string, a: Step[], b: Step[]): Promise<void> {
  for (const name of new Set([...a, ...b].map((step) => step.name))) {
    const [one, other] = [a, b].map((steps) => steps.filter((step) => step.name === name));
    const wrong = one!.flatMap((step, i): string[] => {
      const twin = other![i];
      if (step.what !== twin?.what) return [`${step.what}: not asked of both`];
      const found = parting(unordered(step), unordered(twin));
      return found ? [`${step.what}: ${found}`] : [];
    });
    for (const line of wrong.slice(0, 5)) console.log(`     ${line}`);
    await ok(
      !wrong.length && one!.length === other!.length,
      `${title}, ${name}: ${one!.length} the same`,
    );
  }
}
/** An answer of the API as the tools give it: a change is told shorter, and the kit words what has not the right form. */
const asAgent = (step: Step): Step => {
  const operation = operations.find(({ name }) => name === step.name);
  if (step.good && operation) {
    const text = JSON.stringify(forAgent(operation, step.answer));
    return {
      ...step,
      answer: JSON.parse(text.replaceAll('"source":"screen"', '"source":"agent"')),
    };
  }
  if (step.good) return step;
  const { status: _, ...body } = step.answer as ApiErrorBody & { status: number };
  return { ...step, answer: body.code === 'invalid_input' ? body.code : body };
};
const loose = (step: Step): Step =>
  !step.good &&
  ((step.answer as any).sentence !== undefined || (step.answer as any).code === 'invalid_input')
    ? { ...step, answer: 'invalid_input' }
    : step;

try {
  const older = path.join(temp, 'older');
  fs.mkdirSync(older);
  git(
    ROOT,
    'archive',
    '--format=tar',
    '-o',
    path.join(temp, 'older.tar'),
    given.older,
    'src',
    'public',
  );
  execFileSync('tar', ['-xf', 'older.tar', '-C', 'older'], { cwd: temp });
  const against = given.against && path.resolve(given.against);
  const server = path.resolve(given.server);
  const asked = await Promise.allSettled([
    ask(server, 'api', 'a'),
    ask(server, 'mcp', 'b'),
    ...(against ? [ask(against, 'api', 'c'), ask(against, 'mcp', 'd')] : []),
  ]);
  for (const one of asked) if (one.status === 'rejected') throw one.reason;
  const [api, mcp, apiThen, mcpThen] = asked.map((one) => (one as { value: Step[] }).value);
  for (const { name } of operations) {
    const asked = api!.filter((step) => step.name === name);
    const both = asked.some(({ what }) => what.endsWith('first step'));
    await ok(
      asked.some(({ good, what }) => good && (!both || what.endsWith('second step'))) &&
        asked.some(({ good }) => !good),
      `${name} is asked for what it ${both ? 'writes' : 'gives'} and for what it refuses`,
    );
  }
  const shared = (steps: Step[]): Step[] =>
    steps.filter(({ name }) => !/^the (address|kit)$/.test(name));
  await hold('API and tools', shared(api!).map(asAgent), shared(mcp!).map(loose));
  if (apiThen && mcpThen) {
    await hold('API, the two servers', apiThen, api!);
    await hold('tools, the two servers', mcpThen, mcp!);
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
process.exit(end() ? 0 : 1);
