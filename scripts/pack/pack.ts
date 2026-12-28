// Packs a page made with the layout system (a deck: Layout.deck, or any page of templates) into one HTML file that opens
// from any folder by double-click: stylesheets and scripts inlined, the fonts the page uses embedded, every picture
// embedded at web weight. Names no project.
//
// usage (from anywhere; paths as on this PC):
//   node scripts/pack/pack.ts <page.html> --out <file.html> [--large <px>] [--media <folder>] [--small-only]
//
//   <page.html>  the page as it opens from disk, loading the design system by relative path
//   --large      the long side of the large version of each picture, the one a picture opens on: 1600 by default (the user's
//                choice, 2026-12-11: an opened picture is at most 88% of the screen, about 1700 px on a 1920 screen). The
//                small version is media-to-web's own, 480. Without --media the pictures the page shows are prepared with
//                the media-to-web skill (its script is found in the Claude skills folder of this PC, or at $MEDIA_TO_WEB)
//                into a temporary folder, with these sizes.
//   --media      a folder the media-to-web skill already wrote for the page's pictures (<name>.thumb.webp, <name>.full.webp
//                and manifest.json), used as it is: --large then does not apply. Every picture the page shows is looked up
//                there by its file name. A picture with no entry is embedded as it is and listed, so a forgotten run shows.
//   --small-only embed only the small version of each picture: the opened view shows the small one too. For a file that
//                must stay light; the size it saves is printed either way.
//
// How: the page is opened once in Microsoft Edge (Playwright) with every page of the deck built, so that what the page's
// own code computes (which pictures, which letters) is known. Then:
//   - each <link rel="stylesheet"> becomes a <style>; url() in it becomes a data: address. A @font-face whose file the
//     page never asked for (with every caption written out, so letters that appear only when a picture is opened count)
//     is left out: the Korean font is split into a hundred small files and a page needs a few dozen.
//   - each <script src> becomes an inline <script>.
//   - after the browser build (public/lib/design-system.js), one line gives Layout.media the embedded files: a picture
//     shown in a box wider than its small version gets the large one as its source; every picture opens on its large one
//     (data-full), and the others it pages through (more) get theirs. Other images the page writes (the office's mark)
//     are swapped in Layout.page's html.
// The page's own files are not changed. The result is checked by check-packed.ts beside this file.
//
// The media-to-web skill is Python: it is run as an external process (uv), as before.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { call, launch } from '../check/edge.ts';

const MIME: Record<string, string> = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
};
// what Python's mimetypes gave for the other kinds a page may carry
const MIME_MORE: Record<string, string> = {
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.avif': 'image/avif',
  '.ico': 'image/vnd.microsoft.icon',
  '.css': 'text/css',
  '.js': 'text/javascript',
};

function dataUrl(file: string): string {
  const ext = path.extname(file).toLowerCase();
  const mime = MIME[ext] ?? MIME_MORE[ext] ?? 'application/octet-stream';
  return `data:${mime};base64,` + fs.readFileSync(file).toString('base64');
}

/** The file a file: address names, on any system (`file:///C:/…` on Windows, `file:///Users/…` on macOS). */
function toPath(url: string): string {
  return path.resolve(fileURLToPath(url));
}

/** Text as Python's read_text reads it: universal newlines. */
function readText(file: string): string {
  return fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
}

/** Text as Python's write_text writes it: newlines as the platform's. */
function writeText(file: string, text: string): void {
  fs.writeFileSync(file, os.EOL === '\n' ? text : text.replaceAll('\n', os.EOL), 'utf8');
}

/** JSON as Python's json.dumps(ensure_ascii=False) writes it: ", " and ": " between items. */
function pyJson(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v)) return '[' + v.map(pyJson).join(', ') + ']';
  if (typeof v === 'object')
    return (
      '{' +
      Object.entries(v)
        .map(([k, x]) => JSON.stringify(k) + ': ' + pyJson(x))
        .join(', ') +
      '}'
    );
  return JSON.stringify(v);
}

/** Python's str.strip(chars). */
function strip(s: string, chars: string): string {
  let a = 0,
    b = s.length;
  while (a < b && chars.includes(s[a]!)) a++;
  while (b > a && chars.includes(s[b - 1]!)) b--;
  return s.slice(a, b);
}

// What the page shows, read from the built page: every picture (as the page's code wrote its address, with the widest box
// it stands in, in page px), the images outside pictures, and the font files asked for once every caption is written out.
const PROBE = String.raw`async () => {
  const pics = {}, other = new Set();
  const note = (raw, w) => { if (!raw || raw.startsWith('data:')) return; pics[raw] = Math.max(pics[raw] || 0, w); };
  document.querySelectorAll('.layout-page').forEach(page => {
    const k = page.getBoundingClientRect().width / page.offsetWidth || 1;
    page.querySelectorAll('.layout-picture').forEach(box => {
      const img = box.querySelector('img'); if (img) note(img.getAttribute('src'), box.getBoundingClientRect().width / k);
      try { JSON.parse(box.dataset.more || '[]').forEach(m => note(m.src, 0)); } catch (e) {}
    });
  });
  document.querySelectorAll('img').forEach(img => { const raw = img.getAttribute('src'); if (raw && !img.closest('.layout-picture') && !raw.startsWith('data:')) other.add(raw); });
  /* the captions, so their letters ask for their font files too */
  const alts = [...document.querySelectorAll('img')].map(i => i.alt);
  document.querySelectorAll('.layout-picture[data-more]').forEach(b => { try { JSON.parse(b.dataset.more).forEach(m => alts.push(m.alt || '')); } catch (e) {} });
  const probe = document.createElement('div'); probe.className = 'layout-viewer__caption'; probe.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  probe.textContent = alts.join(' '); document.body.appendChild(probe);
  await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); await document.fonts.ready;
  probe.remove();
  return { pics, other: [...other] };
}`;

// Layout.media (src/lib/layout/layout.ts) takes the embedded files: h.picture writes them for the pictures, Layout.page
// for the other images. Set right after the browser build, before any page code runs.
const HOOK = `<script>
/* packed (scripts/pack/pack.ts): the files the page's pictures stand for, embedded */
window.Layout.media = %s;
</script>`;

type Made = { file: string; w: number };
type Manifest = Record<string, { made: Record<string, Made> }>;
type Picture = { small: string; full: string | null; big: boolean };

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'tmp'));
function cleanup(): void {
  fs.rmSync(scratch, { recursive: true, force: true });
}
/** Python's sys.exit(message): the message on stderr, exit code 1. */
function die(message: string): never {
  cleanup();
  console.error(message);
  process.exit(1);
}

/** The two weights of the given pictures, made by the media-to-web skill with the large side at `large`. */
function prepare(files: string[], large: number, folder: string): Manifest {
  const tool =
    process.env.MEDIA_TO_WEB ||
    path.join(os.homedir(), '.claude', 'skills', 'media-to-web', 'scripts', 'media_to_web.py');
  if (!fs.existsSync(tool))
    die(
      `the media-to-web skill is not on this PC (${tool}); install it, set MEDIA_TO_WEB, or give --media`,
    );
  const config = path.join(folder, 'media.yaml');
  writeText(config, `image:\n  full: ${large}\n`);
  const r = spawnSync(
    'uv',
    [
      'run',
      '--no-project',
      '--with',
      'pillow',
      '--with',
      'imageio-ffmpeg',
      '--with',
      'pyyaml',
      'python',
      '-X',
      'utf8',
      tool,
      ...files,
      '--out',
      folder,
      '--config',
      config,
    ],
    { encoding: 'utf8', maxBuffer: 1 << 28 },
  );
  if (r.status !== 0)
    die('media-to-web stopped:\n' + ((r.stdout ?? '') + (r.stderr ?? '')).trim().slice(-1500));
  return JSON.parse(readText(path.join(folder, 'manifest.json'))) as Manifest;
}

let a;
try {
  a = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      media: { type: 'string' },
      'small-only': { type: 'boolean', default: false },
      large: { type: 'string', default: '1600' },
    },
  });
} catch (e) {
  console.error(String((e as Error).message ?? e));
  cleanup();
  process.exit(2);
}
const pageArg = a.positionals[0];
const large = Number(a.values.large);
if (
  pageArg === undefined ||
  a.positionals.length > 1 ||
  !a.values.out ||
  !Number.isInteger(large)
) {
  console.error(
    'usage: pack.ts <page.html> --out <file.html> [--large <px>] [--media <folder>] [--small-only]',
  );
  cleanup();
  process.exit(2);
}
const smallOnly = a.values['small-only'];
const page = path.resolve(pageArg);
const out = path.resolve(a.values.out);
const base = path.dirname(page);
let media = a.values.media ? path.resolve(a.values.media) : null;
let manifest: Manifest = media
  ? (JSON.parse(readText(path.join(media, 'manifest.json'))) as Manifest)
  : {};
let html = readText(page);

const b = await launch();
const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs: string[] = [];
const asked: string[] = [];
pg.on('pageerror', (e) => errs.push(String(e.message ?? e)));
pg.on('request', (r) => asked.push(r.url()));
await pg.goto(pathToFileURL(page).href);
await pg.waitForTimeout(1200);
const seen = (await pg.evaluate(call(PROBE))) as { pics: Record<string, number>; other: string[] };
await b.close();
if (errs.length) die('the page has script errors: ' + errs.join('; '));
const usedFonts = new Set(
  asked
    .filter((u) => u.startsWith('file:') && /\.(woff2?|ttf|otf)$/.test(new URL(u).pathname))
    .map(toPath),
);

// stylesheets: url() inlined; @font-face blocks of unused files left out
function cssInline(cssPath: string): string {
  let css = readText(cssPath);
  const dir = path.dirname(cssPath);
  css = css.replace(/@font-face\s*\{[^}]*\}\s*/g, (m0) => {
    const urls = [...m0.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]!);
    const files = urls
      .filter((u) => !strip(u, '\'" ').startsWith('data:'))
      .map((u) => path.resolve(dir, strip(u, '\'" ')));
    return files.some((f) => usedFonts.has(f)) ? m0 : '';
  });
  css = css.replace(/url\(([^)]+)\)/g, (m0, g1: string) => {
    const u = strip(g1, '\'" ');
    if (['data:', '#', 'http:', 'https:'].some((p) => u.startsWith(p))) return m0;
    const f = path.resolve(dir, u);
    if (!fs.existsSync(f)) die(`${path.basename(cssPath)}: url(${u}) is not there`);
    return `url("${dataUrl(f)}")`;
  });
  // fonts.css brings a stylesheet per family
  return css.replace(/@import '(\.[^']+)';/g, (_, file: string) =>
    cssInline(path.resolve(dir, file)),
  );
}

const sizes = { code: 0, fonts: 0, pictures: 0, 'other images': 0 };
html = html.replace(/<link\s+rel="stylesheet"\s+href="[^"]+"\s*\/?>/g, (m0) => {
  const href = /href="([^"]+)"/.exec(m0)![1]!;
  const css = cssInline(path.resolve(base, href));
  return `<style>/* ${href} */\n${css}</style>`;
});

if (!media && Object.keys(seen.pics).length) {
  const files = [...new Set(Object.keys(seen.pics).map((raw) => path.resolve(base, raw)))].sort(
    (x, y) => (x.toLowerCase() < y.toLowerCase() ? -1 : x.toLowerCase() > y.toLowerCase() ? 1 : 0),
  );
  const missing = files.filter((f) => !fs.existsSync(f));
  if (missing.length) die('a picture is not there: ' + missing.join(', '));
  media = scratch;
  manifest = prepare(files, large, media);
  console.log(`pictures prepared with media-to-web: small 480, large ${large}`);
}
const pictures: Record<string, Picture> = {};
const other: Record<string, string> = {};
const listed: string[] = [];
for (const [raw, box] of Object.entries(seen.pics)) {
  const f = path.resolve(base, raw);
  const row = manifest[path.basename(f)];
  const thumb = row?.made.thumb;
  const fullRow = row?.made.full;
  if (media && thumb && fullRow) {
    const small = dataUrl(path.join(media, thumb.file));
    const full = smallOnly ? null : dataUrl(path.join(media, fullRow.file));
    const big = !smallOnly && box > thumb.w + 1;
    pictures[raw] = { small, full, big };
    sizes.pictures += small.length + (full ?? '').length;
  } else {
    if (!fs.existsSync(f)) die(`a picture is not there: ${raw}`);
    const d = dataUrl(f);
    pictures[raw] = { small: d, full: null, big: false };
    sizes.pictures += d.length;
    listed.push(`${raw} (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
  }
}
for (const raw of seen.other) {
  const f = path.resolve(base, raw);
  if (!fs.existsSync(f)) die(`an image is not there: ${raw}`);
  other[raw] = dataUrl(f);
  sizes['other images'] += other[raw].length;
}
const hook = HOOK.replace('%s', () => pyJson({ pictures, other }));

const found: string[] = [];
html = html.replace(/<script\s+src="([^"]+)"\s*>\s*<\/script>/g, (_m0, src: string) => {
  const file = path.resolve(base, src);
  const js = readText(file).replaceAll('</script', '<\\/script');
  let tag = `<script>/* ${src} */\n${js}\n</script>`;
  if (path.basename(file) === 'design-system.js' && path.basename(path.dirname(file)) === 'lib') {
    found.push(src);
    tag += '\n' + hook;
  }
  return tag;
});
if (!found.length)
  die(
    'the page does not load lib/design-system.js (the browser build): it is not a page of the layout system',
  );

fs.mkdirSync(path.dirname(out), { recursive: true });
writeText(out, html);
const total = fs.statSync(out).size;
sizes.fonts = [...usedFonts]
  .filter((f) => fs.existsSync(f))
  .reduce((s, f) => s + dataUrl(f).length, 0);
sizes.code = total - sizes.fonts - sizes.pictures - sizes['other images'];
console.log(`packed: ${path.basename(out)}, ${(total / 1e6).toFixed(1)} MB`);
console.log(
  '  ' +
    Object.entries(sizes)
      .map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)} MB`)
      .join(', '),
);
console.log(
  `  ${Object.keys(pictures).length} pictures (${Object.values(pictures).filter((v) => v.big).length} shown large), ${usedFonts.size} font files`,
);
if (listed.length) console.log('  embedded as they are (no media entry): ' + listed.join(', '));
cleanup();
