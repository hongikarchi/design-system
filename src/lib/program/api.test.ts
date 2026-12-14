import { expect, test } from 'vitest';
import { api, ApiError, type Write } from './api';

const project = 'office-site';
const refusal = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: ApiError) => ({ code: e.code, list: e.list }),
  );
/** Both steps of a write. */
async function write<I>(op: Write<I>, input: I) {
  const { preview, files } = await op({ ...input, dry_run: true });
  return { files, written: await op({ ...input, preview }) };
}
const valueOf = async (name: string, of = project) =>
  (await api.list_values({ project: of })).find((v) => v.name === name);

test('the values are the value file, with what the dark theme gives them', async () => {
  const accent = await valueOf('--color-accent');
  expect(accent).toMatchObject({ group: 'color', file: 'src/tokens/ui/tokens.semantic.css' });
  expect(accent!.themes.dark!.value).toMatch(/^var\(/);
  expect(accent!.resolved).toMatch(/^#/);
});

test('a write needs its preview, and a preview writes once', async () => {
  const input = { project, changes: [{ name: '--space-4', value: '20px' }] };
  expect((await refusal(api.update_value(input as never)))?.code).toBe('preview_required');
  const { preview } = await api.update_value({ ...input, dry_run: true });
  expect((await valueOf('--space-4'))!.value).not.toBe('20px');
  await api.update_value({ ...input, preview });
  expect((await valueOf('--space-4'))!.value).toBe('20px');
  expect((await refusal(api.update_value({ ...input, preview })))?.code).toBe('preview_unknown');
});

test('several values are one change, in the order of the file, and say what follows them', async () => {
  const changes = [
    { name: '--radius-s', value: '9px' },
    { name: '--color-accent', value: '#112233' },
    { name: '--color-accent', value: '#445566', theme: 'dark' },
  ];
  const p = await api.update_value({ project, changes, dry_run: true });
  expect(p.files.map((f) => f.path)).toEqual([
    'src/tokens/ui/tokens.semantic.css',
    'src/tokens/ui/themes/dark.css',
  ]);
  expect(p.files[0]!.lines.filter((l) => l.kind === 'add').map((l) => l.text.trim())).toEqual([
    '--color-accent: #112233;',
    '--radius-s: 9px;',
  ]);
  expect(p.also.values).toContain('--color-accent-subtle');
  expect(p.also.parts.length).toBeGreaterThan(0);
});

test('once one preview is written, the others of its files are stale', async () => {
  const one = { project, changes: [{ name: '--space-1', value: '5px' }] };
  const two = { project, changes: [{ name: '--space-2', value: '9px' }] };
  const a = await api.update_value({ ...one, dry_run: true });
  const b = await api.update_value({ ...two, dry_run: true });
  await api.update_value({ ...one, preview: a.preview });
  expect((await refusal(api.update_value({ ...two, preview: b.preview })))?.code).toBe(
    'preview_stale',
  );
});

test('a value is added, refused when it does not fit, and deleted when nothing uses it', async () => {
  const add = (name: string, value: string) =>
    api.create_value({ project, name, value, group: 'color', dry_run: true });
  expect((await refusal(add('--color-accent', '#fff')))?.code).toBe('value_exists');
  expect((await refusal(add('--color-new', 'sixteen')))?.code).toBe('invalid_value');
  expect((await refusal(add('--color-new', 'var(--nowhere)')))?.code).toBe('invalid_value');
  await write(api.create_value, { project, name: '--color-new', value: '#ffd84a', group: 'color' });
  expect((await valueOf('--color-new'))!.value).toBe('#ffd84a');
  await write(api.delete_value, { project, name: '--color-new' });
  expect(await valueOf('--color-new')).toBeUndefined();
  const used = await refusal(api.delete_value({ project, name: '--color-accent', dry_run: true }));
  expect(used?.code).toBe('in_use');
  expect(used?.list).toContain('--color-accent-muted');
});

test('a part comes from the preset into one project only, and one in use stays', async () => {
  await write(api.create_part, { project, preset: 'office', part: 'link' });
  const ids = async (of: string) => (await api.list_parts({ project: of })).map((p) => p.id);
  expect(await ids(project)).toContain('link');
  expect(await ids('competition')).not.toContain('link');
  await write(api.delete_part, { project, part: 'link' });
  expect(await ids(project)).not.toContain('link');
  const used = await refusal(api.delete_part({ project, part: 'button', dry_run: true }));
  expect(used?.code).toBe('in_use');
});

test('every item of the catalogue is brought by a part the preset offers', async () => {
  const { items, offers } = await api.get_preset({ preset: 'office' });
  const ids = new Set(offers.map((o) => o.id));
  for (const part of Object.values(items)) expect(ids).toContain(part);
  expect(items.button).toBe('button');
  expect(offers.find((o) => o.id === 'lib/ui')?.whole).toBe(true);
});

test('a project is linked once, by its web part, and starts without a design system', async () => {
  const path = '/work/museum';
  expect(await refusal(api.create_project({ path: '/work/notes' }))).toMatchObject({
    code: 'not_a_repository',
  });
  expect(await refusal(api.create_project({ path }))).toEqual({
    code: 'part_required',
    list: ['web', 'admin'],
  });
  const p = await api.create_project({ path, part: 'web' });
  expect(await refusal(api.create_project({ path, part: 'web' }))).toEqual({
    code: 'already_linked',
    list: [p.id],
  });
  const input = { project: p.id, name: '--color-a', value: '#fff', group: 'color' as const };
  expect((await refusal(api.create_value({ ...input, dry_run: true })))?.code).toBe('no_layout');
  await write(api.create_design_system, { project: p.id });
  await write(api.create_value, input);
  expect(await api.list_values({ project: p.id })).toHaveLength(1);
});

test('the activity keeps every preview, write and refusal, newest first', async () => {
  const [last] = await api.list_activity();
  expect(last).toMatchObject({ operation: 'create_value', state: 'written', source: 'screen' });
  expect((await api.list_activity({ project })).some((e) => e.state === 'refused')).toBe(true);
});
