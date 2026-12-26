// Values put in from code keep the look (docs/SPEC.md, "Building a design system back from code"; PRD **Build back**):
// a small static site, made in a temporary folder with near-identical colours and sizes as hand-made sites have, gets
// its values with create_values_from_code. Taken in exactly, every element of every page has the same computed style
// and box as before; with one near colour merged, only what used that colour differs. All of it goes when it ends.
//   node scripts/check/from-code-look.ts
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CodeValue, ValueFromCode } from '../../contracts/operations.ts';
import { operations } from '../../server/src/operations/index.ts';
import { runOperation } from '../../server/src/operations/registry.ts';
import { createProgram } from '../../server/src/program.ts';
import { differences, snapshotOf, type Shot } from '../../src/lib/program/compare.ts';
import { launch } from './edge.ts';
import { checks, picturesIn } from './wait.ts';

const { ok, end } = checks();
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-look-')));

/** A site of four pages, each written with values of its own, some a shade off. */
function site(root: string): void {
  const put = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  put(
    'css/site.css',
    `body { margin: 0; font-family: sans-serif; font-size: 16px; color: #1a1a1a; background: #ffffff; }
.top { display: flex; gap: 24px; padding: 16px 48px; border-bottom: 1px solid #e2e2de; font-size: 15px; }
.foot { padding: 32px 48px; background: #1a1a1a; color: #f5f5f3; font-size: 13px; }
.button { display: inline-block; padding: 12px 24px; background: #d9481c; color: #fff; border-radius: 4px; }
.seal { display: list-item; width: 48px; height: 48px; border: 4px solid; background-image: url(../img/seal.svg);
  border-image-source: url(../img/seal.svg); mask-image: url(../img/seal.svg); list-style-image: url(../img/seal.svg);
  cursor: url(../img/seal.svg), auto; filter: url(../img/seal.svg#f); clip-path: url(../img/seal.svg#c);
  shape-outside: url(../img/seal.svg); marker-start: url(../img/seal.svg#m); fill: url(../img/seal.svg#g); }
.seal b { content: url(../img/seal.svg); }
`,
  );
  put(
    'img/seal.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle cx="24" cy="24" r="24"/></svg>\n',
  );
  const shades = [
    ['#666', '#666666', '#676767', '#666'],
    ['18px', '18px', '17px', '18px'],
    ['24px', '23px', '24px', '24px'],
  ];
  ['index', 'list', 'visit', 'shop'].forEach((name, i) => {
    const [grey, lead, gap] = shades.map((one) => one[i]);
    put(
      `${name}.html`,
      `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <title>${name}</title>
  <link rel="stylesheet" href="css/site.css">
  <style>
    .hero { padding: 64px 48px; background: #f5f5f3; }
    .hero h1 { margin: 0 0 16px; font-size: 44px; color: #1a1a1a; }
    .hero p { margin: 0 0 ${gap}; font-size: ${lead}; color: ${grey}; }
    .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: ${gap}; padding: 48px; }
    .card { border: 1px solid #e2e2de; padding: 16px; }
    .card p { margin: 0; font-size: 14px; color: #666666; }
  </style>
</head>
<body>
  <nav class="top"><b>미술관</b><a href="list.html">전시</a></nav>
  <section class="hero"><h1>${name}</h1><p>관람 안내입니다.</p><a class="button" href="#">예매</a></section>
  <div class="cards">${'<div class="card"><p style="color: #666666">작품 4점</p></div>'.repeat(3)}</div>
  <div class="seal"><b>인</b></div>
  <footer class="foot" style="padding-top: 24px">미술관</footer>
</body>
</html>
`,
    );
  });
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      ['-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', root, ...args],
      {
        stdio: 'ignore',
      },
    );
  git('init', '-q', '-b', 'main');
  git('-c', 'core.autocrlf=false', 'add', '-A');
  git('commit', '-q', '-m', 'start');
}

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // the function is handed to the page as its text; it reads `document` there
  const shotOf = async (file: string): Promise<Shot[]> => {
    await page.goto(pathToFileURL(file).href);
    await picturesIn(page);
    const root = pathToFileURL(path.dirname(file) + path.sep).href;
    return page.evaluate(
      `(${snapshotOf.toString()})(document, ${JSON.stringify(root)})`,
    ) as Promise<Shot[]>;
  };

  /** The site written with the given values chosen, and its pages before and after. */
  const run = async (name: string, choose: (values: CodeValue[]) => ValueFromCode[]) => {
    const root = path.join(temp, name);
    site(root);
    const before = path.join(temp, `${name}-before`);
    fs.cpSync(root, before, { recursive: true });
    const program = createProgram(path.join(temp, `${name}-data`), () => Date.now());
    const { id } = program.projects.add(name, root);
    const call = (op: string, input: object) =>
      runOperation(
        operations.find((one) => one.name === op)!,
        { program, source: 'agent' },
        { project: id, ...input },
      ) as Promise<never>;
    const { values } = (await call('list_code_values', {})) as { values: CodeValue[] };
    const input = { values: choose(values) };
    const shown = (await call('create_values_from_code', { ...input, dry_run: true })) as {
      preview: string;
    };
    await call('create_values_from_code', { ...input, preview: shown.preview });
    const pages = fs.readdirSync(root).filter((file) => file.endsWith('.html'));
    const found = [];
    for (const file of pages)
      found.push({
        file,
        differ: differences(
          await shotOf(path.join(before, file)),
          await shotOf(path.join(root, file)),
        ),
      });
    return { found, values, root };
  };
  const exact = (one: CodeValue): ValueFromCode => ({
    kind: one.kind,
    value: one.value,
    name: one.name,
    group: one.kind,
  });

  const same = await run('exact', (values) => values.filter((one) => !one.in_script).map(exact));
  const changed = fs.readFileSync(path.join(same.root, 'index.html'), 'utf8');
  await ok(
    () => changed.includes('var(--color-ink)') && changed.includes('src/tokens/tokens.css'),
    'the pages use the values and load the value file',
  );
  for (const { file, differ } of same.found)
    await ok(
      () => differ.length === 0,
      `${file}: taken in exactly, every element looks as before${differ.length ? ` (${differ.map((d) => d.path + ' ' + d.changes.map((c) => c.property).join(',')).join('; ')})` : ''}`,
    );

  const merged = await run('merged', (values) =>
    values
      .filter((one) => !one.in_script)
      .map((one) => ({ ...exact(one), merge: one.value === '#666666' ? ['#676767'] : [] })),
  );
  const off = merged.found.flatMap(({ differ }) => differ);
  await ok(() => off.length > 0, 'merged: the elements that used the merged colour differ');
  await ok(
    () =>
      off.every(
        (one) =>
          !one.moved && one.changes.every((change) => change.before === 'rgb(103, 103, 103)'),
      ),
    'merged: nothing else differs',
  );
} finally {
  await browser.close();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exit(end() ? 0 : 1);
