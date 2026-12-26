// node scripts/check/port/cost.ts <copy of a project>: does a change reach the listener, and what does each operation cost in processor time
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { say } from '../server-wire.ts';
import { start } from './pair.ts';
const cpu = (pid: number) =>
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `$p = Get-Process -Id ${pid}; "$($p.UserProcessorTime.TotalMilliseconds) $($p.PrivilegedProcessorTime.TotalMilliseconds)"`,
    ],
    { encoding: 'utf8' },
  )
    .trim()
    .split(' ')
    .map(Number) as [number, number];
const wait = (ms: number) => new Promise((d) => setTimeout(d, ms));
const folder = process.argv[2]!;
for (const which of ['rust', 'node'] as const) {
  const s = await start(which);
  const pid = s.child.pid!;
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
  let told = '';
  const q = http.get({ host: '127.0.0.1', port: s.port, path: '/api/v1/events' }, (a) => {
    a.setEncoding('utf8');
    a.on('data', (d) => (told += d));
  });
  q.on('error', () => {});
  await wait(3000);
  const file = path.join(folder, 'src/tokens/tokens.css');
  const was = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, was.replace(/#[0-9a-f]{6}/i, '#010203'));
  await wait(3500);
  fs.writeFileSync(file, was);
  await wait(3500);
  const a0 = cpu(pid);
  await wait(20000);
  const a1 = cpu(pid);
  console.log(
    which,
    JSON.stringify(told),
    'watch: ms in 20 s user/kernel',
    a1[0] - a0[0],
    a1[1] - a0[1],
  );
  q.destroy();
  await wait(1500);
  for (const op of ['list_values', 'get_figma_variables', 'list_parts', 'get_project']) {
    await ask(op, { project: id });
    const b0 = cpu(pid);
    const t = performance.now();
    for (let i = 0; i < 40; i++) await ask(op, { project: id });
    const ms = performance.now() - t;
    const b1 = cpu(pid);
    console.log(
      which,
      op,
      `wall ${(ms / 40).toFixed(1)}, user ${((b1[0] - b0[0]) / 40).toFixed(1)}, kernel ${((b1[1] - b0[1]) / 40).toFixed(1)}`,
    );
  }
  s.stop();
}
process.exit();
