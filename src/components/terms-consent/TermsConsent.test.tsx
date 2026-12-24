import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { TermsConsent } from './TermsConsent';

const terms = [
  { value: 'use', title: '이용 약관', required: true },
  { value: 'privacy', title: '개인정보 수집·이용', required: true },
  { value: 'news', title: '소식 받기' },
];
/** What the registry ticks in each state. */
const ticked: Record<string, string[]> = {
  empty: [],
  'required-done': ['use', 'privacy'],
  'all-done': ['use', 'privacy', 'news'],
};

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="terms-consent" is the hook of UI.init; what is ticked is React state here. The state comes from it.
  expect(
    matchRegistry(
      'terms-consent',
      (p) => <TermsConsent terms={terms} defaultValue={ticked[p.state ?? 'empty']} />,
      { ignoreData: ['ui'] },
    ),
  ).toEqual([]);
});

test('the markup inside is the registry render of every variant', () => {
  // UI.init writes how many are left and ticks the row for all, so the registry's markup has neither
  const bare = (html: string) =>
    normalizeMarkup(
      html
        .replace(/ data-(ui|toast)="[^"]*"/g, '')
        .replace(/ data-(all|required)(?=[ >])/g, '')
        .replace(/>\s+</g, '><')
        .replace(/(ui-terms-consent__status"[^>]*>)[^<]*/, '$1')
        .replace(/checked="" ?/, (m, at: number, all: string) =>
          all.indexOf('ui-terms-consent__row') > at ? '' : m,
        ),
    );
  for (const v of registryVariants('terms-consent'))
    expect(
      bare(
        renderToStaticMarkup(
          <TermsConsent
            terms={terms}
            defaultValue={ticked[v.changed.state ?? 'empty']}
            onView={() => {}}
          />,
        ),
      ),
    ).toBe(bare(v.html));
});

test('nothing is ticked in advance; the head says how many required ones are left', () => {
  const html = renderToStaticMarkup(<TermsConsent terms={terms} />);
  expect(html).not.toContain('checked');
  expect(html).toContain('필수 2개 남음');
  expect(html).not.toContain('ui-terms-consent__view');
  expect(
    renderToStaticMarkup(<TermsConsent terms={terms} defaultValue={['use', 'privacy']} />),
  ).toContain('필수 완료');
  expect(renderToStaticMarkup(<TermsConsent terms={terms.slice(2)} />)).not.toContain('필수');
});

test('a list with no terms yet is not shown as agreed to', () => {
  const html = renderToStaticMarkup(<TermsConsent terms={[]} />);
  expect(html).not.toContain('checked');
  expect(html).toContain('data-state="empty"');
});
