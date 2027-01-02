import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { registryVariants } from '../../lib/catalog/markup';
import { LinearMeter, type LinearMeterProps } from './LinearMeter';

/** The registry's sample: 건폐율 against a limit, or this month's drawings against a target. */
const sample = ({ sides, words, ...p }: Partial<LinearMeterProps> & Record<string, unknown>) => {
  const over = p.state === 'over';
  if (sides)
    return (
      <LinearMeter
        value={sides === ('low' as unknown) ? -120 : 180}
        max={300}
        unit="만원"
        scale={400}
        sides={['모자람', '남음']}
      >
        이번 달 현금
      </LinearMeter>
    );
  if (words)
    return (
      <LinearMeter
        value={54}
        max={60}
        unit="%"
        maxWords="법으로 정한 한도 60%"
        endWords="대지 전체"
      >
        건폐율
      </LinearMeter>
    );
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

test("large values are grouped by threes; the note words are the caller's when given", () => {
  const grouped = renderToStaticMarkup(
    <LinearMeter value={12480} max={15000} unit="㎡" scale={18000}>
      연면적
    </LinearMeter>,
  );
  expect(grouped).toContain('aria-valuetext="12,480㎡, 한도 15,000㎡"');
  expect(grouped).toContain('>12,480㎡</b>');
  const noted = renderToStaticMarkup(
    <LinearMeter value={64} max={60} unit="%" note="허가 기준 60%를 넘음">
      건폐율
    </LinearMeter>,
  );
  expect(noted).toContain('aria-valuetext="64%, 허가 기준 60%를 넘음"');
  expect(noted).toMatch(/<\/svg>허가 기준 60%를 넘음<\/small>/);
});
