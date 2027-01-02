/* Rewrites the icon table in icons.ts from the lucide icon set (ISC licence, see LICENSES/lucide.txt).
   The names on the left are the system's own, the names on the right are lucide's.

     node scripts/import-icons.ts <path to node_modules/lucide>

   The lucide files are read as text; nothing in that package is run or changed. */

import fs from 'node:fs';
import path from 'node:path';
import * as prettier from 'prettier';
import { fileURLToPath } from 'node:url';

/** one node of a lucide icon: its tag and attributes (`key` is lucide's own and left out) */
type IconNode = [tag: string, attributes: Record<string, string | number>];

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'ui');
const lucide = process.argv[2];
if (!lucide) {
  console.error('usage: node import-icons.ts <path to node_modules/lucide>');
  process.exit(1);
}

/* system name: lucide name (the same when one word is given) */
const MAP: [name: string, source: string][] = `
menu close:x chevron-down chevron-up chevron-right chevron-left chevrons-up-down
arrow-up arrow-down arrow-right arrow-left arrow-up-right arrow-up-down corner-down-left
search check plus minus more-vertical:ellipsis-vertical more-horizontal:ellipsis
calendar clock upload download bell home:house folder folder-open file file-text user users
star heart info alert:triangle-alert help:circle-question-mark image share copy link external-link
trash edit:pencil bookmark undo:undo-2 redo:redo-2 refresh:refresh-cw rotate-ccw
list grid:layout-grid filter:list-filter sliders:sliders-horizontal settings eye eye-off lock key
mail send mic paperclip sparkle:sparkles thumb-up:thumbs-up thumb-down:thumbs-down
cart:shopping-cart card:credit-card globe languages pin:map-pin play pause stop:square
sidebar:panel-left panel-left panel-right hand:mouse-pointer-2 wifi wifi-off cloud-off
qr:qr-code code check-circle:circle-check x-circle:circle-x circle sun moon
branch:git-branch history:clock-fading layers box inbox archive tag hash at-sign message:message-square bot
loader:loader-circle grip:grip-vertical maximize zoom-in zoom-out
smile:face-slightly-smiling frown:face-slightly-frowning meh:face-neutral laugh:face-grinning angry:face-angry fingerprint:fingerprint-pattern scan-face log-in log-out
package truck receipt gift trophy award flag banknote party-popper
bold italic underline type align-left:text-align-start align-center:text-align-center align-right:text-align-end
table columns:columns-2 rows:rows-2 kanban:square-kanban gallery:gallery-horizontal
phone monitor tablet bell-off volume:volume-2 camera map shield:shield-check
share-nodes:share-2 print:printer smartphone align-justify:text-align-justify lock-open file-x
hourglass rocket circle-dashed calendar-days dashboard:layout-dashboard workflow shapes flask:flask-conical file-key
book-open arrow-left-right scissors
`
  .trim()
  .split(/\s+/)
  .map((s) => s.split(':'))
  .map(([a, b]) => [a!, b || a!]);

const esc = (v: string | number): string =>
  String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const lines: string[] = [],
  missing: string[] = [];
for (const [name, source] of MAP) {
  const file = path.join(lucide, 'dist', 'esm', 'icons', source + '.mjs');
  if (!fs.existsSync(file)) {
    missing.push(`${name} (${source})`);
    continue;
  }
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/=\s*(\[[\s\S]*?\]);\s*\n\s*export/);
  if (!m) {
    missing.push(`${name} (${source}: not understood)`);
    continue;
  }
  const nodes = new Function(
    'return ' + m[1],
  )() as IconNode[]; /* a plain array literal of [tag, attributes] */
  const svg = nodes
    .map(
      ([tag, a]) =>
        `<${tag}${Object.entries(a)
          .filter(([k]) => k !== 'key')
          .map(([k, v]) => ` ${k}="${esc(v)}"`)
          .join('')}/>`,
    )
    .join('');
  lines.push(`  ${/^[a-z]+$/.test(name) ? name : `'${name}'`}: '${svg}'`);
}

/* the system's own, not lucide's: the pie of a work status (the status tag's sign=pie), fuller as the work goes on */
const ring = '<circle cx="12" cy="12" r="9.5"/>';
const filled = (d: string) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const OWN: [name: string, svg: string][] = [
  [
    'pie-empty',
    '<circle cx="12" cy="12" r="9.5" stroke-dasharray="3.3 2.67" stroke-linecap="butt"/>',
  ],
  ['pie-quarter', ring + filled('M12 12V6a6 6 0 0 1 6 6Z')],
  ['pie-half', ring + filled('M12 6a6 6 0 0 1 0 12Z')],
  ['pie-three-quarters', ring + filled('M12 12V6a6 6 0 1 1-6 6Z')],
  ['pie-dot', ring + '<circle cx="12" cy="12" r="5.4" fill="currentColor" stroke="none"/>'],
];
for (const [name, svg] of OWN) lines.push(`  '${name}': '${svg}'`);

const file = path.join(dir, 'icons.ts');
const src = fs.readFileSync(file, 'utf8');
const open = 'export const iconDefs: Record<string, string> = {';
const a = src.indexOf(open),
  b = src.indexOf('\n};', a);
if (a < 0 || b < 0) throw new Error('icons.ts: the icon table was not found');
// written in Prettier's form (the same .prettierrc.json as npm run format), so the table stays formatted
const text = src.slice(0, a) + open + '\n' + lines.join(',\n') + src.slice(b);
fs.writeFileSync(
  file,
  await prettier.format(text, { ...(await prettier.resolveConfig(file)), filepath: file }),
);
console.log(`icons.ts: ${lines.length} icons, ${OWN.length} of them the system's own`);
if (missing.length) console.log('not found: ' + missing.join(', '));
