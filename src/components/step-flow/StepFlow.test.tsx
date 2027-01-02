import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import type { FlowStep } from '../../lib/ui/flow-figure';
import { StepFlow } from './StepFlow';

const steps = (...given: [string, number][]): FlowStep[] =>
  given.map(([name, value]) => ({ name, value }));
const even = steps(['신청', 320], ['자리 배정', 262], ['수업료를 냄', 118], ['끝까지 들음', 97]);
const eight = steps(['신청', 320], ['연락이 닿음', 296], ['자리 배정', 262], ['날짜를 정함', 241], ['수업료를 냄', 118], ['첫 시간에 옴', 112], ['절반을 들음', 101], ['끝까지 들음', 97]); // prettier-ignore
const large = steps(['편지를 받음', 42000], ['열어 봄', 1150], ['자리를 잡음', 44]);
const sample = ({ first, weakest, bound, unknown, apart, ...more }: Record<string, any>) => (
  <StepFlow
    label={
      first === 'large' ? '편지를 받고 자리를 잡은 손님' : '도자기 수업을 신청해서 끝까지 들은 사람'
    }
    unit="명"
    steps={(first === 'large' ? large : more.steps === '8' ? eight : even).map((s, i) =>
      apart === 'true' && i === 3
        ? { name: '다음 수업을 신청', value: 140, apart: true }
        : unknown === 'true' && i === 1
          ? { name: s.name, value: null, reason: '세지 않음' }
          : bound === 'true' && !i
            ? { ...s, atLeast: true }
            : more.words === 'true' && i
              ? { ...s, words: ['평균 3일', '하루 안에', '여덟 주 동안'][i - 1] }
              : more.units === 'true' && !i
                ? { ...s, unit: '건' }
                : more.category === 'true'
                  ? { ...s, category: i < 2 ? 1 : 2 }
                  : s,
    )}
    markWeakest={weakest === 'true'}
    digits={more.digits === '1' ? 1 : undefined}
    size={more.size}
    orientation={more.orientation}
    height={more.height}
    view={more.view}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('step-flow'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('an ordered list, one stop of the Tab key, and every step said in full', () => {
  const html = renderToStaticMarkup(<StepFlow label="손님" unit="명" steps={large} />);
  expect(html).toContain('<ol aria-label="손님">');
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toContain('aria-label="열어 봄 1,150명, 앞 단계의 2.7%, 40,850명 줄어듦"');
});
