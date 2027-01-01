import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { Box } from './Box';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(
    matchRegistry('box', ({ caption, ...p }: Record<string, any>) => (
      <Box heading="설정" caption={caption === 'true' && '지난주'} {...p} />
    )),
  ).toEqual([]);
});

test('the caption stands between the heading and the action, and is no part of the name', () => {
  const html = renderToStaticMarkup(
    <Box heading="손님이 늘었습니다" note="셋" caption="지난 12달 · 명" action={<i />} />,
  );
  expect(html).toMatch(
    /늘었습니다<\/h2><span class="ui-box__note">셋<\/span><p class="ui-box__caption">지난 12달 · 명<\/p><div class="ui-box__action">/,
  );
  expect(renderToStaticMarkup(<Box heading="설정" caption={false} />)).not.toContain('caption');
});

test('the heading names the section; head and foot are drawn only when given', () => {
  const full = renderToStaticMarkup(
    <Box heading="설정" headingLevel={3} action={<button>더하기</button>} foot="모두 셋">
      줄
    </Box>,
  );
  const id = /aria-labelledby="([^"]+)"/.exec(full)![1];
  expect(full).toContain(`<h3 class="ui-box__title" id="${id}">설정</h3>`);
  expect(full).toContain('<div class="ui-box__action"><button>더하기</button></div>');
  expect(full).toContain('<div class="ui-box__foot">모두 셋</div>');
  expect(renderToStaticMarkup(<Box>줄</Box>)).toBe(
    '<section class="ui-box" data-content="rows" data-ground="surface"><div class="ui-box__content">줄</div></section>',
  );
});
