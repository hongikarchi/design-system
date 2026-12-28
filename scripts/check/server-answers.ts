// Every operation of the program's server, asked both ways in: the API the screens use and the tools an agent uses
// (ADR-004). On two copies of the same project the two have to give the same answers, refuse the same and write the same
// files, all of it in the forms contracts/operations.ts gives. With another server named, each way in is also held
// against that one's, word for word and byte for byte, and so is what its address says to a request as it goes over the
// wire (server-wire.ts). How a server in another language is made by it: docs/rust-server.md.
// The projects are a common one, one whose code and values are written in odd forms, and one with one thing wrong
// at a time (server-odd.ts). They refuse in the same words; the form of every answer and of every tool's input is
// held by the compiler (server-forms.ts). What an answer may differ in is replaced first (server-ask.ts, `tidy`:
// the folder, the port, ids, the preset's commit; a time by whether it is the right one). A server that gives no
// answer, or goes on after the program that started it, fails the run by name (`LATE`).
//   node scripts/check/server-answers.ts [--server <a server>] [--against <another>] [--beside <one not finished>]
//     [--project <git folder>] [--older <version>] [--record <folder>]
// A server is an executable or its main.ts; without --server it is this tree's. Two servers have to bring the same preset
// and the same page. A packed one finds both beside itself, on macOS only in an app's own layout: the server in MacOS/,
// page/ and preset/ in Resources/ next to it. One that lies alone, or a main.ts, is given this tree's preset and a small
// page made here.
// --beside is for a server that is still being made: it is asked on the same folders whatever writes nothing there, and
// may say `not_there` of an operation it does not have yet. What it lacks is counted, and no fault.
// --older is the version of the preset a project is put back to before it is brought up to date.
// --record keeps what the first server said, to be read: api.json and tools.json, each step with what was asked.
// It asks on copies in a temporary folder, each server at a port and with a settings folder of its own.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { ApiErrorBody } from '../../contracts/operations.ts';
import { operations } from '../../server/src/operations/index.ts';
import { forAgent } from '../../server/src/write/summary.ts';
import { ROOT } from './edge.ts';
import { ask, git, type Asked, type PartOf, type Step, type Way } from './server-ask.ts';
import { faultsOf, type Formed, type Tool } from './server-forms.ts';
import type { Said } from './server-wire.ts';
import { turn } from './turn.ts';
import { checks } from './wait.ts';

const { values: given } = parseArgs({
  options: {
    server: { type: 'string', default: path.join(ROOT, 'server', 'src', 'main.ts') },
    against: { type: 'string' },
    beside: { type: 'string' },
    project: { type: 'string' },
    older: { type: 'string', default: 'v0.16.0' },
    record: { type: 'string' },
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
  const against = given.against && path.resolve(given.against);
  const server = path.resolve(given.server);
  const beside = given.beside && path.resolve(given.beside);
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
  const askAll = async (server: string, way: Way, folder: string, beside?: string) => {
    const asked = await Promise.allSettled(
      parts.map(([part, from], i) =>
        ask(path.join(temp, folder + i), { server, way, part, from, beside, older }),
      ),
    );
    for (const one of asked) if (one.status === 'rejected') throw one.reason;
    const all = asked.map((one) => (one as { value: Asked }).value);
    const lacks = new Map<string, number>();
    for (const one of all)
      for (const [name, times] of one.lacks) lacks.set(name, (lacks.get(name) ?? 0) + times);
    return {
      steps: all.flatMap(({ steps }) => steps),
      beside: [0, 1].map((i) => all.flatMap(({ beside }) => beside[i]!)) as Asked['beside'],
      lacks,
    };
  };
  const both = (server: string, folder: string, beside?: string) =>
    Promise.all([
      askAll(server, 'api', folder + 'a', beside),
      askAll(server, 'mcp', folder + 'm', beside),
    ]);
  const all = await both(server, 'one-', beside);
  const [api, mcp] = all.map(({ steps }) => steps);
  if (given.record) {
    fs.mkdirSync(given.record, { recursive: true });
    for (const [name, steps] of Object.entries({ api, tools: mcp }))
      fs.writeFileSync(path.join(given.record, `${name}.json`), JSON.stringify(steps, null, 2));
  }
  // after the first and not beside it: twice as many servers at once would only wait for each other
  const [apiThen, mcpThen] = against ? (await both(against, 'two-')).map(({ steps }) => steps) : [];
  for (const { name } of operations) {
    const asked = api!.filter((step) => step.name === name);
    const both = asked.some(({ what }) => what.endsWith('first step'));
    await ok(
      asked.some(({ good, what }) => good && (!both || what.endsWith('second step'))) &&
        asked.some(({ good }) => !good),
      `${name} is asked for what it ${both ? 'writes' : 'gives'} and for what it refuses`,
    );
  }
  const faults = faultsOf(
    path.join(temp, 'forms'),
    [...api!.flatMap(formed('api')), ...mcp!.flatMap(formed('mcp'))],
    toolsOf(mcp!),
  );
  for (const line of faults.slice(0, 10)) console.log(`     ${line}`);
  await ok(
    !faults.length,
    'every answer, and what every tool takes, is of the form the contract gives',
  );
  const late = [...api!, ...mcp!].filter(({ answer }) =>
    /<(a wrong time|not ten minutes on)|, after an older>/.test(JSON.stringify(answer)),
  );
  for (const { name, what } of late.slice(0, 10)) console.log(`     ${name}, ${what}`);
  await ok(!late.length, 'every time is the right one');
  const one = [
    { good: true, state: 'written', in_file: true },
    { good: false, state: 'stale', in_file: false },
  ];
  const pairs = [...api!, ...mcp!].filter(({ name }) => name === 'two at once');
  await ok(
    pairs.length === 2 && pairs.every(({ answer }) => !parting(answer, one)),
    `of two writes of one file sent at once, one is written: ${pairs.map(({ answer }) => JSON.stringify(answer)).join()}`,
  );
  const shared = (steps: Step[]): Step[] =>
    steps.filter(({ name }) => name === 'the files' || operations.some((one) => one.name === name));
  await hold('API and tools', shared(api!).map(asAgent), shared(mcp!).map(loose));
  if (apiThen && mcpThen) {
    await hold('API, the two servers', apiThen, api!);
    await hold('tools, the two servers', mcpThen, mcp!);
  }
  if (beside)
    for (const [i, title] of ['API', 'tools'].entries()) {
      const { beside, lacks } = all[i]!;
      await hold(`${title}, the server beside`, ...beside);
      for (const [name, times] of lacks)
        console.log(`     ${title}, not there yet: ${name}, asked ${times} times`);
    }
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
process.exit(end() ? 0 : 1);
