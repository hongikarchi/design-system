/* read-values.ts: what a value of the design system comes to on the page, read from an element nobody sees. */
import { UI } from '../ui/ui';
import type { Token } from './value-row';

/* No transition: with reduced motion ui.css gives every element one of 1 ms, and what is read right after a change
   would still be what it was before (#510) */
export const UNSEEN =
  'position:absolute;visibility:hidden;pointer-events:none;transition:none!important';

const hex2 = (n: number) =>
  Math.round(Math.max(0, Math.min(255, n)))
    .toString(16)
    .padStart(2, '0');

/** Puts that element on the page; what comes back reads from it. */
export const valueReader = () => {
  const probe = document.createElement('i');
  probe.style.cssText = UNSEEN;
  /* what the values are read from: it wears an open project's, as its samples do */
  probe.className = 'is-worn';
  probe.dataset.roleHost = '';
  document.body.append(probe);

  /* the value as it comes to, every reference followed: the same text is the same colour, so it is worked out once */
  const readColor = (path: string): { hex: string; text: string } =>
    colourOf(rawValue(path) || `var(${UI.cssVar(path)})`);
  const colours = new Map<string, { hex: string; text: string }>();
  const colourOf = (css: string): { hex: string; text: string } => {
    /* a text that reads the place it stands in is asked each time */
    if (/var\(|current|light-dark|inherit/i.test(css)) return workOut(css);
    const known = colours.get(css) ?? workOut(css);
    colours.set(css, known);
    return known;
  };
  const workOut = (css: string): { hex: string; text: string } => {
    probe.style.color = '';
    probe.style.color = css;
    const c = getComputedStyle(probe).color;
    let m = c.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/),
      r: number,
      g: number,
      b: number,
      a = 1;
    if (m) {
      [r, g, b] = [+m[1]!, +m[2]!, +m[3]!];
      if (m[4] !== undefined) a = +m[4];
    } else if ((m = c.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)/))) {
      [r, g, b] = [+m[1]! * 255, +m[2]! * 255, +m[3]! * 255];
      if (m[4] !== undefined) a = +m[4];
    } else return { hex: '#000000', text: c };
    const hex = '#' + hex2(r) + hex2(g) + hex2(b);
    return { hex, text: a < 1 ? `${hex} ${Math.round(a * 100)}%` : hex };
  };
  const rawValue = (path: string) =>
    getComputedStyle(probe).getPropertyValue(UI.cssVar(path)).trim();
  /* a size as { n, unit }: the unit the value was written in, or rem when it is computed */
  const readSize = (path: string): { n: number; unit: string } => {
    const raw = rawValue(path),
      m = raw.match(/^(-?[\d.]+)(rem|px|ms|s)?$/);
    if (m)
      return {
        n: +m[1]!,
        unit: m[2] || (/^draw\/size-deck-k/.test(path) ? 'x' : /^draw\//.test(path) ? 'mm' : 'rem'),
      };
    probe.style.width = `var(${UI.cssVar(path)})`;
    const px = parseFloat(getComputedStyle(probe).width) || 0;
    probe.style.width = '';
    return {
      n:
        Math.round((px / parseFloat(getComputedStyle(document.documentElement).fontSize)) * 1000) /
        1000,
      unit: 'rem',
    };
  };
  const display = (t: Token): string => {
    if (t.type === 'color') return readColor(t.path).text;
    if (t.type === 'size' || t.type === 'time') {
      const s = readSize(t.path);
      return s.unit === 'rem' ? `${s.n}rem` : `${s.n}${s.unit}`;
    }
    return rawValue(t.path);
  };

  return { readColor, colourOf, rawValue, readSize, display };
};
