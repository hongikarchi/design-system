import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { ResponsiveModal } from './ResponsiveModal';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-static: the registry draws a still specimen in place; the live layer is fixed over its scrim.
  expect(
    matchRegistry(
      'responsive-modal',
      (p) => (
        <ResponsiveModal open title="새 도면" {...p}>
          <input />
        </ResponsiveModal>
      ),
      { ignoreData: ['static'] },
    ),
  ).toEqual([]);
});

test('closed it draws nothing; open it is one labelled dialog with a close button, one body and one foot', () => {
  expect(renderToStaticMarkup(<ResponsiveModal title="새 도면">글</ResponsiveModal>)).toBe('');
  const html = renderToStaticMarkup(
    <ResponsiveModal open title="새 도면" footerExit="none" footer={<button>저장</button>}>
      <input />
    </ResponsiveModal>,
  );
  expect(html.match(/role="dialog"/g)).toHaveLength(1);
  expect(html.match(/<input/g)).toHaveLength(1);
  expect(html).toMatch(/aria-labelledby="([^"]+)"[^]*id="\1">새 도면/);
  expect(html).toContain('aria-label="닫기"');
  expect(html).toContain('data-footer-exit="none"');
  expect(html).not.toContain('data-place');
  expect(html).toContain('<footer class="ui-bottom-sheet__foot"><button>저장</button></footer>');
});
