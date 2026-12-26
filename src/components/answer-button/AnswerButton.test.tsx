import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { AnswerButton, AnswerGroup } from './AnswerButton';

const sample = (p: Record<string, any>) => (
  <AnswerButton {...p} note="배치도와 1층 평면도를 고칩니다." data-value="south">
    남쪽에 둔다
  </AnswerButton>
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('answer-button', sample)).toEqual([]);
});

test('the markup is the registry render of every variant', () => {
  for (const v of registryVariants('answer-button'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});

const answers = [
  { value: 'south', title: '남쪽에 둔다', note: '배치도를 고칩니다.', recommended: true },
  { value: 'keep', title: '그대로 둔다' },
  { value: 'later', title: '다음 회의에서 정한다', disabled: true },
];
const buttons = (html: string) => html.match(/<button[^]*?<\/button>/g)!;

test('a group advises one answer and says what follows each', () => {
  const html = renderToStaticMarkup(
    <AnswerGroup aria-label="어느 쪽에 둘까요?" answers={answers} />,
  );
  const [south, keep, later] = buttons(html);
  expect(html).toContain('role="group" aria-label="어느 쪽에 둘까요?"');
  expect(south).toContain('추천');
  expect(keep).not.toContain('추천');
  expect(keep).not.toContain('__note');
  expect(keep).not.toContain('disabled');
  expect(later).toContain('disabled=""');
  expect(html).toContain('<span class="ui-vh" role="status"></span>');
});

test('the only answer is filled as the main button, and an answer that is not says nothing of it', () => {
  const [open, keep] = buttons(
    renderToStaticMarkup(
      <AnswerGroup
        answers={[{ value: 'open', title: '확인하러 가기', filled: true }, ...answers.slice(1, 2)]}
      />,
    ),
  );
  expect(open).toContain('data-filled="true"');
  expect(keep).not.toContain('data-filled');
});

test('while one answer is being sent it says so and no other can be pressed', () => {
  const html = renderToStaticMarkup(<AnswerGroup answers={answers} sending="keep" />);
  const [south, keep, later] = buttons(html);
  expect(keep).toContain('data-state="sending"');
  expect(keep).toContain('aria-busy="true"');
  expect(keep).toContain('보내는 중');
  expect(keep).not.toContain('disabled');
  for (const other of [south, later]) expect(other).toContain('disabled=""');
  expect(html).toContain('role="status">보내는 중<');
});
