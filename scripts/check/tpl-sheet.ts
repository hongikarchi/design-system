// Contact sheet of template screenshots. usage: node scripts/check/tpl-sheet.ts OUT W name [name ...]
// name = <id>_<frame>; reads _check_shots/tpl_<W>_<name>.png, writes _check_shots/OUT.jpg (2 across).
// The sheet is laid out in Edge and shot as a JPEG, so no image library is needed.
import fs from 'node:fs';
import path from 'node:path';
import { SHOTS as root, launch } from './edge.ts';

const [out, w, ...names] = process.argv.slice(2);
if (!out || !w || !names.length) {
  console.log('usage: node scripts/check/tpl-sheet.ts OUT W name [name ...]');
  process.exit(2);
}
const [tw, th, cols] = [1000, 562, 2];
const rows = Math.ceil(names.length / cols);
const W = tw * cols + 8 * (cols + 1);
const H = (th + 8) * rows + 8;
const cells = names
  .map((n, i) => {
    const src =
      'data:image/png;base64,' +
      fs.readFileSync(path.join(root, `tpl_${w}_${n}.png`)).toString('base64');
    const x = 8 + (i % cols) * (tw + 8);
    const y = 8 + Math.floor(i / cols) * (th + 8);
    return `<img src="${src}" style="position:absolute;left:${x}px;top:${y}px;width:${tw}px;height:${th}px">`;
  })
  .join('');
const b = await launch();
const pg = await b.newPage({ viewport: { width: W, height: H } });
await pg.setContent(
  `<body style="margin:0;background:#888;position:relative;width:${W}px;height:${H}px">${cells}</body>`,
);
await pg.evaluate('Promise.all([...document.images].map(i => i.decode()))');
await pg.screenshot({ path: path.join(root, `${out}.jpg`), type: 'jpeg', quality: 88 });
await b.close();
console.log(out, `(${W}, ${H})`);
