/* figma-screens.ts: puts built screens on a Figma page as SVG, for a client whose Figma connection has no capture tool
   (issue #89; docs/figma-round-trip.md, trial of 2026-12-14). Each screen is opened in Chrome at its frame's size and
   drawn as one SVG: boxes as rectangles (fill, border, corners), each line of text as a text element (Figma's SVG
   import makes it a text layer in the same family), icons as nested SVG. An element's `data-figma` becomes its layer's
   name, and `data-to` (a frame name) a prototype link, listed in links.json for the script that sets them.

     node scripts/figma-screens.ts shoot --list <screens.json> --out <folder> [--base http://127.0.0.1:5190]
       screens.json: [{ "name": "page:values@pc", "path": "/wireframes?screen=values", "width": 1440, "height": 900 }]
       writes <out>/<n>.svg per screen (n: its place in the list), <out>/links.json and <out>/shoot.json
     node scripts/figma-screens.ts upload --out <folder> --urls <urls.json>
       urls.json: ["<submitUrl>", ...] from Figma's upload_assets, one per screen in list order; POSTs each SVG with
       the frame's name as its file name, so the frame Figma makes is named after it. Writes <out>/uploads.json.

   A text's weight does not survive Figma's SVG import (500 arrives as Regular, 600 as Bold), so a text whose weight is
   not 400 carries it in its layer name (`w600`); the fix-up script run with use_figma sets the style and names the
   layer by its words. */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

/* drawPage runs in the page, not in Node: this project's Node scripts are typed without the DOM (tsconfig.node.json),
   so its browser names are declared here, loosely. */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Element = any;
type Text = any;
type CSSStyleDeclaration = any;
type DOMRect = any;
declare const document: any, Node: any, getComputedStyle: any;
declare const SVGSVGElement: any,
  SVGElement: any,
  HTMLInputElement: any,
  HTMLTextAreaElement: any,
  HTMLSelectElement: any;

interface Shot {
  name: string;
  path: string;
  width?: number;
  height?: number;
  /** Pressed in turn before the picture is taken: CSS selectors (src/lib/program/frames.ts). */
  press?: string[];
}

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string, d?: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1]! : d;
};

/* Runs in the page: the document as one SVG string, and the links. Kept self-contained: Playwright sends its text. */
function drawPage(frameName: string) {
  const W = document.documentElement.clientWidth;
  const H = document.documentElement.clientHeight;
  const out: string[] = [];
  const later: Element[] = [];
  const links: { layer: string; to: string }[] = [];
  const used = new Map<string, number>();
  let gradients = 0;
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const uniq = (name: string) => {
    const n = (used.get(name) || 0) + 1;
    used.set(name, n);
    return n === 1 ? name : `${name} ${n}`;
  };
  const col = (c: string): [string, number] | null => {
    const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?\)/.exec(c);
    if (!m) return null;
    let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (a <= 0.001) return null;
    const hex = [m[1], m[2], m[3]]
      .map((v) => Math.round(parseFloat(v!)).toString(16).padStart(2, '0'))
      .join('');
    return ['#' + hex, Math.round(a * 1000) / 1000];
  };
  const r2 = (n: number) => Math.round(n * 100) / 100;
  type Box = { x: number; y: number; w: number; h: number };
  const clipOf = (el: Element): Box => {
    let c: Box = { x: 0, y: 0, w: W, h: H };
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const r = p.getBoundingClientRect();
        const x = Math.max(c.x, r.left),
          y = Math.max(c.y, r.top);
        c = { x, y, w: Math.min(c.x + c.w, r.right) - x, h: Math.min(c.y + c.h, r.bottom) - y };
      }
    }
    return c;
  };
  const opacityOf = (el: Element) => {
    let o = 1;
    for (let p: Element | null = el; p; p = p.parentElement)
      o *= parseFloat(getComputedStyle(p).opacity);
    return o;
  };
  const px = (v: string, w: number, h: number) =>
    v.endsWith('%') ? (Math.min(w, h) * parseFloat(v)) / 100 : parseFloat(v) || 0;
  const roundRect = (x: number, y: number, w: number, h: number, rr: number[]) => {
    const [a, b, c, d] = rr.map((r) => Math.min(r, w / 2, h / 2));
    return `M${r2(x + a!)} ${r2(y)}H${r2(x + w - b!)}${b ? `A${r2(b)} ${r2(b)} 0 0 1 ${r2(x + w)} ${r2(y + b)}` : ''}V${r2(y + h - c!)}${c ? `A${r2(c)} ${r2(c)} 0 0 1 ${r2(x + w - c)} ${r2(y + h)}` : ''}H${r2(x + d!)}${d ? `A${r2(d)} ${r2(d)} 0 0 1 ${r2(x)} ${r2(y + h - d)}` : ''}V${r2(y + a!)}${a ? `A${r2(a)} ${r2(a)} 0 0 1 ${r2(x + a)} ${r2(y)}` : ''}Z`;
  };
  const ctx = document.createElement('canvas').getContext('2d')!;
  const families: Record<string, string> = {
    'Inter Variable': 'Inter',
    'Noto Sans KR Variable': 'Noto Sans KR',
    'JetBrains Mono Variable': 'JetBrains Mono',
  };
  const familyOf = (s: CSSStyleDeclaration, text: string) => {
    const first = s.fontFamily
      .split(',')[0]!
      .trim()
      .replace(/^['"]|['"]$/g, '');
    const fam = families[first] || first;
    if (fam === 'Inter' && /[ㄱ-힝]/.test(text)) return 'Noto Sans KR';
    return fam;
  };
  const textLine = (
    s: CSSStyleDeclaration,
    text: string,
    x: number,
    top: number,
    height: number,
    o: number,
  ) => {
    const c = col(s.color);
    if (!c || !text.trim()) return;
    ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const m = ctx.measureText('Hg가');
    const asc = m.fontBoundingBoxAscent,
      desc = m.fontBoundingBoxDescent;
    const base = top + (height - (asc + desc)) / 2 + asc;
    const w = parseInt(s.fontWeight, 10);
    const ls =
      s.letterSpacing === 'normal' ? '' : ` letter-spacing="${parseFloat(s.letterSpacing)}"`;
    const op = c[1] * o < 0.999 ? ` fill-opacity="${r2(c[1] * o)}"` : '';
    out.push(
      `<text${w !== 400 ? ` id="w${w}"` : ''} x="${r2(x)}" y="${r2(base)}" font-family="${familyOf(s, text)}" font-size="${parseFloat(s.fontSize)}" font-weight="${w}"${ls} fill="${c[0]}"${op} xml:space="preserve">${esc(text)}</text>`,
    );
  };
  const drawText = (node: Text, el: Element, clip: Box, o: number) => {
    const s = getComputedStyle(el);
    const t = node.data;
    const range = document.createRange();
    let line = '',
      lx = 0,
      ltop = 0,
      lh = 0,
      lright = 0;
    const flush = () => {
      if (
        line &&
        ltop + lh / 2 >= clip.y &&
        ltop + lh / 2 <= clip.y + clip.h &&
        lx < clip.x + clip.w &&
        lright > clip.x
      )
        textLine(s, line.replace(/\s+/g, ' ').replace(/\s+$/, ''), lx, ltop, lh, o);
      line = '';
    };
    for (let i = 0; i < t.length; i++) {
      const code = t.charCodeAt(i);
      const n = code >= 0xd800 && code <= 0xdbff ? 2 : 1;
      range.setStart(node, i);
      range.setEnd(node, i + n);
      const rects = range.getClientRects();
      const r = rects[0];
      if (!r || r.width === 0) {
        if (line && /\s/.test(t[i]!)) line += ' ';
        i += n - 1;
        continue;
      }
      if (!line || Math.abs(r.top - ltop) > r.height / 2) {
        flush();
        lx = r.left;
        ltop = r.top;
        lh = r.height;
      }
      line += t.slice(i, i + n);
      lright = r.right;
      i += n - 1;
    }
    flush();
  };
  const drawBox = (el: Element, s: CSSStyleDeclaration, r: DOMRect, clip: Box, o: number) => {
    let x = r.left,
      y = r.top,
      w = r.width,
      h = r.height;
    const x2 = Math.min(x + w, clip.x + clip.w),
      y2 = Math.min(y + h, clip.y + clip.h);
    x = Math.max(x, clip.x);
    y = Math.max(y, clip.y);
    w = x2 - x;
    h = y2 - y;
    if (w <= 0.5 || h <= 0.5) return;
    const rr = [
      s.borderTopLeftRadius,
      s.borderTopRightRadius,
      s.borderBottomRightRadius,
      s.borderBottomLeftRadius,
    ].map((v) => px(v, r.width, r.height));
    const bg = col(s.backgroundColor);
    const shape = (inset: number) =>
      rr.every((v) => v === 0)
        ? `<rect x="${r2(x + inset)}" y="${r2(y + inset)}" width="${r2(w - 2 * inset)}" height="${r2(h - 2 * inset)}"`
        : rr.every((v) => v === rr[0])
          ? `<rect x="${r2(x + inset)}" y="${r2(y + inset)}" width="${r2(w - 2 * inset)}" height="${r2(h - 2 * inset)}" rx="${r2(Math.max(0, Math.min(rr[0]! - inset, (w - 2 * inset) / 2, (h - 2 * inset) / 2)))}"`
          : `<path d="${roundRect(
              x + inset,
              y + inset,
              w - 2 * inset,
              h - 2 * inset,
              rr.map((v) => Math.max(0, v - inset)),
            )}"`;
    if (bg)
      out.push(
        `${shape(0)} fill="${bg[0]}"${bg[1] * o < 0.999 ? ` fill-opacity="${r2(bg[1] * o)}"` : ''}/>`,
      );
    // linear gradients over the ground colour, the last layer lowest; stops without positions, spread evenly
    const topLevel = (t: string) => {
      const parts: string[] = [];
      let depth = 0,
        from = 0;
      for (let i = 0; i < t.length; i++) {
        if (t[i] === '(') depth++;
        else if (t[i] === ')') depth--;
        else if (t[i] === ',' && depth === 0) {
          parts.push(t.slice(from, i).trim());
          from = i + 1;
        }
      }
      parts.push(t.slice(from).trim());
      return parts;
    };
    if (s.backgroundImage && s.backgroundImage !== 'none')
      for (const layer of topLevel(s.backgroundImage).reverse()) {
        const m = /^linear-gradient\((.*)\)$/.exec(layer);
        if (!m) continue;
        const args = topLevel(m[1]!);
        let deg = 180;
        const dir = args[0]!;
        if (/^to /.test(dir) || /deg$/.test(dir)) {
          args.shift();
          deg = /deg$/.test(dir)
            ? parseFloat(dir)
            : ((
                { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 } as Record<
                  string,
                  number
                >
              )[dir] ?? 180);
        }
        // a transparent stop takes its neighbour's colour at no opacity, as CSS mixes it
        const raw = args.map((a) => col(a.replace(/\s+[\d.]+(%|px)$/, '')));
        const stops = raw.map(
          (c, i): [string, number] => c || [(raw[i - 1] || raw[i + 1] || ['#000000'])[0], 0],
        );
        if (stops.length < 2) continue;
        const a = (deg * Math.PI) / 180;
        const id = `grad${gradients++}`;
        const [sx, sy] = [Math.sin(a) / 2, Math.cos(a) / 2];
        out.push(
          `<defs><linearGradient id="${id}" x1="${r2(0.5 - sx)}" y1="${r2(0.5 + sy)}" x2="${r2(0.5 + sx)}" y2="${r2(0.5 - sy)}">${stops
            .map(
              (c, i) =>
                `<stop offset="${r2(i / (stops.length - 1))}" stop-color="${c[0]}" stop-opacity="${r2(c[1] * o)}"/>`,
            )
            .join('')}</linearGradient></defs>`,
          `${shape(0)} fill="url(#${id})"/>`,
        );
      }
    const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).map((k) => ({
      w:
        s[`border${k}Style`] === 'none' || s[`border${k}Style`] === 'hidden'
          ? 0
          : parseFloat(s[`border${k}Width`]),
      c: col(s[`border${k}Color`]),
    }));
    const same = sides.every(
      (b) => b.w === sides[0]!.w && b.c?.[0] === sides[0]!.c?.[0] && b.c?.[1] === sides[0]!.c?.[1],
    );
    if (same && sides[0]!.w > 0 && sides[0]!.c) {
      const b = sides[0]!;
      out.push(
        `${shape(b.w / 2)} fill="none" stroke="${b.c![0]}" stroke-width="${b.w}"${b.c![1] * o < 0.999 ? ` stroke-opacity="${r2(b.c![1] * o)}"` : ''}/>`,
      );
    } else {
      sides.forEach((b, i) => {
        if (!b.w || !b.c) return;
        const [sx, sy, sw, sh] =
          i === 0
            ? [x, y, w, b.w]
            : i === 1
              ? [x + w - b.w, y, b.w, h]
              : i === 2
                ? [x, y + h - b.w, w, b.w]
                : [x, y, b.w, h];
        out.push(
          `<rect x="${r2(sx)}" y="${r2(sy)}" width="${r2(sw)}" height="${r2(sh)}" fill="${b.c[0]}"${b.c[1] * o < 0.999 ? ` fill-opacity="${r2(b.c[1] * o)}"` : ''}/>`,
        );
      });
    }
  };
  const drawSvg = (el: any, s: CSSStyleDeclaration, r: DOMRect, o: number) => {
    const c = el.cloneNode(true);
    const color = s.color;
    const inner = c.innerHTML.replace(/currentColor/g, col(color)?.[0] || '#000');
    const stroke =
      s.stroke === 'none'
        ? 'none'
        : col(s.stroke === 'currentcolor' ? color : s.stroke)?.[0] || 'none';
    const fill =
      s.fill === 'none' ? 'none' : col(s.fill === 'currentcolor' ? color : s.fill)?.[0] || 'none';
    const vb = el.getAttribute('viewBox') || `0 0 ${r.width} ${r.height}`;
    // a turned icon (an open tree row's chevron, turned by its holder) keeps its turn, about its centre
    let turn = 0;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const m = /^matrix\(([-\d.e]+), ([-\d.e]+),/.exec(getComputedStyle(e).transform);
      if (m) turn += (Math.atan2(+m[2]!, +m[1]!) * 180) / Math.PI;
    }
    turn = Math.round(turn) % 360;
    if (turn)
      out.push(
        `<g transform="rotate(${turn} ${r2(r.left + r.width / 2)} ${r2(r.top + r.height / 2)})">`,
      );
    out.push(
      `<svg x="${r2(r.left)}" y="${r2(r.top)}" width="${r2(r.width)}" height="${r2(r.height)}" viewBox="${vb}" preserveAspectRatio="${el.getAttribute('preserveAspectRatio') || 'xMidYMid meet'}" fill="${fill}" stroke="${stroke}" stroke-width="${parseFloat(s.strokeWidth) || 2}" stroke-linecap="${s.strokeLinecap}" stroke-linejoin="${s.strokeLinejoin}"${o < 0.999 ? ` opacity="${r2(o)}"` : ''}>${inner}</svg>`,
    );
    if (turn) out.push('</g>');
  };
  const drawField = (el: any, s: CSSStyleDeclaration, r: DOMRect, o: number) => {
    const isSel = el instanceof HTMLSelectElement;
    const type = el.type;
    if (!isSel && ['checkbox', 'radio', 'range', 'color', 'hidden'].includes(type)) return;
    const value = isSel ? el.options[el.selectedIndex]?.text || '' : el.value;
    const ph = !value && !isSel ? el.placeholder : '';
    const text = value || ph;
    if (!text) return;
    const st = ph ? getComputedStyle(el, '::placeholder') : s;
    const left = r.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth);
    textLine(
      Object.assign(Object.create(s), {
        color: st.color,
        fontFamily: s.fontFamily,
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        letterSpacing: s.letterSpacing,
      }),
      text,
      left,
      r.top,
      r.height,
      o,
    );
  };
  const walk = (el: Element, deferred: boolean) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return;
    if (
      !deferred &&
      (s.position === 'absolute' || s.position === 'fixed') &&
      parseInt(s.zIndex || '0', 10) > 0
    ) {
      later.push(el);
      return;
    }
    const r = el.getBoundingClientRect();
    const clip = clipOf(el);
    const o = opacityOf(el);
    if (o < 0.01) return;
    // a link with no name of its own is named after where it leads
    const to = el.getAttribute('data-to');
    const name =
      el.getAttribute('data-figma') || (to ? 'link:' + to.replace(/^page:|@pc$/g, '') : null);
    if (name) {
      const id = uniq(name);
      out.push(`<g id="${esc(id)}">`);
      if (to) links.push({ layer: id, to });
    }
    if (el instanceof SVGSVGElement) {
      drawBox(el, s, r, clip, o);
      if (
        r.width > 0 &&
        r.right > clip.x &&
        r.left < clip.x + clip.w &&
        r.bottom > clip.y &&
        r.top < clip.y + clip.h
      )
        drawSvg(el, s, r, o);
    } else if (!(el instanceof SVGElement)) {
      drawBox(el, s, r, clip, o);
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      )
        drawField(el, s, r, o);
      else
        for (const n of Array.from(el.childNodes) as any[]) {
          if (n.nodeType === Node.TEXT_NODE) drawText(n as Text, el, clip, o);
          else if (n.nodeType === Node.ELEMENT_NODE) walk(n as Element, false);
        }
    }
    if (name) out.push('</g>');
  };
  const bodyBg =
    col(getComputedStyle(document.body).backgroundColor) ||
    col(getComputedStyle(document.documentElement).backgroundColor);
  out.push(
    `<rect id="ground" x="0" y="0" width="${W}" height="${H}" fill="${bodyBg?.[0] || '#ffffff'}"/>`,
  );
  walk(document.body, false);
  for (let i = 0; i < later.length; i++) walk(later[i]!, true);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out.join('')}</svg>`;
  return { svg, links: links.map((l) => ({ frame: frameName, ...l })) };
}

async function shoot() {
  const list: Shot[] = JSON.parse(fs.readFileSync(opt('list')!, 'utf8'));
  const out = opt('out')!;
  const base = opt('base', 'http://127.0.0.1:5190')!;
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const allLinks: unknown[] = [];
  const report: unknown[] = [];
  for (const [n, shot] of list.entries()) {
    const page = await browser.newPage({
      viewport: { width: shot.width || 1440, height: shot.height || 900 },
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(base + shot.path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    for (const at of shot.press ?? []) {
      await page.locator(at).first().click();
      await page.waitForTimeout(400);
    }
    // a dialog focuses its first control on open; a picture shows the screen at rest, without that ring
    await page.evaluate(() => (document.activeElement as { blur?: () => void } | null)?.blur?.());
    await page.waitForTimeout(150);
    const { svg, links } = await page.evaluate(drawPage, shot.name);
    fs.writeFileSync(path.join(out, `${n}.svg`), svg);
    allLinks.push(...links);
    report.push({ n, name: shot.name, bytes: svg.length, links: links.length, errors });
    await page.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'links.json'), JSON.stringify(allLinks, null, 1));
  fs.writeFileSync(path.join(out, 'shoot.json'), JSON.stringify({ list, report }, null, 1));
  for (const r of report as {
    n: number;
    name: string;
    bytes: number;
    links: number;
    errors: string[];
  }[])
    console.log(
      `${r.n} ${r.name} ${Math.round(r.bytes / 1024)} KB, ${r.links} links${r.errors.length ? ', errors: ' + r.errors.join(' | ') : ''}`,
    );
}

async function upload() {
  const out = opt('out')!;
  const { list } = JSON.parse(fs.readFileSync(path.join(out, 'shoot.json'), 'utf8')) as {
    list: Shot[];
  };
  const urls: string[] = JSON.parse(fs.readFileSync(opt('urls')!, 'utf8'));
  const only = opt('only');
  const picks = only ? only.split(',').map(Number) : list.map((_, i) => i);
  if (urls.length !== picks.length)
    throw new Error(`${picks.length} screens but ${urls.length} upload addresses`);
  const done: unknown[] = [];
  for (const [k, n] of picks.entries()) {
    const shot = list[n]!;
    const form = new FormData();
    form.append(
      'file',
      new Blob([fs.readFileSync(path.join(out, `${n}.svg`))], { type: 'image/svg+xml' }),
      `${shot.name}.svg`,
    );
    const res = await fetch(urls[k]!, { method: 'POST', body: form });
    const body = (await res.json()) as Record<string, unknown>;
    done.push({ n, name: shot.name, ...body });
    console.log(`${n} ${shot.name} ${res.status} ${body.placedOnNodeId || JSON.stringify(body)}`);
  }
  const file = path.join(out, 'uploads.json');
  const before = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  fs.writeFileSync(file, JSON.stringify([...before, ...done], null, 1));
}

if (cmd === 'shoot') await shoot();
else if (cmd === 'upload') await upload();
else
  console.log('usage: node scripts/figma-screens.ts shoot|upload ... (see the head of this file)');
