import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { LinearMeter, type LinearMeterProps } from './LinearMeter';

/** The registry's sample: 건폐율 against a limit, or this month's drawings against a target. */
const sample = (p: Partial<LinearMeterProps>) => {
  const over = p.state === 'over';
  return p.bound === 'target' ? (
    <LinearMeter value={over ? 42 : 31} max={40} unit="장" scale={50} {...p}>
      이번 달 도면
    </LinearMeter>
  ) : (
    <LinearMeter value={over ? 64 : 54} max={60} unit="%" {...p}>
      건폐율
    </LinearMeter>
  );
};

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('linear-meter', sample)).toEqual([]);
});

test('with the sample filled in, every variant is the registry markup', () => {
  for (const v of registryVariants('linear-meter'))
    expect(renderToStaticMarkup(sample(v.changed as Partial<LinearMeterProps>))).toBe(v.html);
});

test('left out, the state follows from the value: past a limit, or at a target', () => {
  const state = (p: LinearMeterProps) =>
    /data-state="(\w+)"/.exec(renderToStaticMarkup(<LinearMeter {...p} />))![1];
  expect(state({ value: 61, max: 60 })).toBe('over');
  expect(state({ value: 60, max: 60 })).toBe('under');
  expect(state({ value: 40, max: 40, bound: 'target' })).toBe('over');
  expect(state({ value: 39, max: 40, bound: 'target' })).toBe('under');
});

test('a name that is not a string names the meter by reference', () => {
  const html = renderToStaticMarkup(
    <LinearMeter value={3} max={5}>
      <em>높이</em>
    </LinearMeter>,
  );
  const id = /aria-labelledby="([^"]+)"/.exec(html)![1];
  expect(html).toContain(`<span class="ui-linear-meter__label" id="${id}">`);
});

test("the caller's own name wins over the label's", () => {
  const html = renderToStaticMarkup(
    <LinearMeter value={3} max={5} aria-label="건물 높이">
      <em>높이</em>
    </LinearMeter>,
  );
  expect(html).toContain('aria-label="건물 높이"');
  expect(html).not.toContain('aria-labelledby');
});
