import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { SeatSquares } from './SeatSquares';

const sample = (p: Record<string, any>) => {
  const many = p.seats === '32';
  const over = p.over === 'true' ? (many ? 9 : 4) : 0;
  const label = '도자기 수업의 자리';
  if (p.goal === 'needed') return <SeatSquares label={label} of={14} taken={5} held={1} goal={9} />;
  if (p.part === 'true') return <SeatSquares label={label} of={14} taken={11.5} />;
  return (
    <SeatSquares
      label={label}
      of={many ? 32 : 14}
      goal={p.goal === 'beyond' ? 8 : undefined}
      taken={p.unknown === 'true' ? null : (many ? 23 : 11) + over}
      held={p.held === 'false' ? undefined : many ? 4 : 1}
      size={p.size}
      height={p.height}
      view={p.view}
    />
  );
};

test('every variant is the registry markup', () => {
  for (const v of registryVariants('seat-squares'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('the picture is one mark that says its counts; above forty seats it has no squares', () => {
  const html = renderToStaticMarkup(<SeatSquares label="가" of={14} taken={15} />);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toContain('aria-label="가, 14자리, 찬 자리 14 (100%), 빈 자리 0 (0%), 1명 넘침"');
  const many = renderToStaticMarkup(<SeatSquares label="가" of={120} taken={86} />);
  expect(many).not.toContain('ui-seat-squares__seats');
  expect(many).toContain('<b>86</b> / 120');
  const small = (of: number) =>
    renderToStaticMarkup(<SeatSquares label="가" size="s" of={of} taken={11} />);
  expect(small(14)).not.toContain('ui-seat-squares__words');
  expect(small(120)).toContain('<b>11</b> / 120');
});
