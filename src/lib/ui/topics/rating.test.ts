import { expect, test } from 'vitest';
import { UI } from '../ui';
import '../icons';

// the registry's own renders; behaviours are not wired here
UI.part ??= () => {};
const { rating } = await import('./rating');

const item = (topic: { items: { id: string }[] }, id: string) =>
  topic.items.find((it) => it.id === id) as unknown as {
    render: (p: Record<string, string>) => string;
    stage?: (p: Record<string, string>) => string;
  };

test("a review card's helpful button reads its count with its words", () => {
  const html = item(rating, 'review-card').render({ layout: 'full' });
  expect(html).toContain(
    `도움이 됨<span class="ui-review-card__count">${UI.countWords(3)}</span></button>`,
  );
  expect(UI.countWords(3)).toBe('<span class="ui-vh"> 3개</span><span aria-hidden="true">3</span>');
});
