// node scripts/check/port/memory.ts <large project>: memory of each server over the reading of a project: at rest, after one reading of a large project, watched by one listener, after many readings
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import { say } from '../server-wire.ts';
import { start } from './pair.ts';
const mem = (pid: number) => {
  const [own, seen, peak, cpu] = execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `$p = Get-Process -Id ${pid}; $w = Get-CimInstance Win32_PerfRawData_PerfProc_Process -Filter 'IDProcess=${pid}' -Property WorkingSetPrivate; "$($p.PrivateMemorySize64) $($w.WorkingSetPrivate) $($p.PeakPagedMemorySize64) $($p.TotalProcessorTime.TotalMilliseconds)"`,
    ],
    { encoding: 'utf8' },
  )
    .trim()
    .split(' ')
    .map(Number);
  const mb = (n: number) => +(n / 1048576).toFixed(1);
  return { own: mb(own!), seen: mb(seen!), peak: mb(peak!), cpu: Math.round(cpu!) };
};
const wait = (ms: number) => new Promise((d) => setTimeout(d, ms));
const folder = process.argv[2]!;
for (const which of ['rust', 'node'] as const) {
  const s = await start(which);
  const pid = s.child.pid!;
  await wait(2000);
  const rest = mem(pid);
  const ask = async (op: string, input: any) =>
    (await say(s.port, [
      'x',
      'POST',
      `/api/v1/${op}`,
      { 'content-type': 'application/json' },
      JSON.stringify(input),
    ])) as any;
  const made = await ask('create_project', { path: folder });
  const id = JSON.parse(made.body ?? made.text).id;
  const reads = ['get_project', 'list_values', 'list_parts', 'get_figma_variables'];
  for (const op of reads) await ask(op, { project: id });
  await wait(12000);
  const once = mem(pid);
  const q = http.get({ host: '127.0.0.1', port: s.port, path: '/api/v1/events' }, (a) =>
    a.resume(),
  );
  q.on('error', () => {});
  await wait(5000);
  const w0 = mem(pid);
  await wait(20000);
  const watched = { ...mem(pid), msPerSecond: 0 };
  watched.msPerSecond = +((watched.cpu - w0.cpu) / 20).toFixed(1);
  const t = performance.now();
  for (let i = 0; i < 25; i++)
    await Promise.all(reads.flatMap((op) => [ask(op, { project: id }), ask(op, { project: id })]));
  const took = Math.round(performance.now() - t);
  const busy = mem(pid);
  await wait(12000);
  console.log(which, { rest, once, watched, took, busy, after: mem(pid) });
  q.destroy();
  s.stop();
}
process.exit();
