import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { hexOf } from '../src/figma/colors.ts';
import { figmaVariables } from '../src/figma/variables.ts';
import { detectLayout } from '../src/project/layout.ts';
import { readValueFiles, readValues } from '../src/project/values.ts';
import { linked } from './fixture.ts';

test('each value is a variable of its group: typed, with a reference as an alias', async () => {
  const { read } = linked({
    'src/tokens/tokens.css': `:root {
  --color-accent: rgb(208 102 74 / 50%);
  --color-focus: var(--color-accent);
  --color-veil: color-mix(in srgb, var(--color-focus) 20%, transparent);
  --color-own: currentcolor;
  --space-8: 8px;
  --space-wide: 1.5rem;
  --space-fluid: clamp(8px, 2vw, 16px);
  --type-sans: 'Noto Sans KR', Inter, sans-serif;
  --type-weight: 700;
  --motion-fast: 120ms;
  --gone: var(--nowhere);
}
[data-theme='dark'] { --color-accent: #000; --only-dark: 1px; }
`,
  });
  expect(await read('get_figma_variables')).toEqual([
    {
      name: 'color',
      variables: [
        { name: 'color/accent', type: 'COLOR', value: '#d0664a80' },
        { name: 'color/focus', type: 'COLOR', value: '#d0664a80', alias: 'color/accent' },
        { name: 'color/veil', type: 'COLOR', value: '#d0664a1a' },
        { name: 'color/own', type: 'STRING', value: 'currentcolor' },
      ],
    },
    {
      name: 'type',
      variables: [
        { name: 'type/sans', type: 'STRING', value: 'Noto Sans KR' },
        { name: 'type/weight', type: 'FLOAT', value: 700 },
      ],
    },
    {
      name: 'space',
      variables: [
        { name: 'space/8', type: 'FLOAT', value: 8 },
        { name: 'space/wide', type: 'FLOAT', value: 24 },
        { name: 'space/fluid', type: 'STRING', value: 'clamp(8px, 2vw, 16px)' },
      ],
    },
    {
      name: 'other',
      variables: [
        { name: 'motion/fast', type: 'STRING', value: '120ms' },
        { name: 'gone', type: 'STRING', value: 'var(--nowhere)' },
      ],
    },
  ]);
});

test.each([
  ['#FFF', '#ffffff'],
  ['rebeccapurple', '#663399'],
  ['transparent', '#00000000'],
  ['hsl(120deg 100% 25%)', '#008000'],
  // as Edge 159 gives them, rounded
  ['oklch(62.8% 0.2577 29.23)', '#ff0000'],
  ['oklab(100% 0 0 / 0.5)', '#ffffff80'],
  ['color-mix(in srgb, red, blue)', '#800080'],
  ['color-mix(in srgb, #ff0000 25%, #0000ff)', '#4000bf'],
  ['color-mix(in srgb, rgb(255 0 0 / 50%) 50%, #0000ff)', '#5500aabf'],
  ['color-mix(in srgb, #fff 20%, #fff 20%)', '#ffffff66'],
  ['color-mix(in oklch, red, blue)', null],
  ['16px', null],
  ['none', null],
])('%s is %s', (css, hex) => expect(hexOf(css)).toBe(hex));

test("this repository's values come out as its own export for Figma has them", () => {
  const root = path.resolve(import.meta.dirname, '../..');
  const given = new Map(
    figmaVariables(readValues(readValueFiles(detectLayout(root)))).flatMap(({ variables }) =>
      variables.map((one) => [one.name, one] as const),
    ),
  );
  const different: string[] = [];
  let compared = 0;
  for (const file of ['variables.json', 'variables-layout.json', 'variables-draw.json']) {
    const exported = JSON.parse(
      fs.readFileSync(path.join(root, 'public/figma', file), 'utf8'),
    ) as Record<string, string>;
    for (const [name, value] of Object.entries(exported)) {
      // Figma has no variable for a shadow: the export says it as an effect
      if (value.startsWith('Effect(')) continue;
      // the layout export is of a document page, which points these colours elsewhere than the root does
      if (name.startsWith('layout/color-')) continue;
      compared += 1;
      const own = given.get(name.replaceAll('-', '/'));
      const same =
        own?.type === 'FLOAT'
          ? own.value === Number(value)
          : own !== undefined && own.value === value;
      if (!same) different.push(`${file} ${name}: ${value}, not ${JSON.stringify(own)}`);
    }
  }
  expect(different).toEqual([]);
  expect(compared).toBeGreaterThan(200);
});
