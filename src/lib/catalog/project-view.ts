/* project-view.ts: what the catalogue shows of an open project, as markup (ADR-008; docs/SPEC.md, "Screens"): the
   project chooser, the overview, a value's panel, a part's place in the project. Strings only; catalog.ts places them
   and answers the presses. What is true of the project comes from src/lib/program/open-project.ts. */
import { UI } from '../ui/ui';
import { hrefOf } from '../program/nav';
import {
  changesWith,
  partOf,
  partsOf,
  valueOf,
  type Edits,
  type PresetPart,
} from '../program/open-project';
import {
  fonts,
  groups,
  preset,
  projects,
  valueFile,
  type DiffFile,
  type Group,
  type SampleProject,
} from '../program/sample';
import type { Item } from '../ui/ui';

/** A write asked for on the catalogue, shown in the change dialog before anything is written. */
export type ChangeRequest =
  | {
      kind: 'change';
      title: string;
      branch: string;
      files: DiffFile[];
      also: string[];
      danger?: boolean;
    }
  | { kind: 'in-use'; title: string; branch: string; usedBy: string[] };
/** What the page around the catalogue does for it: shows the change dialog, and answers whether 쓰기 was pressed. */
export interface CatalogHost {
  change(request: ChangeRequest): Promise<boolean>;
}

const { esc, icon } = UI;
const n = (count: number) => `<i class="ui-mono">${UI.countWords(count)}</i>`;
const row = (data: string, title: string, meta = '', mono = false) =>
  `<li><button type="button" class="ui-list__row" ${data}><span class="ui-list__title${mono ? ' ui-mono' : ''}">${title}</span>${meta}</button></li>`;
const list = (rows: string[]) =>
  `<ul class="ui-list" data-density="compact" data-row="button">${rows.join('')}</ul>`;
const block = (title: string, count: number | null, body: string) =>
  `<section class="proj__sec"><h3>${title}${count === null ? '' : ' ' + n(count)}</h3>${body}</section>`;
const button = (data: string, opt: { label: string; variant?: string }) =>
  UI.button({ size: 's', variant: 'secondary', ...opt }).replace('<button', `<button ${data}`);

/** The project a catalogue can open; a project whose folder is gone or that has no design system still opens at its
    old screen (docs/SPEC.md, "Where each screen is now"). */
export const opens = (p: SampleProject) => !p.missing && !p.noDesignSystem;

/** The head of the left column: the catalogue's name and 프로젝트 고르기, or the open project. */
export function headHTML(open: SampleProject | null): string {
  const item = (p: SampleProject) =>
    opens(p)
      ? `<button type="button" class="ui-opt" role="menuitemradio" aria-checked="${p.id === open?.id}" data-value="${p.id}">${esc(p.name)}</button>`
      : `<button type="button" class="ui-opt" role="menuitem" data-href="${hrefOf({ screen: 'overview', project: p.id })}">${esc(p.name)}<span class="proj__why">${p.missing ? '폴더 없음' : '디자인 시스템 없음'}</span></button>`;
  const trigger = open
    ? `<button type="button" class="proj__open" aria-haspopup="menu" aria-expanded="false" title="${esc(open.root)}"><span class="ui-vh">프로젝트 바꾸기: </span><b>${esc(open.name)}</b><span class="ui-mono">${esc(open.branch)}</span>${icon('chevrons-up-down', 's')}</button>`
    : UI.button({ label: '프로젝트 고르기', size: 's', variant: 'secondary' }).replace(
        '<button',
        '<button aria-haspopup="menu" aria-expanded="false"',
      );
  return `${open ? '' : '<b>디자인 시스템</b>'}<span class="proj" id="projMenu" data-ui="menu" data-part="dropdown-menu" data-open="${!!open}">${trigger}
    <div class="ui-float" role="menu" aria-label="프로젝트"${open ? '' : ' data-align="end"'} hidden>${projects.map(item).join('')}<hr>${open ? '<button type="button" class="ui-opt" role="menuitem" data-value="">프로젝트 고르지 않음</button>' : ''}<button type="button" class="ui-opt" role="menuitem" data-href="${hrefOf({ screen: 'projects', dialog: 'link-project' })}">프로젝트 연결</button></div></span>`;
}

/** 개요: the project at a glance, beside the cards. `names` are the values the page shows. */
export function overviewHTML(p: SampleProject, names: string[]): string {
  const parts = [...partsOf(p.id).values()];
  const used = parts.filter((x) => x.usedBy.length).length;
  const of = (g: Group) => names.filter((x) => valueOf(p.id, x)!.group === g).length;
  const facts: [string, string, boolean][] = [
    ['구성', p.layout, false],
    ['폴더', p.root, true],
    ['값 파일', valueFile, true],
    ['프리셋', `${preset.name} ${preset.version}`, false],
  ];
  return `<div class="proj__view" data-level="overview"><h2 class="insp__level">개요</h2>
    <dl class="spec">${facts.map(([k, v, mono]) => `<dt>${k}</dt><dd${mono ? ' class="ui-mono"' : ''}>${esc(v)}</dd>`).join('')}</dl></div>
    ${block('부품', parts.length, `<p class="proj__line">쓰임 ${used} · 안 쓰임 ${parts.length - used}</p>`)}
    ${block(
      '값',
      names.length,
      list(
        groups
          .filter((g) => of(g.id))
          .map((g) =>
            row(
              `data-value-group="${g.id}"`,
              g.ko,
              `<span class="ui-list__meta">${of(g.id)}</span>`,
            ),
          ),
      ),
    )}
    ${block('글꼴', fonts.length, `<dl class="spec">${fonts.map((f) => `<dt>${f.name}</dt><dd>${f.use}</dd>`).join('')}</dl>`)}`;
}

/** A part's state in the project, for its card. */
export function cardTag(project: string, it: Item): { inside: boolean; html: string } {
  const part = partsOf(project).get(partOf(it, it.ko).id);
  if (!part) return { inside: false, html: '<span class="ui-vh">프리셋에만 있음</span>' };
  return {
    inside: true,
    html: part.usedBy.length
      ? `<span class="ui-tag" data-tone="ok">${icon('check')}쓰임</span>`
      : '<span class="ui-tag" data-tone="neutral">안 쓰임</span>',
  };
}

/** Under a part's name in the right column: where it stands in the project, and 지우기 or 이 프로젝트에 추가. */
export function partHTML(project: string, it: Item): string {
  const p = partOf(it, it.ko);
  const part = partsOf(project).get(p.id);
  const whole = p.whole ? `${p.ko} 전체 ` : '';
  if (!part)
    return `<div class="proj__part"><span class="ui-tag" data-tone="neutral">프리셋에만 있음</span>${button('data-part-add', { label: whole ? `${whole}추가` : '이 프로젝트에 추가', variant: 'primary' })}</div>`;
  return `<div class="proj__part">${cardTag(project, it).html}<span class="ui-mono proj__path" title="${esc(part.path)}">${esc(part.path)}</span>${button('data-part-delete', { label: `${whole}지우기`, variant: 'danger' })}</div>`;
}
/** The files of the project that use a part; nothing for a part it does not have. */
export function usedByHTML(project: string, it: Item): string {
  const part = partsOf(project).get(partOf(it, it.ko).id);
  if (!part) return '';
  return block(
    '이 부품을 쓰는 파일',
    part.usedBy.length,
    part.usedBy.length
      ? `<ul class="proj__files ui-mono">${part.usedBy.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`
      : '',
  );
}

/** A value's panel: what it is now, where it is declared, and what changes with it. */
export function valueHTML(
  project: string,
  v: { ko: string; css: string; now: string; was: string | null; swatch: (text: string) => string },
  names: Map<string, string>,
): string {
  const d = valueOf(project, v.css)!;
  const also = changesWith(project, [v.css]);
  const opensValue = (css: string) =>
    names.has(css)
      ? row(`data-value-open="${css}"`, css, '', true)
      : `<li><div class="ui-list__row"><span class="ui-list__title ui-mono">${css}</span></div></li>`;
  return `<header class="insp__id"><h2>${esc(v.ko)}</h2><p class="insp__en"><span class="ui-mono">${v.css}</span></p></header>
    ${block(
      '값',
      null,
      `<p class="proj__now ui-mono">${v.was === null ? '' : `<s>${v.swatch(v.was)}${esc(v.was)}</s>${icon('arrow-right', 's')}`}<b>${v.swatch(v.now)}${esc(v.now)}</b></p>
      ${v.was === null ? '' : `<div class="proj__acts">${button('data-pane-go="changes"', { label: '변경에서 보기' })}${button(`data-value-revert="${v.css}"`, { label: '되돌리기', variant: 'ghost' })}</div>`}
      <dl class="spec">${d.ref ? `<dt>가리키는 값</dt><dd class="ui-mono">${names.has(d.ref) ? `<button type="button" class="ui-link" data-type="inline" data-value-open="${d.ref}">${d.ref}</button>` : d.ref}</dd>` : ''}${d.dark ? `<dt>어두운 테마</dt><dd class="ui-mono">${esc(d.dark)}</dd>` : ''}<dt>선언된 곳</dt><dd class="ui-mono">${d.file}:${d.line}</dd></dl>`,
    )}
    ${block(
      '같이 바뀌는 것',
      also.values.length + also.parts.length,
      list([
        ...also.values.map(opensValue),
        ...also.parts.map((id) =>
          row(
            `data-goto="${id}"`,
            esc(UI.items.get(id)?.ko ?? id),
            '<span class="ui-list__meta">부품</span>',
          ),
        ),
      ]),
    )}`;
}

/** The foot of 변경 for an open project: one preview for every collected value. */
export const footHTML = () =>
  `${UI.button({ variant: 'primary', label: '미리보기' }).replace('<button', '<button data-preview')}
   <div class="pane__pair">${button('data-reset', { label: '전부 되돌리기', variant: 'ghost' })}</div>`;

/** What the change dialog is asked to show, per write. */
export const requests = {
  values: (p: SampleProject, edits: Edits, files: DiffFile[]): ChangeRequest => {
    const names = Object.keys(edits);
    const also = changesWith(p.id, names);
    return {
      kind: 'change',
      title: `값 ${names.length}개 바꾸기`,
      branch: p.branch,
      files,
      also: [...also.values, ...also.parts],
    };
  },
  add: (p: SampleProject, part: PresetPart, files: DiffFile[]): ChangeRequest => ({
    kind: 'change',
    title: `${part.ko}${part.whole ? ' 전체' : ''} 추가`,
    branch: p.branch,
    files,
    also: [],
  }),
  remove: (p: SampleProject, part: PresetPart, files: DiffFile[]): ChangeRequest => {
    const usedBy = partsOf(p.id).get(part.id)?.usedBy ?? [];
    const title = `${part.ko}${part.whole ? ' 전체' : ''}`;
    return usedBy.length
      ? { kind: 'in-use', title: `지울 수 없습니다: ${title}`, branch: p.branch, usedBy }
      : {
          kind: 'change',
          title: `${title} 지우기`,
          branch: p.branch,
          files,
          also: [],
          danger: true,
        };
  },
};
