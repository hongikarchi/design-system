/* figma-screens-fixup.js: run with Figma's use_figma after scripts/figma-screens.ts has uploaded a page's screens.
   Fill in the four constants, then send the whole text. On the page: sets each `w<weight>` text's style (Figma's SVG
   import rounds weights) and names it by its words; lays the `page:` frames out in rows; sets a prototype link from each
   [frame, layer, target frame] of LINKS (a press navigates; a target equal to its own frame is skipped, since Figma
   refuses it); names the flow's start. Safe to run again. */
const PAGE_ID = '0:1';
const LINKS = []; // [[frameName, layerName, targetFrameName], ...]
const ORDER = []; // frame names in reading order; frames not listed follow
const START = ''; // the frame the prototype starts on
const COLS = 4;
const GAP = 160;

const page = await figma.getNodeByIdAsync(PAGE_ID);
if (!page || page.type !== 'PAGE') return { pageNotFound: PAGE_ID };
await figma.setCurrentPageAsync(page);
const frames = page.children.filter((n) => n.type === 'FRAME' && n.name.startsWith('page:'));
const byName = new Map(frames.map((f) => [f.name, f]));

const styles = {
  Inter: { 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold' },
  'Noto Sans KR': { 400: 'Regular', 500: 'Medium', 600: 'Bold', 700: 'Bold' },
  'JetBrains Mono': { 400: 'Regular', 500: 'Medium', 600: 'Bold', 700: 'Bold' },
};
const loaded = new Set();
const load = async (f) => {
  const k = f.family + '/' + f.style;
  if (!loaded.has(k)) {
    await figma.loadFontAsync(f);
    loaded.add(k);
  }
};
let restyled = 0;
const missing = [];
for (const fr of frames) {
  for (const t of fr.findAllWithCriteria({ types: ['TEXT'] })) {
    const m = /^w(\d+)$/.exec(t.name);
    if (!m) continue;
    const fam = t.fontName === figma.mixed ? null : t.fontName.family;
    const style = fam && styles[fam] && styles[fam][m[1]];
    if (fam) await load(t.fontName);
    if (style) {
      try {
        await load({ family: fam, style });
        t.fontName = { family: fam, style };
        restyled++;
      } catch (e) {
        missing.push(fam + ' ' + style);
      }
    }
    t.name = t.characters.slice(0, 60);
  }
}

const ordered = [
  ...ORDER.map((n) => byName.get(n)).filter(Boolean),
  ...frames.filter((f) => !ORDER.includes(f.name)),
];
const left = 0;
let x = left,
  y = 0,
  rowH = 0;
ordered.forEach((f, i) => {
  if (i > 0 && i % COLS === 0) {
    x = left;
    y += rowH + GAP;
    rowH = 0;
  }
  f.x = x;
  f.y = y;
  x += f.width + GAP;
  rowH = Math.max(rowH, f.height);
});

const linked = [];
const notFound = [];
for (const [frameName, layerName, to] of LINKS) {
  const fr = byName.get(frameName);
  const target = byName.get(to);
  if (!fr || !target) {
    notFound.push([frameName, layerName, to, 'frame']);
    continue;
  }
  if (fr === target) continue;
  const layer = fr.findOne((n) => n.name === layerName);
  if (!layer) {
    notFound.push([frameName, layerName, to, 'layer']);
    continue;
  }
  await layer.setReactionsAsync([
    {
      trigger: { type: 'ON_CLICK' },
      actions: [
        {
          type: 'NODE',
          destinationId: target.id,
          navigation: 'NAVIGATE',
          transition: null,
          resetScrollPosition: true,
        },
      ],
    },
  ]);
  linked.push(layer.id);
}
const start = byName.get(START);
if (start) page.flowStartingPoints = [{ nodeId: start.id, name: '처음' }];
return {
  frames: frames.length,
  restyled,
  missing: [...new Set(missing)],
  linked: linked.length,
  notFound,
  start: start ? start.id : null,
};
