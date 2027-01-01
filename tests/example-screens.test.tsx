import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Buildings } from '../src/lib/screens/Buildings';
import { product, type PlaceId } from '../src/lib/screens/content';
import { Figures } from '../src/lib/screens/Figures';
import { NewTask } from '../src/lib/screens/NewTask';
import { Overview } from '../src/lib/screens/Overview';
import { Questions } from '../src/lib/screens/Questions';
import type { Ground } from '../src/lib/screens/Shell';
import { TaskPage } from '../src/lib/screens/TaskPage';
import { Tasks, taskViews } from '../src/lib/screens/Tasks';

const screens: {
  name: string;
  place: PlaceId;
  title?: string;
  draw: (ground?: Ground) => ReactNode;
}[] = [
  { name: 'overview', place: 'overview', draw: (g) => <Overview ground={g} /> },
  ...taskViews.map((v) => ({
    name: `tasks, ${v.id}`,
    place: 'tasks' as const,
    draw: (g?: Ground) => <Tasks ground={g} view={v.id} />,
  })),
  { name: 'one task', place: 'tasks', draw: (g) => <TaskPage ground={g} /> },
  { name: 'a new task', place: 'tasks', title: '새 할 일', draw: (g) => <NewTask ground={g} /> },
  { name: 'questions', place: 'questions', draw: (g) => <Questions ground={g} /> },
  {
    name: 'buildings',
    place: 'buildings',
    draw: (g) => <Buildings ground={g} onAsk={async () => null} />,
  },
  { name: 'figures', place: 'figures', draw: (g) => <Figures ground={g} /> },
];

// a form's is the name of the button that opens it
test.each(screens)(
  '$name: its title is its name in the menu, on every ground',
  ({ place, title, draw }) => {
    const name = title ?? product.places.find((p) => p.id === place)!.label;
    for (const ground of [undefined, 'recessed', 'panels'] as const) {
      const titles = [...renderToStaticMarkup(draw(ground)).matchAll(/<h1[^>]*>(.*?)<\/h1>/g)];
      expect(titles.map((m) => m[1]!.replace(/<[^>]+>/g, ''))).toEqual([name]);
    }
  },
);

test('the screens are made of parts alone, with no look of their own', () => {
  const dir = fileURLToPath(new URL('../src/lib/screens/', import.meta.url));
  const files = readdirSync(dir);
  expect(files.filter((f) => f.endsWith('.css'))).toEqual([]);
  for (const f of files.filter((n) => n.endsWith('.tsx')))
    expect(readFileSync(dir + f, 'utf8'), f).not.toMatch(/style=|className=/);
});
