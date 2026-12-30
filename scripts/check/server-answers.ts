// Every operation of the program's server, asked both ways in: the API the screens use and the tools an agent uses
// (ADR-004). On two copies of the same project the two have to give the same answers, refuse the same and write the same
// files, all of it in the forms contracts/operations.ts gives; a change is told to an agent shorter (server-summary.ts).
// What it says is also held to what it said before, word for word: server-recorded.json holds what its address says to a
// request as it goes over the wire (server-wire.ts), and what it answers of a common project, of one whose code and
// values are written in odd forms, and of one with one thing wrong at a time (server-odd.ts). Not in it: what holds
// something of the preset, which changes with it, and the tools' answers that the API's already hold.
// The form of every answer and of every tool's input is held by the compiler (server-forms.ts). What an answer may
// differ in is replaced first (server-ask.ts, `tidy`: the folder, the port, ids, the preset's commit; a time by whether
// it is the right one). A server that gives no answer, or goes on after the program that started it, fails the run by
// name (`LATE`).
//   node scripts/check/server-answers.ts [--server <an executable>] [--project <git folder>] [--older <version>]
//     [--keep <folder>] [--record]
// Without --server it is the one Cargo built. A packed one finds the preset and the page beside itself, on macOS only in
// an app's own layout: the server in MacOS/, page/ and preset/ in Resources/ next to it. One that lies alone is given
// this tree's preset and a small page made here.
// --older is the version of the preset a project is put back to before it is brought up to date.
// --keep writes down all that was said, to be read: api.json and tools.json, each step with what was asked.
// --record is for a change of what the server says: it writes server-recorded.json anew, on Windows. Read what changed
// in it before it is committed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { ApiErrorBody } from '../../contracts/operations.ts';
import { BUILT } from '../program/rust-server.ts';
import { ROOT } from './edge.ts';
import { ask, git, operations, type PartOf, type Step, type Way } from './server-ask.ts';
import { faultsOf, type Formed, type Tool } from './server-forms.ts';
import { forAgent } from './server-summary.ts';
import type { Said } from './server-wire.ts';
import { turn } from './turn.ts';
import { checks } from './wait.ts';

const { values: given } = parseArgs({
  options: {
    server: { type: 'string', default: BUILT },
    project: { type: 'string' },
    older: { type: 'string', default: 'v0.16.0' },
    keep: { type: 'string' },
    record: { type: 'boolean', default: false },
  },
});
const { ok, end } = checks();
await turn();
const FOLDER = path.join(os.tmpdir(), 'design-system-answers-');
// a run whose Node died (issue #300) leaves its folder, some 35 MB or more; none of an hour ago still runs
for (const left of fs.globSync(FOLDER.replaceAll('\\', '/') + '*'))
  try {
    if (Date.now() - fs.statSync(left).mtimeMs > 60 * 60_000)
      fs.rmSync(left, { recursive: true, force: true });
  } catch {
    /* another program holds it: the next run tries again */
  }
const temp = fs.realpathSync.native(fs.mkdtempSync(FOLDER));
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
    for (const line of wrong.slice(0, 10)) console.log(`     ${line}`);
    if (wrong.length > 10) console.log(`     and ${wrong.length - 10} more`);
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

/** What the server said before. */
const RECORDED = path.join(import.meta.dirname, 'server-recorded.json');
const TOOLS = JSON.stringify(
  JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'tools.json'), 'utf8')),
);
/** An answer as it is written down: the tools by the file that names them, a very long one by its hash (`--keep` has it
    whole). */
function told(answer: unknown): unknown {
  const text = JSON.stringify(answer).replace(JSON.stringify(TOOLS).slice(1, -1), '<tools.json>');
  const sha256 = createHash('sha256').update(text).digest('hex');
  return text.length > 20_000 ? { length: text.length, sha256 } : JSON.parse(text);
}

/** The type the contract gives an answer. */
const formed =
  (way: Way) =>
  ({ name, what, good, answer }: Step): Formed[] => {
    if (what === 'the access') return [['C.AiAccess', JSON.parse((answer as Said).body)]];
    const operation = operations.find((one) => one.name === name);
    // the kit's own sentence has no form
    if (!operation || (answer as { sentence?: string } | null)?.sentence) return [];
    if (!good) return [[way === 'api' ? 'Refused' : 'C.ApiErrorBody', answer]];
    const short = way === 'mcp' ? 'Summary' : '';
    if (operation.writes)
      return [[`C.${'preview' in (answer as object) ? 'Preview' : 'Written'}${short}`, answer]];
    if (short && name === 'get_preview') return [['C.PreviewPageText', answer]];
    if (short && name === 'list_activity') return [['C.ActivitySummary[]', answer]];
    return [[`Answer<'${name}'>`, answer]];
  };
/** The tools as the server lists them. */
function toolsOf(steps: Step[]): Tool[] {
  const listed = steps.find(({ name, what }) => name === 'the older MCP' && what === 'the tools');
  const [, event] = /^data: (.*)$/m.exec((listed!.answer as Said).body)!;
  return JSON.parse(event!).result.tools as Tool[];
}

try {
  const older = {
    folder: path.join(temp, 'older'),
    commit: await git(ROOT, 'rev-parse', `${given.older}^{commit}`),
  };
  fs.mkdirSync(older.folder);
  await git(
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
  const server = path.resolve(given.server);
  const parts: [PartOf, string?][] = [
    ['the forms'],
    ['from the code'],
    ['from the preset'],
    ['odd ones'],
  ];
  if (given.project) {
    const project = path.resolve(given.project);
    parts.push(['from the code', project], ['from the preset', project]);
  }
  /** Every part, one way in; the parts are asked at the same time. */
  const askAll = async (way: Way, folder: string): Promise<Step[]> => {
    const asked = await Promise.allSettled(
      parts.map(([part, from], i) =>
        ask(path.join(temp, folder + i), { server, way, part, from, older }),
      ),
    );
    for (const one of asked) if (one.status === 'rejected') throw one.reason;
    return asked.flatMap((one) => (one as { value: Step[] }).value);
  };
  const [api, mcp] = await Promise.all([askAll('api', 'a'), askAll('mcp', 'm')]);
  if (given.keep) {
    fs.mkdirSync(given.keep, { recursive: true });
    for (const [name, steps] of Object.entries({ api, tools: mcp }))
      fs.writeFileSync(path.join(given.keep, `${name}.json`), JSON.stringify(steps, null, 2));
  }
  for (const { name } of operations) {
    const asked = api.filter((step) => step.name === name);
    const both = asked.some(({ what }) => what.endsWith('first step'));
    await ok(
      asked.some(({ good, what }) => good && (!both || what.endsWith('second step'))) &&
        asked.some(({ good }) => !good),
      `${name} is asked for what it ${both ? 'writes' : 'gives'} and for what it refuses`,
    );
  }
  const faults = faultsOf(
    path.join(temp, 'forms'),
    [...api.flatMap(formed('api')), ...mcp.flatMap(formed('mcp'))],
    toolsOf(mcp),
  );
  for (const line of faults.slice(0, 10)) console.log(`     ${line}`);
  await ok(
    !faults.length,
    'every answer, and what every tool takes, is of the form the contract gives',
  );
  const late = [...api, ...mcp].filter(({ answer }) =>
    /<(a wrong time|not ten minutes on)|, after an older>/.test(JSON.stringify(answer)),
  );
  for (const { name, what } of late.slice(0, 10)) console.log(`     ${name}, ${what}`);
  await ok(!late.length, 'every time is the right one');
  const one = [
    { good: true, state: 'written', in_file: true },
    { good: false, state: 'stale', in_file: false },
  ];
  const pairs = [...api, ...mcp].filter(({ name }) => name === 'two at once');
  await ok(
    pairs.length === 2 && pairs.every(({ answer }) => !parting(answer, one)),
    `of two writes of one file sent at once, one is written: ${pairs.map(({ answer }) => JSON.stringify(answer)).join()}`,
  );
  const isShared = (name: string): boolean =>
    name === 'the files' || operations.some((one) => one.name === name);
  const shared = (steps: Step[]): Step[] => steps.filter(({ name }) => isShared(name));
  await hold('API and tools', shared(api).map(asAgent), shared(mcp).map(loose));
  /** Each a line of its own, so that a change of the file shows what was asked. */
  const written = (steps: Step[]) =>
    steps.map(({ name, what, good, answer }) => [name, what, good, told(answer)]);
  const now = {
    api: written(api.filter((step) => !step.preset)),
    tools: written(mcp.filter(({ name, answer }) => !isShared(name) || (answer as any)?.sentence)),
  };
  if (given.record) {
    const rows = Object.entries(now).map(
      ([way, steps]) => `"${way}": [\n${steps.map((step) => JSON.stringify(step)).join(',\n')}\n]`,
    );
    fs.writeFileSync(RECORDED, `{\n${rows.join(',\n')}\n}\n`);
  }
  if (!given.project) {
    const before = JSON.parse(fs.readFileSync(RECORDED, 'utf8')) as typeof now;
    for (const way of ['api', 'tools'] as const) {
      const [a, b] = [before[way], now[way]].map((rows) =>
        rows.map(([name, what, good, answer]) => ({ name, what, good, answer }) as Step),
      );
      await hold(`${way} as it was`, a!, b!);
    }
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
process.exit(end() ? 0 : 1);
