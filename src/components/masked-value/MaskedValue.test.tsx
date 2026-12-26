import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { MaskedValue, MaskedValueGroup } from './MaskedValue';

const sample = ({ disabled, below, error, ...p }: Record<string, any>) => (
  <MaskedValue
    name="출입문 번호"
    onAsk={() => '0427'}
    disabled={disabled === 'true'}
    below={below === 'true' && '어제 바뀐 번호입니다'}
    error={error === 'true' ? '지문을 확인하지 못했습니다. 다시 눌러 주세요.' : undefined}
    {...p}
  />
);
/** What is shown is never a prop: the behaviour writes it (scripts/check/plain-page.ts presses the buttons). */
const own = (changed: Record<string, string>) => 'state' in changed;

test('the root matches the registry for the defaults and every single-prop variant', () => {
  const skip = registryVariants('masked-value')
    .filter((v) => own(v.changed))
    .map((v) => `state=${v.changed.state}`);
  // data-ui="masked-value" is the hook of UI.init
  expect(matchRegistry('masked-value', sample, { ignoreData: ['ui'], skip })).toEqual([]);
});

test('the markup is the registry render, its hook aside', () => {
  for (const v of registryVariants('masked-value').filter((x) => !own(x.changed)))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="masked-value"', '')),
    );
});

test('without onAsk the row shows what the page gives it, and nothing else', () => {
  const html = (p: object) => renderToStaticMarkup(<MaskedValue name="비밀번호" {...p} />);
  const shown = html({ value: 'key-4711' });
  expect(shown).toContain('data-state="shown"');
  expect(shown).toContain('__text">key-4711<');
  expect(shown).toContain('가리기');
  expect(shown).toContain('role="status"></span>'); // it was open from the start: nobody opened it
  expect(html({ value: null })).toContain('data-state="masked"');
  const waiting = html({ waiting: true });
  expect(waiting).toContain('data-state="waiting"');
  expect(waiting.match(/aria-busy="true"/g)).toHaveLength(2);
  // what is seen can be hidden, whatever cannot be done now
  expect(html({ disabled: true }).match(/ aria-disabled="true"/g)).toHaveLength(2);
  expect(html({ disabled: true, value: 'key-4711' }).match(/ aria-disabled="true"/g)).toHaveLength(
    1,
  );
  expect(html({ disabled: true })).not.toContain(' disabled=""'); // the focus stays on the button
  expect(html({ value: '' })).toContain('data-state="masked"');
  expect(html({ reveal: 'false', copyable: 'false' })).not.toContain('<button');
});

test('two rows of one name are read apart, and look alike', () => {
  const html = (p: object) => renderToStaticMarkup(<MaskedValue name="비밀번호" {...p} />);
  const words = (markup: string) => [...markup.matchAll(/ui-vh">([^<]+) </g)].map(([, w]) => w);
  expect(words(html({}))).toEqual(['비밀번호', '비밀번호']);
  expect(words(html({ label: '관리자 비밀번호' }))).toEqual(['관리자 비밀번호', '관리자 비밀번호']);
  expect(html({ label: '관리자 비밀번호' }).replaceAll('관리자 ', '')).toBe(html({}));
});

test('what the page puts under the row stands before why it did not open, and is in no live region', () => {
  const html = renderToStaticMarkup(
    <MaskedValue name="비밀번호" below="17초 남음" error="안 됨" />,
  );
  expect(html).toMatch(/<div class="ui-masked-value__below">17초 남음<\/div><p [^>]*role="alert">/);
  expect(renderToStaticMarkup(<MaskedValue name="비밀번호" below="" />)).not.toContain('below');
});

test('the value is not in the page, and is not asked for before a press', () => {
  let asked = 0;
  const html = renderToStaticMarkup(
    <MaskedValueGroup>
      <MaskedValue
        name="출입문 번호"
        onAsk={() => {
          asked++;
          return '0427';
        }}
      />
    </MaskedValueGroup>,
  );
  expect(asked).toBe(0);
  expect(html).not.toContain('0427');
  expect(html).toContain('가려짐');
});
