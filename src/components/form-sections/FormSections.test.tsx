import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { FormRow, FormSection, FormSections } from './FormSections';

const sample = () => (
  <FormSections actions={<button type="submit">만들기</button>}>
    <FormSection heading="일정">
      <FormRow>칸</FormRow>
    </FormSection>
  </FormSections>
);

test('it is the registry form', () => {
  expect(matchRegistry('form-sections', sample)).toEqual([]);
});

test('a section is named by its heading, and the answers come last', () => {
  const html = renderToStaticMarkup(sample());
  const id = /aria-labelledby="([^"]+)"/.exec(html)![1];
  expect(html).toContain(`<h2 class="ui-form-sections__name" id="${id}">일정</h2>`);
  expect(html).toMatch(
    /<div class="ui-form-sections__actions"><button type="submit">만들기<\/button><\/div><\/div><\/form>$/,
  );
});

test('without actions no foot is drawn, and a heading takes the level it is given', () => {
  const html = renderToStaticMarkup(
    <FormSections>
      <FormSection heading="일정" headingLevel={3} />
    </FormSections>,
  );
  expect(html).not.toContain('__actions');
  expect(html).toContain('<h3 class="ui-form-sections__name"');
});
