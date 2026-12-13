import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { FileAttachment, type AttachedFile } from './FileAttachment';

// The registry draws one done picture and, in its `uploading` variant, a PDF at 45%.
const photo: AttachedFile = { name: '현장 사진.jpg', size: '1.8MB', image: true };
const plan: AttachedFile = { name: '평면도.pdf', size: '2.4MB', progress: 45 };
const sample = (p: Record<string, any>) => (
  <FileAttachment files={p.state === 'uploading' ? [photo, plan] : [photo]} {...p} />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('file-attachment', sample)).toEqual([]);
});

test('every variant is the registry box: chips, question, clip, hint and the drop sign', () => {
  // The component adds the hidden file input the clip opens (the registry's clip adds a sample file instead), and
  // React writes the empty question as the textarea's value.
  for (const v of registryVariants('file-attachment')) {
    const got = renderToStaticMarkup(sample(v.changed)).replace(/<input type="file"[^>]*\/>/, '');
    expect(normalizeMarkup(got)).toBe(normalizeMarkup(v.html));
  }
});

test('a file the box keeps itself starts empty; a cross names its file', () => {
  expect(renderToStaticMarkup(<FileAttachment />)).toContain(
    '<div class="ui-file-attachment__chips"></div>',
  );
  expect(renderToStaticMarkup(<FileAttachment files={[photo]} />)).toContain(
    'aria-label="현장 사진.jpg 빼기"',
  );
});
