/// <reference types="node" />
import fs from 'node:fs';
import { expect, test } from 'vitest';
import { iconDefs } from '../src/lib/ui/icons';

// The browser's own select, date and time fields carry the marks of our select and pickers. A stylesheet cannot read
// icons.ts, so form.css holds copies of their shapes: here they are held to the icons.

const form = fs.readFileSync('src/lib/ui/topics/form.css', 'utf8');
/** the shapes of the picture that the rule of this selector masks with */
const shapes = (selector: string) => {
  const rule = form.slice(form.indexOf(`\n${selector} {`));
  const svg = decodeURIComponent(/url\("data:image\/svg\+xml,([^"]*)"\)/.exec(rule)![1]!);
  return svg.replace(/^<svg [^>]*>|<\/svg>$/g, '').replaceAll("'", '"');
};

test('the marks of the date and time fields are the icons calendar and clock', () => {
  expect(shapes('.ui-input::-webkit-calendar-picker-indicator')).toBe(iconDefs['calendar']);
  expect(shapes(".ui-input[type='time']::-webkit-calendar-picker-indicator")).toBe(
    iconDefs['clock'],
  );
});

test("the select's two strokes stand where those of chevron-down do", () => {
  // two legs of 6 units, one down and one up, that meet in the middle: the gradients of form.css are drawn to this
  expect(iconDefs['chevron-down']).toBe('<path d="m6 9 6 6 6-6"/>');
  const rule = form.slice(form.indexOf('\nselect.ui-input'));
  const unit = 1 / 24; // rem: 16px over the 24 units of an icon
  const [size] = /background-size: ([\d.]+)rem/.exec(rule)!.slice(1).map(Number);
  const [left, right] = [...rule.matchAll(/right calc\(var\(--space-3\) \+ ([\d.]+)rem\)/g)].map(
    (m) => Number(m[1]) + size! / 2,
  );
  // the middles of the legs, from the icon's right edge
  expect(left).toBeCloseTo(15 * unit, 2);
  expect(right).toBeCloseTo(9 * unit, 2);
});
