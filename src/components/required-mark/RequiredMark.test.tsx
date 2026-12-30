import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { registryVariants, rootOf } from '../../lib/catalog/markup';
import { RequiredMark } from './RequiredMark';

/** The registry's mark inside its demo label (span.ui-label 이름), from its own root on. */
const own = (html: string) =>
  html.slice(html.search(/<(abbr|span) class="ui-required-mark"/), -'</span>'.length);

test('every variant is the registry mark inside its label, root and inner markup', () => {
  for (const v of registryVariants('required-mark')) {
    const want = own(v.html);
    const got = renderToStaticMarkup(<RequiredMark {...v.changed} />);
    expect(rootOf(got)).toEqual(rootOf(want));
    expect(got).toBe(want);
  }
});
