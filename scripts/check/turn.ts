// One check run at a time on a PC, whichever worktree it starts from: the browser checks measure and wait, and a second
// run beside them makes both slow and lets waits run out (issue #254). edge.ts and served.ts ask for the turn, so every
// check that starts a browser has it; run-all.ts holds one for its whole run and its checks go in under it.
//
// The turn is a port of 127.0.0.1 held open. The system frees it when the process that holds it ends, however it ends,
// so a crashed run leaves nothing behind that could block the next one; a file could. Whoever finds the port held stays
// connected to the holder, is told who runs and its place in the line, and tries again when the connection drops.
// The line is kept in a thread of the run's own: a run that is busy in one long step (a spawnSync holds up the whole
// main thread) still answers, and is waited for (issue #448).
// A run that hangs gives its turn up by itself after its longest time (HOLD).
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { parentPort, Worker, workerData } from 'node:worker_threads';

const PORT = Number(process.env.DESIGN_SYSTEM_TURN_PORT) || 47189;
/** Set for what a run starts itself, to that run's process number: it goes in under the turn its parent holds, and
    ends with it. */
const UNDER = 'DESIGN_SYSTEM_TURN_HELD';
const NAME = 'design-system-checks';
const MINUTE = 60_000;
/** The longest a run keeps the turn: the whole set takes a few minutes, one check less than three. */
export const HOLD = { all: 40 * MINUTE, one: 15 * MINUTE };

interface Told {
  name: typeof NAME;
  /** What runs, and the worktree it runs in. */
  what: string;
  since: string;
  /** The asker's place in the line: 1 is next. */
  place: number;
}

const clock = (d: Date) => d.toTimeString().slice(0, 5);
/** Written at once: what a thread gives to console.error waits until the main one is free. */
const say = (text: string) => void fs.writeSync(2, `turn: ${text}\n`);
const late = (longest: number) =>
  say(`not done after ${longest / MINUTE} minutes; stopped, so that the next run can start`);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Holds the port; null when another process has it. */
function hold(what: string): Promise<net.Server | null> {
  const line: net.Socket[] = [];
  const since = clock(new Date());
  const tell = () =>
    line.forEach((s, i) =>
      s.write(JSON.stringify({ name: NAME, what, since, place: i + 1 } satisfies Told) + '\n'),
    );
  return new Promise((done, fail) => {
    const server = net.createServer((s) => {
      line.push(s);
      s.on('error', () => {});
      s.on('close', () => {
        line.splice(line.indexOf(s), 1);
        tell();
      });
      s.resume();
      tell();
    });
    server.on('error', (e: NodeJS.ErrnoException) =>
      e.code === 'EADDRINUSE' || e.code === 'EACCES' ? done(null) : fail(e),
    );
    server.listen({ port: PORT, host: '127.0.0.1', exclusive: true }, () => done(server));
  });
}

/** Connections cut before an answer: a few are runs that ended just then, one after the other is another program. */
let cut = 0;

/** Waits beside the holder until it lets go. Gives the last place it was told, or null when what holds the port is not
    a check run: it says nothing of the kind, or cannot be reached. */
function beside(): Promise<number | null> {
  return new Promise((done) => {
    let place: number | null = null;
    let text = '';
    let said = '';
    const s = net.connect(PORT, '127.0.0.1');
    /* a run answers at once; one of a worktree with an older turn.ts when the step that keeps it busy is over */
    const silent = setTimeout(() => s.destroy(), MINUTE);
    s.on('data', (d) => {
      text += d;
      const lines = text.split('\n');
      text = lines.pop()!;
      for (const l of lines) {
        let told: Told;
        try {
          told = JSON.parse(l) as Told;
        } catch {
          continue;
        }
        if (told.name !== NAME) continue;
        clearTimeout(silent);
        place = told.place;
        const now = `waiting for ${told.what}, running since ${told.since}${place > 1 ? `; ${place - 1} before this one in the line` : ''}`;
        if (now !== said) say(now);
        said = now;
      }
    });
    s.on('error', (e: NodeJS.ErrnoException) => {
      if (place !== null) return;
      /* it let go between the two tries, or ended before it had answered: next in line */
      if (e.code === 'ECONNREFUSED' || (e.code === 'ECONNRESET' && cut++ < 3)) place = 1;
    });
    s.on('close', () => {
      clearTimeout(silent);
      done(place);
    });
  });
}

/** On Windows a child outlives a parent that is killed: the rest of a stopped run would go on beside the next one. */
function endWith(parent: number): void {
  setInterval(() => {
    try {
      process.kill(parent, 0); // asks only whether it runs
    } catch {
      process.exit(1); // its browser and its server end with it
    }
  }, 1000).unref();
}

let mine: Promise<void> | undefined;

/** Comes back when this process may run. Asking again is free. */
export function turn(
  longest = HOLD.one,
  what = path.basename(process.argv[1] ?? 'check'),
): Promise<void> {
  return (mine ??= take(longest, what));
}

async function take(longest: number, what: string): Promise<void> {
  const parent = Number(process.env[UNDER]);
  if (parent) {
    if (parent !== process.pid) endWith(parent);
    return;
  }
  const named = `${what} in ${path.basename(process.cwd())}`;
  const thread = new Worker(new URL(import.meta.url), {
    workerData: { [UNDER]: [named, longest] },
    execArgv: [], // a thread does not start with the flags of a run given as text (node -e)
  });
  const [held] = (await once(thread, 'message')) as [boolean];
  thread.unref(); // a check that is done ends, and the thread and its port with it
  process.env[UNDER] = String(process.pid); // for what this process starts
  if (!held) return;
  setTimeout(() => {
    late(longest);
    process.exit(1);
  }, longest).unref();
}

/** The thread: waits in the line, tells the run that it may start and whether it has the turn, and keeps the port. */
async function keep(named: string, longest: number): Promise<void> {
  let waited = false;
  while (!(await hold(named))) {
    waited = true;
    const place = await beside();
    if (place === null) {
      say(`port ${PORT} is held by something that is not a check run; running without a turn`);
      parentPort!.postMessage(false);
      return;
    }
    /* the line keeps its order: the next one tries at once, the one after it a little later */
    await pause((place - 1) * 400);
  }
  if (waited) say('this run’s turn');
  parentPort!.postMessage(true);
  /* a run too busy to stop by itself; the others have had time to stop what they started */
  setTimeout(
    () => {
      late(longest);
      process.kill(process.pid, 'SIGKILL');
    },
    longest + Math.min(longest, MINUTE / 2),
  );
}

const line = (workerData as Record<string, [string, number]> | null)?.[UNDER];
if (line) await keep(...line);
