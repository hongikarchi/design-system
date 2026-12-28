import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  matchRegistry,
  normalizeMarkup,
  propName,
  registryVariants,
} from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { Badge } from '../badge/Badge';
import { Button } from '../button/Button';
import { Person } from '../person/Person';
import { SideNav, SideNavGroup, SideNavItem, sideNavRow, type SideNavProps } from './SideNav';

const code = (c: string) => <span className="ui-mono">{c}</span>;
const bell = (
  <>
    <Button
      variant="ghost"
      size="s"
      icon="only"
      iconContent={uiIcon('bell')}
      aria-label="알림 3개"
    />
    <Badge>3</Badge>
  </>
);
/** The registry's sample: four places, three projects, the person at the foot. */
const choices = [
  { id: 'board', label: '작업판', icon: uiIcon('layers') },
  { id: 'garden', label: '정원 돌보기', icon: uiIcon('calendar') },
  { id: 'files', label: '자료실', icon: uiIcon('folder') },
];
type Sample = Omit<SideNavProps, 'choices' | 'switchOpen' | 'switchPopup'> & {
  hasSearch?: string;
  choices?: string;
  switchOpen?: string;
  switchPopup?: string;
};
const sample = ({
  hasSearch,
  choices: list = 'none',
  switchOpen = 'none',
  switchPopup = 'none',
  ...p
}: Sample) => (
  <SideNav
    mark={uiIcon('layers')}
    name="작업판"
    note="설계 사무소"
    foot={
      <Person layout="stack" roleContent="건축가">
        김설계
      </Person>
    }
    {...(p.look === 'framed' ? { onSwitch: () => {} } : {})}
    {...(switchOpen === 'none' ? {} : { onSwitch: () => {}, switchOpen: switchOpen === 'true' })}
    {...(switchPopup === 'none'
      ? {}
      : { onSwitch: () => {}, switchPopup: switchPopup as SideNavProps['switchPopup'] })}
    {...(list === 'none' ? {} : { choices, choice: 'board' })}
    {...(hasSearch === 'true' ? { search: '검색', bell } : {})}
    {...p}
  >
    <SideNavGroup aria-label="주 메뉴">
      <SideNavItem href="#" icon={uiIcon('folder')} current>
        도면
      </SideNavItem>
      <SideNavItem href="#" icon={uiIcon('check-circle')} count={7} state={p.state}>
        내 작업
      </SideNavItem>
      <SideNavItem href="#" icon={uiIcon('calendar')}>
        일정
      </SideNavItem>
      <SideNavItem href="#" icon={uiIcon('settings')}>
        설정
      </SideNavItem>
    </SideNavGroup>
    <SideNavGroup
      label="프로젝트"
      action={
        <Button
          variant="ghost"
          size="s"
          icon="only"
          iconContent={uiIcon('plus')}
          aria-label="새 프로젝트"
        />
      }
    >
      <SideNavItem
        meta={<>{code('P-01')} · 실시설계</>}
        count={15}
        countLabel={(n) => `열린 일 ${n}건`}
        current
      >
        증축 설계
      </SideNavItem>
      <SideNavItem
        meta={<>{code('P-02')} · 계획설계</>}
        count={6}
        countLabel={(n) => `열린 일 ${n}건`}
      >
        주택 신축
      </SideNavItem>
      <SideNavItem
        meta={<>{code('P-03')} · 준공</>}
        count={
          <>
            {uiIcon('check', 's')}
            <span className="ui-vh">닫힘</span>
          </>
        }
      >
        전시장 개보수
      </SideNavItem>
    </SideNavGroup>
  </SideNav>
);

/** The registry's keys (has-search) as the sample's own (hasSearch). */
const named = (p: Record<string, string>) =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [propName(k), v]));

/** Both sides without what differs by design: the registry's hooks for UI.init's pick (in React the current row is
    the caller's state), and the generated ids. */
const plain = (html: string) =>
  normalizeMarkup(
    html
      .replace(/ data-pick/g, '')
      .replace(/ data-ui="(pick|side-nav-switch)"/g, '')
      .replace(/ data-current="true"/g, '')
      // the chooser's list: hidden and opened by UI.init's menu there, in the browser's top layer here
      .replace(/ data-ui="menu"| popover="manual"|(?<=role="menu"[^>]*) hidden(="")?/g, '')
      .replace(/data-state="(closed|open)"/g, 'data-state')
      .replace(/aria-expanded="\w+"/g, 'aria-expanded')
      .replace(/ (id|aria-labelledby)="[^"]*"/g, ' $1="x"'),
  );

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('side-nav', sample)).toEqual([]);
});

test('with the sample filled in, every variant is the registry markup', () => {
  for (const v of registryVariants('side-nav'))
    expect(plain(renderToStaticMarkup(sample(named(v.changed))))).toBe(plain(v.html));
});

test('a place is a link and current as a page; a thing of a labelled group is a button, current as true', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('<a href="#" class="ui-side-nav__item" aria-current="page">');
  expect(html).toContain('<button type="button" class="ui-side-nav__item" aria-current="true">');
});

test('a row that cannot be used says so, stays focusable and ignores a press', () => {
  let pressed = 0;
  const el = sideNavRow({ disabled: true, onClick: () => pressed++, children: '설정' }, 'page');
  const html = renderToStaticMarkup(el);
  expect(html).toContain('aria-disabled="true"');
  expect(html).not.toContain(' disabled');
  const row = (el.props as { children: { props: { onClick: (e: unknown) => void } } }).children;
  let stopped = 0;
  row.props.onClick({ preventDefault: () => stopped++, stopPropagation: () => stopped++ });
  expect([pressed, stopped]).toEqual([0, 2]);
});

test('the search and the bell stand on one line over the places, each only when given', () => {
  const top = (p: SideNavProps) =>
    /<div class="ui-side-nav__top">.*?<\/div>/.exec(renderToStaticMarkup(<SideNav {...p} />))?.[0];
  expect(top({})).toBeUndefined();
  expect(top({ search: '검색' })).toMatch(
    /^<div class="ui-side-nav__top"><button type="button" class="ui-side-nav__item ui-side-nav__search"><svg.*<\/svg><span class="ui-side-nav__title">검색<\/span><\/button><\/div>$/,
  );
  expect(top({ bell: '종' })).toBe(
    '<div class="ui-side-nav__top"><span class="ui-side-nav__bell">종</span></div>',
  );
});

test('the head with choices opens a menu, the current one ticked', () => {
  const html = renderToStaticMarkup(<SideNav name="작업판" choices={choices} choice="garden" />);
  expect(html).toContain('aria-haspopup="menu" aria-expanded="false"');
  expect(html.match(/role="menuitemradio"[^>]*aria-checked="true"/g)).toHaveLength(1);
  expect(html).toContain('role="menu" aria-label="프로젝트"');
});

test('the head says whether the list the page opens is open, once the page says it', () => {
  const head = (switchOpen?: boolean) =>
    /<button[^>]*>/.exec(
      renderToStaticMarkup(<SideNav name="작업판" onSwitch={() => {}} switchOpen={switchOpen} />),
    )![0];
  expect(head()).not.toContain('aria-expanded');
  expect(head(false)).toContain('aria-expanded="false"');
  expect(head(true)).toContain('aria-expanded="true"');
});

test('the head says what the page opens only when the page says it, and never a menu by itself', () => {
  const head = (p: SideNavProps) =>
    /<button[^>]*>/.exec(
      renderToStaticMarkup(<SideNav name="작업판" onSwitch={() => {}} {...p} />),
    )![0];
  expect(head({})).not.toContain('aria-haspopup');
  expect(head({ switchOpen: false })).not.toContain('aria-haspopup');
  expect(head({ switchPopup: 'dialog' })).toContain('aria-haspopup="dialog"');
  expect(head({ choices })).toContain('aria-haspopup="menu"');
});

test('a head or a foot not given is not drawn', () => {
  const html = renderToStaticMarkup(
    <SideNav>
      <SideNavGroup aria-label="주 메뉴">
        <SideNavItem href="#">도면</SideNavItem>
      </SideNavGroup>
    </SideNav>,
  );
  expect(html).not.toMatch(/__head|__foot|__label/);
  expect(html).toContain('<div class="ui-side-nav__body">');
});
