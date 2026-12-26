import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const said = vi.fn<(message: string) => void>();
let linked: { id: string }[] | null;
let heard: () => void;

/** The page as it opens in the program's window, with these changed values kept from before. */
async function open(kept: Record<string, string>) {
  vi.stubGlobal('window', { chrome: { webview: { postMessage: said } } });
  // as in a browser, what is kept stands on it by its name
  vi.stubGlobal('localStorage', {
    ...kept,
    getItem: (key: string) => kept[key] ?? null,
  });
  vi.doMock('./session', () => ({
    getSession: () => ({ projects: linked }),
    subscribe: (fn: () => void) => (heard = fn),
  }));
  return import('./unsaved');
}
/** What the window has heard last. */
const last = () => said.mock.lastCall?.[0];

beforeEach(() => {
  linked = null;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  said.mockClear();
});

test('text typed while the list of projects cannot be read is unsaved', async () => {
  const { typed } = await open({});
  const field = { value: '12', isConnected: true } as HTMLInputElement;
  typed(field, false);
  expect(last()).toBe('unsaved');
  typed(field, true);
  expect(last()).toBe('saved');
});

test('changed values count for any project until the list says which are linked', async () => {
  await open({ 'ui-system.overrides': '{"a":1}', 'ui-system.overrides.gone': '{"a":1}' });
  heard();
  expect(last()).toBe('changed');
  linked = [{ id: 'site' }];
  heard();
  expect(last()).toBe('saved');
});

test('values changed with no project open, and those put back, are none', async () => {
  await open({ 'ui-system.overrides': '{"a":1}', 'ui-system.overrides.site': '{}' });
  heard();
  expect(last()).toBe('saved');
});
