/// <reference types="node" />
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, expect, test } from 'vitest';

// by their address: what they import themselves is named as Node wants it, not as the page does
const from = <T>(file: string): Promise<T> =>
  import(pathToFileURL(path.resolve('scripts', file)).href) as Promise<T>;
interface Entry {
  Size: number;
}
const { TRIAL_PRIVATE, TRIAL_PUBLIC } = await from<{
  TRIAL_PRIVATE: string;
  TRIAL_PUBLIC: string;
}>('check/trial-key.ts');
const { heldKey } = await from<{ heldKey: () => string }>('program/appcast.ts');
const { buildWindow } = await from<{
  buildWindow: (version: string, target: string) => void;
}>('program/build-server.ts');
const { signList, takes } = await from<{
  signList: (file: string, key: string) => Entry[];
  takes: (one: Entry, key: string) => boolean;
}>('program/windows-feed.ts');

/* The key that installed copies trust is seen by one step of one job, which may write nothing. */

const jobs = fs.globSync('.github/workflows/*.yml').flatMap((file) => {
  const [head = '', ...rest] = fs.readFileSync(file, 'utf8').split(/^(?= {2}[\w-]+:\n)/m);
  return [{ file, head: true, text: head }, ...rest.map((text) => ({ file, head: false, text }))];
});

test('the key stands in one step, in a job that may write nothing', () => {
  const see = jobs.filter((one) => one.text.includes('secrets.SPARKLE_PRIVATE_KEY'));
  expect(see.map((one) => one.text.split(':')[0]!.trim())).toEqual(['sign']);
  const [{ file, text }] = see as [(typeof jobs)[number]];
  expect(text.split('secrets.SPARKLE_PRIVATE_KEY')).toHaveLength(2);
  expect(text).not.toMatch(/npm (ci|install)|: write/);
  const head = jobs.find((one) => one.file === file)!.text;
  expect(fs.readFileSync(file, 'utf8')).toMatch(/^permissions:\n {2}contents: read\n/m);
  expect(head).not.toMatch(/: write/);
  // nor by any other way to all of them
  for (const one of jobs)
    expect(one.text).not.toMatch(/toJSON\(secrets\)|secrets: inherit|secrets\[/);
});

const list = path.join(os.tmpdir(), `design-system-list-${process.pid}.json`);
afterEach(() => fs.rmSync(list, { force: true }));

test('a list is signed for the key an installed copy holds, and for no other', () => {
  const entry = {
    PackageId: 'DesignSystem.App',
    Version: '1.0.0',
    Type: 'Full',
    FileName: 'DesignSystem.App-1.0.0-full.nupkg',
    SHA256: 'a'.repeat(64),
    Size: 1,
  };
  fs.writeFileSync(list, JSON.stringify({ Assets: [entry] }));
  const [signed] = signList(list, TRIAL_PRIVATE);
  expect(takes(signed!, TRIAL_PUBLIC)).toBe(true);
  expect(takes({ ...signed!, Size: 2 }, TRIAL_PUBLIC)).toBe(false);
  expect(takes(signed!, heldKey())).toBe(false);
  const other = generateKeyPairSync('ed25519').publicKey.export({ format: 'der', type: 'spki' });
  expect(takes(signed!, other.subarray(-32).toString('base64'))).toBe(false);
  fs.writeFileSync(list, JSON.stringify({ Assets: [{ ...entry, SHA256: '' }] }));
  expect(() => signList(list, TRIAL_PRIVATE)).toThrow('no checksum');
});

test('no window that is given out is built with the key of the trials', () => {
  process.env.DESIGN_SYSTEM_TRIAL_KEY = TRIAL_PUBLIC;
  try {
    expect(() => buildWindow('1.0.0', 'DesignSystem.exe')).toThrow('DESIGN_SYSTEM_TRIAL_KEY');
  } finally {
    delete process.env.DESIGN_SYSTEM_TRIAL_KEY;
  }
  for (const one of ['build-windows.ts', 'build-mac.ts'])
    expect(fs.readFileSync(`scripts/program/${one}`, 'utf8')).not.toMatch(/trial/i);
});
