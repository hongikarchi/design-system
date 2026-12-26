import { expect, test, vi } from 'vitest';
import { codeOf, git, linked, read, write, type Files } from './fixture.ts';

/* create_values_from_code and undo_write (docs/SPEC.md, "Building a design system back from code", "Writing"). */

const SITE = {
  'css/site.css': 'body { color: #1a1a1a; padding: 24px; }\n.quiet { color: #666; }\n',
  'index.html': `<!doctype html>
<html>
<head>
  <title>Home</title>
  <link rel="stylesheet" href="css/site.css">
  <style>
    h1 { color: #1a1a1a; font-size: 44px; margin: 0 0 24px; }
    p { color: #676767; }
  </style>
</head>
<body><p style="color: #1a1a1a">x</p><svg><rect fill="#1a1a1a"/></svg></body>
</html>
`,
  'about.html': `<!doctype html>
<html>
<head>
  <link rel="stylesheet" href="css/site.css">
</head>
<body><h2 style="color: #1a1a1a; padding: 24px">About</h2></body>
</html>
`,
  'js/map.js': "const tone = { here: '#1a1a1a' };\nctx.fillStyle = tone.here;\n",
  'README.md': 'not code\n',
} satisfies Files;
const INK = { kind: 'color', value: '#1a1a1a', name: '--color-ink', group: 'color' } as const;
const GAP = { kind: 'space', value: '24px', name: '--space-24', group: 'space' } as const;

test('list_code_values: near entries under their host, each with its use and a name', async () => {
  const { read: ask } = linked({
    'a.css':
      Array.from({ length: 6 }, (_, i) => `.a${i} { color: #666666; margin: 8px }`).join('\n') +
      '\n.b { color: #676767; background: #ffffff; border: 1px solid #e2e2de }\n',
  });
  const { values } = await ask('list_code_values');
  const grey = values.find((one) => one.value === '#666666')!;
  expect(grey.use).toEqual({ text: 6 });
  expect(grey.near?.map((one) => one.value)).toEqual(['#676767']);
  expect(values.some((one) => one.value === '#676767')).toBe(false);
  expect(Object.fromEntries(values.map((one) => [one.value, one.name]))).toEqual({
    '#666666': '--color-ink',
    '#ffffff': '--color-ground',
    '#e2e2de': '--color-line',
    '8px': '--space-8',
  });
  expect(grey.near![0]!.name).toBe('--color-ink-2');
});

test('the values go in and only the listed files change; a project without a design system gets one', async () => {
  const { root, commit, read: ask } = linked(SITE);
  const done = await commit('create_values_from_code', { values: [INK, GAP] });
  expect(done.written.sort()).toEqual(
    ['about.html', 'css/site.css', 'index.html', 'src/tokens/tokens.css'].sort(),
  );
  expect(read(root, 'src/tokens/tokens.css')).toMatch(
    /--color-ink: #1a1a1a;[\s\S]*--space-24: 24px;/,
  );
  expect(read(root, 'css/site.css')).toBe(
    'body { color: var(--color-ink); padding: var(--space-24); }\n.quiet { color: #666; }\n',
  );
  const index = read(root, 'index.html');
  expect(index).toContain(
    '  <link rel="stylesheet" href="src/tokens/tokens.css">\n  <link rel="stylesheet" href="css/site.css">',
  );
  expect(index).toContain(
    'h1 { color: var(--color-ink); font-size: 44px; margin: 0 0 var(--space-24); }',
  );
  expect(index).toContain('<p style="color: var(--color-ink)">');
  // an attribute takes no var(), and a script's own text is left
  expect(index).toContain('<rect fill="#1a1a1a"/>');
  expect(read(root, 'js/map.js')).toBe(SITE['js/map.js']);
  expect(done.from_code!.left.map((one) => one.why).sort()).toEqual(['attribute', 'in_script']);
  expect(done.from_code!.shifts).toEqual([]);
  expect((await ask('get_project')).design_system).toBe(true);
});

test('the changed files are told in the same order whatever the language of the PC', async () => {
  // Estonian has z before t
  const compare = String.prototype.localeCompare;
  const spy = vi.spyOn(String.prototype, 'localeCompare').mockImplementation(function (
    this: string,
    ...[other, locale = 'et', options]
  ) {
    return compare.call(this, other, locale, options);
  });
  try {
    const { preview } = linked({
      't.css': 'a { color: #1a1a1a }\n',
      'z.css': 'b { color: #1a1a1a }\n',
    });
    const { from_code } = await preview('create_values_from_code', { values: [INK] });
    expect(from_code!.files.map((file) => file.path)).toEqual(['t.css', 'z.css']);
  } finally {
    spy.mockRestore();
  }
});

test('one-line pages load the new values inside the head without manual changes', async () => {
  const head = '<HEAD data-label="a > b">';
  const rest = '<link rel="stylesheet" href="css/site.css"></HEAD><body>One</body>';
  const { root, commit } = linked({
    ...SITE,
    'one.html': head + rest,
    'two.html': '<head>' + rest,
  });
  const done = await commit('create_values_from_code', { values: [INK] });
  for (const [page, opening] of [
    ['one.html', head],
    ['two.html', '<head>'],
  ] as const) {
    expect(done.written).toContain(page);
    expect(read(root, page)).toBe(
      opening + '<link rel="stylesheet" href="src/tokens/tokens.css">' + rest,
    );
  }
});

test('a page without a head stops the whole write', async () => {
  const { root, commit } = linked({
    ...SITE,
    'one.html': '<!doctype html><link rel="stylesheet" href="css/site.css"><body>One</body>',
  });
  await expect(commit('create_values_from_code', { values: [INK] })).rejects.toMatchObject({
    code: 'page_needs_values',
    list: ['one.html'],
  });
  expect(git(root, 'status', '--porcelain')).toBe('');
});

test('an excluded page must already load the values when it uses a changed stylesheet', async () => {
  const { preview } = linked(SITE);
  await expect(
    preview('create_values_from_code', { values: [INK], leave_out: ['about.html'] }),
  ).rejects.toMatchObject({
    code: 'page_excluded',
    list: ['about.html'],
  });
});

test('a file left out stays untouched, and a merge is shown as a shift', async () => {
  const { root, commit } = linked({
    ...SITE,
    'about.html': SITE['about.html'].replace(
      '<head>',
      '<head><link rel="stylesheet" href="src/tokens/tokens.css">',
    ),
  });
  const before = read(root, 'about.html');
  const done = await commit('create_values_from_code', {
    values: [
      { ...INK, merge: [] },
      { kind: 'color', value: '#666', name: '--color-ink-3', group: 'color', merge: ['#676767'] },
    ],
    leave_out: ['about.html'],
  });
  expect(read(root, 'about.html')).toBe(before);
  expect(done.written).not.toContain('about.html');
  expect(done.from_code!.shifts).toEqual([
    { from: '#676767', to: '#666', name: '--color-ink-3', uses: 1 },
  ]);
  expect(read(root, 'index.html')).toContain('p { color: var(--color-ink-3); }');
  expect(done.from_code!.files.find((one) => one.path === 'index.html')).toMatchObject({
    shifted: 1,
  });
  expect(done.notes.some((one) => one.code === 'values_not_loaded')).toBe(false);
});

test('a name the project has, or a value not in the code, is refused', async () => {
  const { preview } = linked(SITE);
  expect(
    await codeOf(() =>
      preview('create_values_from_code', { values: [INK, { ...GAP, name: '--color-ink' }] }),
    ),
  ).toBe('value_exists');
  expect(
    await codeOf(() =>
      preview('create_values_from_code', { values: [{ ...INK, value: '#abcdef' }] }),
    ),
  ).toBe('invalid_input');
});

test('undo writes the files back, and is refused when one changed in between', async () => {
  const { root, id, commit, call } = linked(SITE);
  const site = read(root, 'css/site.css');
  let last = '';
  const undo = () => commit('undo_write', { write: last });
  last = (await commit('create_values_from_code', { values: [INK] })).preview;
  write(root, { 'css/site.css': 'body { color: red; }\n' });
  expect(await codeOf(undo)).toBe('preview_stale');
  expect(read(root, 'css/site.css')).toBe('body { color: red; }\n');

  git(root, '-c', 'core.autocrlf=false', 'checkout', '-q', '--', '.');
  git(root, 'clean', '-qfd');
  last = (await commit('create_values_from_code', { values: [INK] })).preview;
  await undo();
  expect(read(root, 'css/site.css')).toBe(site);
  expect(git(root, 'status', '--porcelain')).toBe('');
  // a write is undone once
  expect(
    await codeOf(() => call('undo_write', { project: id, write: 'nope', dry_run: true })),
  ).toBe('preview_unknown');
});
