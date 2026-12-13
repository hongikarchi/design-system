import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { AppFrame } from './AppFrame';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-static: the registry draws the frame as a still specimen at 0.4 of its size to fit a catalogue cell; the
  // component is the live frame that fills the window.
  expect(
    matchRegistry('app-frame', (p) => <AppFrame {...p}>화면</AppFrame>, { ignoreData: ['static'] }),
  ).toEqual([]);
});

test('the side, the top bar and the screen are always there; the aside only at the right', () => {
  const html = renderToStaticMarkup(
    <AppFrame side="곳" topBar="막대" asideContent="자세히">
      화면
    </AppFrame>,
  );
  expect(html).toBe(
    '<div class="ui-app-frame" data-aside="none"><nav class="ui-app-frame__side">곳</nav><header class="ui-app-frame__top">막대</header><main class="ui-app-frame__screen">화면</main></div>',
  );
  expect(renderToStaticMarkup(<AppFrame aside="right" asideContent="자세히" />)).toContain(
    '<aside class="ui-app-frame__aside">자세히</aside>',
  );
});
