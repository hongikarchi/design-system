/// <reference types="node" />
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, expect, test } from 'vitest';

// scripts/check/edge.ts: a browser that does not answer at its start is started once more, says so, and is not left
// running. No real browser opens here: the one that hangs is a script, the one that answers a stand-in.

const EDGE = pathToFileURL(path.resolve('scripts/check/edge.ts')).href;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-browser-'));
const pids = path.join(temp, 'pids');
afterEach(() => fs.rmSync(pids, { force: true }));
afterAll(() => fs.rmSync(temp, { recursive: true }));

const hangs = path.join(temp, 'browser');
fs.writeFileSync(
  hangs,
  `#!/bin/sh\ntrap '' TERM\necho $$ >> '${pids}'\nwhile :; do sleep 1; done\n`,
  { mode: 0o755 },
);

/** A check that only starts its browser: Edge is not installed, and the first `hung` starts of Chrome hang. Its limit
    leaves a busy PC the time to start the script. */
async function check(hung: number): Promise<{ text: string; status: number | null }> {
  const code = `
    import { chromium } from 'playwright';
    import { launch } from '${EDGE}';
    const real = chromium.launch.bind(chromium);
    let starts = 0;
    chromium.launch = async ({ channel, timeout }) => {
      if (channel === 'msedge') throw new Error('Edge is not installed');
      if (starts++ < ${hung}) return real({ executablePath: ${JSON.stringify(hangs)}, timeout });
      return { newPage: async () => ({ close: async () => {} }) };
    };
    await launch(4000);
    console.log('went on');
    process.exit();`;
  // a turn is not asked for: what a run starts goes in under it (turn.ts)
  const env = { ...process.env, DESIGN_SYSTEM_TURN_HELD: String(process.pid) };
  const c = spawn(process.execPath, ['--input-type=module', '-e', code], { env });
  let text = '';
  for (const s of [c.stdout, c.stderr]) s.on('data', (d) => (text += String(d)));
  const status = await new Promise<number | null>((done) => c.on('close', done));
  return { text, status };
}

/** The hung browsers that were started, and those that still run. */
const started = () => (fs.existsSync(pids) ? fs.readFileSync(pids, 'utf8').trim().split('\n') : []);
const running = () =>
  started().filter((pid) => {
    try {
      return process.kill(Number(pid), 0);
    } catch {
      return false;
    }
  });

test('a browser that answers at once is started once, and nothing is said', async () => {
  const { text, status } = await check(0);
  expect([status, text.trim()]).toEqual([0, 'went on']);
}, 60_000);

// the browser that hangs is a shell script
test.skipIf(process.platform === 'win32')(
  'a browser that hangs is started once more, and the check says so',
  async () => {
    const { text, status } = await check(1);
    expect(status).toBe(0);
    expect(text).toMatch(/^browser: no answer within 4 s \(.+\); starting it a second time$/m);
    expect(text).toContain('went on');
    expect(started()).toHaveLength(1);
    await expect.poll(running, { timeout: 5000 }).toEqual([]);
  },
  60_000,
);

test.skipIf(process.platform === 'win32')(
  'a browser that hangs twice fails the check, and is not left running',
  async () => {
    const { text, status } = await check(9);
    expect(status).toBe(1);
    expect(text).toContain('browser: no answer within 4 s at the second start either');
    expect(text).not.toContain('went on');
    expect(started()).toHaveLength(2);
    await expect.poll(running, { timeout: 5000 }).toEqual([]);
  },
  60_000,
);
