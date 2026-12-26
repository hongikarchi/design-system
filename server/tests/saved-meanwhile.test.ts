import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { OperationName } from '../../contracts/operations.ts';
import { git, linked, read, WEB, write } from './fixture.ts';
import { BESIDE, INSTEAD } from './other-server.ts';
import { FRESH, setUp } from './preset-fixture.ts';

/* A person saves a file while a preview that changes it is worked out: the preview is refused, and what they saved is
   neither shown as taken out nor written over. */

const CSS = 'src/tokens/tokens.css';
const SHEET = 'src/lib/ui/ui.css';
const UPDATE = { preset: 'office' };
const INK = { kind: 'color', value: '#1a1a1a', name: '--color-ink', group: 'color' };

type Project = Pick<ReturnType<typeof linked>, 'root' | 'program' | 'preview' | 'commit'>;
interface Case {
  operation: OperationName;
  input: object;
  /** The files saved meanwhile, each one the change replaces or takes out. */
  saved: string[];
  make: () => Project | Promise<Project>;
}
const cases: Case[] = [
  {
    operation: 'update_value',
    input: { changes: [{ name: '--space-8', value: '9px' }] },
    saved: [CSS, 'src/tokens/tokens.ts'],
    make: () =>
      linked({
        ...WEB,
        'src/tokens/tokens.ts': "export const tokens = { space: { 8: '8px' } };\n",
      }),
  },
  {
    operation: 'create_values_from_code',
    input: { values: [INK] },
    saved: [CSS, 'src/pages/home.css'],
    make: () => linked({ ...WEB, 'src/pages/home.css': '.home { color: #1a1a1a; }\n' }),
  },
  {
    operation: 'create_values_from_code',
    input: { values: [INK] },
    saved: ['index.html'],
    make: () =>
      linked({
        'index.html':
          '<!doctype html>\n<html>\n<head>\n</head>\n<body style="color: #1a1a1a"></body>\n</html>\n',
      }),
  },
  {
    operation: 'create_design_system',
    input: UPDATE,
    saved: [CSS, 'src/components/button/Button.css', 'public/fonts/.gitkeep'],
    make: () => setUp(),
  },
  {
    operation: 'create_part',
    input: { ...UPDATE, part: 'button' },
    saved: [CSS, 'src/tokens/tokens.ts'],
    async make() {
      const all = setUp();
      await all.commit('create_design_system', {});
      return all;
    },
  },
  {
    operation: 'update_design_system',
    input: UPDATE,
    saved: [SHEET, 'design-system.json'],
    async make() {
      const all = setUp();
      await all.commit('create_design_system', UPDATE);
      write(all.presetRoot, { [SHEET]: '.ui-button { color: var(--color-line); }\n' });
      git(all.presetRoot, 'commit', '-qam', 'next');
      return all;
    },
  },
  {
    operation: 'delete_part',
    input: { part: 'x' },
    saved: ['design-system.json', 'design-system.map.json'],
    make: () =>
      linked({
        'design-system.map.json': JSON.stringify({
          tokens: { 'a.css': 'a.css' },
          components: { 'ui/x': 'x' },
        }),
        'design-system.json': JSON.stringify({
          version: 1,
          source: { commit: 'abc' },
          map: { components: { x: 'x' } },
          files: { 'ui/x/x.ts': { from: 'x/x.ts', sha256: '0' } },
        }),
        'a.css': ':root { --a: 1px }',
        'ui/x/x.ts': '',
      }),
  },
  {
    operation: 'connect_ai',
    input: {},
    saved: ['.mcp.json', '.codex/config.toml'],
    make: () => linked({ ...WEB, '.mcp.json': '{}\n', '.codex/config.toml': '' }),
  },
];

// only this code can be held up in between
test.skipIf(INSTEAD || BESIDE).each(cases)(
  '$operation refuses: $saved',
  async ({ operation, input, saved, make }) => {
    const { root, program, preview, commit } = await make();
    const { writes } = program;
    const run = writes.run.bind(writes);
    writes.run = (request) =>
      run({
        ...request,
        async plan() {
          const plan = await request.plan();
          for (const file of saved) fs.appendFileSync(path.join(root, file), '\n\n');
          return plan;
        },
      });
    const refused = await preview(operation, input).then(
      () => null,
      (error) => error,
    );
    expect(refused).toMatchObject({ code: 'preview_stale', next: [operation] });
    expect(refused.list.sort()).toEqual([...saved].sort());
    for (const file of saved) expect(read(root, file)).toMatch(/\n\n$/);
    // asked again, it is worked out from what was saved
    writes.run = run;
    await commit(operation, input);
  },
);
