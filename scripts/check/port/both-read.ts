// takes the scripts out of a folder that only one server reads, into <folder>-one-side: node scripts/check/port/both-read.ts <folder>…
import fs from 'node:fs';
import { start } from './pair.ts';
const servers = await Promise.all([start('node'), start('rust')]);
const call = async (port: number, op: string, input: unknown) =>
  JSON.parse(
    await (
      await fetch(`http://127.0.0.1:${port}/api/v1/${op}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    ).text(),
  );
for (const folder of process.argv.slice(2)) {
  const [a, b] = await Promise.all(
    servers.map(
      async ({ port }) =>
        (
          await call(port, 'list_code_values', {
            project: (await call(port, 'create_project', { path: folder })).id,
          })
        ).skipped as string[],
    ),
  );
  fs.mkdirSync(`${folder}-one-side`, { recursive: true });
  const one = [...a!.filter((f) => !b!.includes(f)), ...b!.filter((f) => !a!.includes(f))];
  for (const f of one)
    fs.renameSync(`${folder}/${f}`, `${folder}-one-side/${f.replaceAll('/', '_')}`);
  console.log(folder.split('/').pop(), one.length, 'moved');
}
servers.forEach((s) => s.stop());
process.exit();
