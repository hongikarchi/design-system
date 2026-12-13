import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants, rootOf } from '../../lib/catalog/markup';
import { LayoutHeader } from '../layout-header/LayoutHeader';
import { LayoutPage } from './LayoutPage';

const title = '쪽 제목';
const lead = '제목 아래 한 줄: 이 쪽이 말하는 것';
const sample = (p: Record<string, any>) => (
  <LayoutPage {...p} header={<LayoutHeader title={title} lead={lead} />}>
    본문
  </LayoutPage>
);
const section = (html: string) => html.slice(html.indexOf('<section'));
/** From the main area's start to the start of the content: the title block and the body's own tag. */
const main = (html: string) => {
  const at = html.indexOf('<div class="layout-main">');
  const body = '<div class="layout-body">';
  return html.slice(at, html.indexOf(body, at) + body.length);
};

test('the root is the stage, as the registry draws the page', () => {
  expect(matchRegistry('page', sample)).toEqual([]);
});

test('the page carries the frame and the mode for every variant, and the title block and body as the registry', () => {
  for (const v of registryVariants('page')) {
    const got = renderToStaticMarkup(sample(v.changed));
    const want = rootOf(section(v.html));
    // template-specimen and data-template name the passing template the catalogue draws its sample with; a React
    // page is no template.
    const { 'data-template': _t, ...data } = want.data;
    expect(rootOf(section(got))).toEqual({
      tag: 'section',
      classes: want.classes.filter((c) => c !== 'template-specimen'),
      data,
    });
    expect(main(got)).toBe(main(v.html));
  }
});

test('a bleed picture goes behind the page; className and the rest go to the stage', () => {
  const html = renderToStaticMarkup(
    <LayoutPage className="cover" bleed={<div className="shade" />} frame="wide" mode="dark" />,
  );
  expect(html).toBe(
    '<div class="layout-stage cover"><section class="layout-page" data-frame="wide" data-mode="dark">' +
      '<div class="layout-bleed"><div class="shade"></div></div>' +
      '<div class="layout-main"><div class="layout-body"></div></div></section></div>',
  );
});

test('a 16:9 page of a document takes the deeper side margin', () => {
  expect(renderToStaticMarkup(<LayoutPage frame="wide" inset="document" />)).toContain(
    '<section class="layout-page" data-frame="wide" data-mode="light" data-inset="document">',
  );
});
