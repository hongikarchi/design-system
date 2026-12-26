// @vitest-environment node
/// <reference types="node" />
import fs from 'node:fs';
import { expect, test } from 'vitest';

// A private name (`--_x`) is inherited by everything a project puts into the part that writes it. The frame, the split
// view, the list and the month on the grey ground (ground="recessed") hold any part, so a name they write starts with
// `--_grey` and is no other part's: with `--_lid`, by which ui.css shuts the press area of an inline link, they cut the
// area of every button in them.

const dir = 'src/lib/ui/';
const files = [
  'ui.css',
  ...fs.readdirSync(`${dir}topics`).flatMap((f) => (f.endsWith('.css') ? [`topics/${f}`] : [])),
];
const GREY = "[data-ground='recessed']";
/** every innermost rule: its selector and the private names it writes */
const written = files.flatMap((f) =>
  [
    ...fs
      .readFileSync(dir + f, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{};]+)\{([^{}]*)\}/g),
  ].map(([, selector, body]) => ({
    where: `${f}: ${selector!.trim().split('\n')[0]}`,
    grey: selector!.includes(GREY),
    names: [...body!.matchAll(/(--_[a-z0-9-]+)\s*:/g)].map((m) => m[1]!),
  })),
);

test('what the grey ground writes for itself no other part goes by', () => {
  const grey = new Set(written.filter((r) => r.grey).flatMap((r) => r.names));
  expect(grey.size).toBeGreaterThan(5);
  expect([...grey].filter((n) => !n.startsWith('--_grey'))).toEqual([]);
  expect(
    written.filter((r) => !r.grey && r.names.some((n) => grey.has(n))).map((r) => r.where),
  ).toEqual([]);
});
