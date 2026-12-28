/* hsv.ts: a colour as the plane and the strip of a colour picker have it: hue (0 to 360), saturation and brightness (0 to
   1). Used by color-picker.ts and the React ColorPicker. No DOM. */

/** `#rgb` or `#rrggbb` as hue, saturation and brightness; null for anything else. */
export function hexToHsv(text: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b),
    d = max - Math.min(r, g, b);
  const hue = !d
    ? 0
    : max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return [Math.round(hue * 60 + 360) % 360, max ? d / max : 0, max];
}

/** Hue, saturation and brightness as `#RRGGBB`. */
export function hsvToHex(h: number, s: number, v: number): string {
  const k = (n: number) => (n + h / 60) % 6;
  const c = (n: number) => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return (
    '#' +
    [5, 3, 1]
      .map((n) =>
        Math.round(c(n) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  );
}
