/// <reference types="node" />
import fs from 'node:fs';
import { expect, test } from 'vitest';
import { iconDefs } from '../src/lib/ui/icons';

// The browser's own date and time fields carry the marks of our pickers. A stylesheet cannot read
// icons.ts, so form.css holds copies of their shapes: here they are held to the icons.

const form = fs.readFileSync('src/lib/ui/topics/form.css', 'utf8');
/** the shapes of the picture that the rule of this selector masks with */
const shapes = (selector: string) => {
  const rule = form.slice(form.indexOf(`\n  ${selector} {`));
  const svg = decodeURIComponent(/url\("data:image\/svg\+xml,([^"]*)"\)/.exec(rule)![1]!);
  return svg.replace(/^<svg [^>]*>|<\/svg>$/g, '').replaceAll("'", '"');
};

test('the marks of the date and time fields are the icons calendar and clock', () => {
  expect(shapes('.ui-input:where(:not([list]))::-webkit-calendar-picker-indicator')).toBe(
    iconDefs['calendar'],
  );
  expect(shapes(".ui-input[type='time']::-webkit-calendar-picker-indicator")).toBe(
    iconDefs['clock'],
  );
});
