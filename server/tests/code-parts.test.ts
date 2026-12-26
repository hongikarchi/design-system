import { expect, test } from 'vitest';
import { readCodeParts } from '../src/code/code-parts.ts';
import { detectLayout } from '../src/project/layout.ts';
import { linked, makeProject, WEB, write, type Files } from './fixture.ts';

const partsOf = async (files: Files) => {
  const { parts, skipped } = await readCodeParts(detectLayout(makeProject(files)));
  return {
    used: Object.fromEntries(parts.map((p) => [`${p.file} ${p.name}`, p.used_by])),
    skipped,
  };
};

test('exported function components, however they are written', async () => {
  const { used, skipped } = await partsOf({
    'a.tsx': `
export function Plain() { return <p />; }
export const Arrow: React.FC = () => null;
export const Wrapped = React.memo(forwardRef((p, ref) => <p ref={ref} />));
function Later() { return cond ? <p /> : null; }
const Inner = () => <p />;
export { Later as Renamed };
export const useThing = () => <p />;
export const SIZES = { a: 1 };
export function Compute() { return 3; }
export class Old extends React.Component { render() { return <p />; } }
export default memo(Inner);`,
    'b/index.jsx': `export default () => React.createElement('p');`,
    'c.ts': `export const NotHere = () => null;`,
    'd.jsx': 'export const = ;;(',
  });
  expect(Object.keys(used)).toEqual([
    'a.tsx Arrow',
    'b/index.jsx b',
    'a.tsx Inner',
    'a.tsx Later',
    'a.tsx Plain',
    'a.tsx Wrapped',
  ]);
  expect(skipped).toEqual(['d.jsx']);
});

test('the files that use each: by name, through files that pass it on, and lazily', async () => {
  const { used } = await partsOf({
    'ui/card.tsx': `export const Card = () => <p />; export const Row = () => <Card />; export default Card;`,
    'ui/index.ts': `export * from './card'; export { default as Main } from './card';`,
    'ui/loop.ts': `export * from './loop'; export * from './index';`,
    'a.tsx': `import { Card as C } from './ui'; export const A = () => <C />;`,
    'b.tsx': `import { Main } from './ui/loop'; import type { Row } from './ui/card';`,
    'c.ts': `const c = lazy(() => import('./a'));`,
    'd.test.tsx': `import * as ui from './ui/card';`,
  });
  expect(used).toEqual({
    'a.tsx A': ['c.ts'],
    'ui/card.tsx Card': ['a.tsx', 'b.tsx', 'd.test.tsx'],
    'ui/card.tsx Row': ['d.test.tsx'],
  });
});

test('a project of which no code can be read names every file and still answers', async () => {
  const files = Object.fromEntries(
    ['a.tsx', 'b.js', 'c.ts'].map((file) => [file, "}{ export const = <b style='color: #111'"]),
  );
  const { root, read } = linked(files);
  const skipped = Object.keys(files);
  expect(await read('list_code_parts')).toEqual({ parts: [], skipped });
  expect(await read('list_code_values')).toEqual({ values: [], skipped });
  write(root, { 'a.tsx': 'export const A = () => <p />;' });
  expect(await read('list_code_parts')).toMatchObject({
    parts: [{ name: 'A' }],
    skipped: skipped.slice(1),
  });
});

test("a project's parts are not listed, and the files in them count as users", async () => {
  const { used } = await partsOf({
    ...WEB,
    'src/pages/Title.tsx': `export const Title = () => <h1 />;`,
    'src/components/card/Card.tsx': `import { Title } from '@/pages/Title'; export const Card = () => <Title />;`,
  });
  expect(used).toEqual({
    'src/pages/Home.tsx Home': [],
    'src/pages/Title.tsx Title': ['src/components/card/Card.tsx'],
  });
});
