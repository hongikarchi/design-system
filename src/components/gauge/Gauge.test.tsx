import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { Gauge } from './Gauge';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // The registry draws `over` with the value 64 and `within` with 54, against a limit of 60.
  expect(
    matchRegistry('gauge', (p) => (
      <Gauge {...p} value={p.state === 'over' ? 64 : 54} limit={60} label="건폐율" />
    )),
  ).toEqual([]);
});

test('the state follows the value and the limit unless it is given', () => {
  expect(renderToStaticMarkup(<Gauge value={54} limit={60} />)).toContain('data-state="within"');
  const over = renderToStaticMarkup(<Gauge value={64} limit={60} label="건폐율" />);
  expect(over).toMatch(/data-state="over" data-over=""/);
  expect(over).toContain('한도 60% 초과');
  expect(over).toContain('style="--_at:64;--_max:60"');
  expect(over).toContain('aria-valuenow="64" aria-label="건폐율"');
});

test('the limit tick is drawn where the registry draws it', () => {
  expect(renderToStaticMarkup(<Gauge value={54} limit={60} />)).toContain(
    'x1="61.1" y1="15.8" x2="64.8" y2="4.3"',
  );
});
