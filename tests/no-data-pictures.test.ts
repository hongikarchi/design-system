/// <reference types="node" />
import fs from 'node:fs';
import { expect, test } from 'vitest';

// A page may refuse pictures written as data: (a content policy of `img-src 'self'`), and would show a part without them
// (issues #795, #800). Every stylesheet of src/ is read: those of the parts and the values go into projects.

const styles = fs
  .readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.css'));

test('no stylesheet holds a picture written as data:', () => {
  expect(styles.length).toBeGreaterThan(100);
  const held = styles.filter((file) =>
    /url\(\s*["']?\s*data:/i.test(fs.readFileSync(`src/${file}`, 'utf8')),
  );
  expect(held).toEqual([]);
});
