// both code lists of folders, use by use: node scripts/check/port/code-lists.ts <folder>…   (LIMIT lines are shown)
import { start } from './pair.ts';
const servers = await Promise.all([start('node'), start('rust')]);
const call = async (port: number, op: string, input: unknown) => {
  const t = performance.now();
  const text = await (
    await fetch(`http://127.0.0.1:${port}/api/v1/${op}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).text();
  return { text, ms: performance.now() - t };
};
const limit = Number(process.env.LIMIT ?? 25);
const flat = (v: any) =>
  (v.values ?? [])
    .flatMap((v: any) => [v, ...(v.near ?? [])])
    .flatMap((v: any) =>
      v.where.map((w: string) => `${w} ${v.kind} ${v.value}${v.in_script ? ' script' : ''}`),
    );
const parts = (v: any) =>
  (v.parts ?? []).flatMap((p: any) => [
    `${p.file} ${p.name}`,
    ...p.used_by.map((u: string) => `${p.file} ${p.name} < ${u}`),
  ]);
for (const folder of process.argv.slice(2)) {
  const ids = await Promise.all(
    servers.map(
      async ({ port }) =>
        JSON.parse((await call(port, 'create_project', { path: folder })).text).id,
    ),
  );
  for (const [op, list] of [
    ['list_code_values', flat],
    ['list_code_parts', parts],
  ] as const) {
    const [a, b] = await Promise.all(
      servers.map(({ port }, i) => call(port, op, { project: ids[i] })),
    );
    const [x, y] = [JSON.parse(a!.text), JSON.parse(b!.text)];
    const count = (l: string[]) => {
      const m = new Map<string, number>();
      for (const one of l) m.set(one, (m.get(one) ?? 0) + 1);
      return m;
    };
    const either = new Set([...(x.skipped ?? []), ...(y.skipped ?? [])]);
    const read = (l: string[]) =>
      l.filter((u) => ![...u.matchAll(/f\d+\.\w+/g)].some((m) => either.has(m[0])));
    const [p, q] = [count(read(list(x))), count(read(list(y)))];
    const only = (m: Map<string, number>, n: Map<string, number>) =>
      [...m].filter(([k, c]) => (n.get(k) ?? 0) < c).map(([k]) => k);
    const [n, r] = [only(p, q), only(q, p)];
    const sk = (l: string[] = [], o: string[] = []) => l.filter((f) => !o.includes(f));
    console.log(
      `${op} ${folder.split('/').pop()}: ${a!.text === b!.text ? 'SAME' : 'differs'}; ${p.size} uses; node ${a!.ms.toFixed(0)} ms, rust ${b!.ms.toFixed(0)} ms; only node ${n.length}, only rust ${r.length}; skipped ${x.skipped?.length} ${y.skipped?.length}`,
    );
    n.slice(0, limit).forEach((l) => console.log('  node', l.slice(0, 200)));
    r.slice(0, limit).forEach((l) => console.log('  rust', l.slice(0, 200)));
    sk(x.skipped, y.skipped)
      .slice(0, limit)
      .forEach((f) => console.log('  skipped by node only', f));
    sk(y.skipped, x.skipped)
      .slice(0, limit)
      .forEach((f) => console.log('  skipped by rust only', f));
    if (!n.length && !r.length && a!.text !== b!.text) {
      let i = 0;
      while (a!.text[i] === b!.text[i]) i++;
      console.log('  node', a!.text.slice(i - 80, i + 120));
      console.log('  rust', b!.text.slice(i - 80, i + 120));
    }
  }
}
servers.forEach((s) => s.stop());
process.exit();
