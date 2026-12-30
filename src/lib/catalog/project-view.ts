/* project-view.ts: what the catalogue shows of an open project, as markup (ADR-008; docs/SPEC.md, "Screens"): the
   project chooser, the overview, a value's panel, a part's place in the project. Strings only; catalog.ts places them
   and answers the presses. What is true of the project comes from src/lib/program/session.ts. */
import { UI, type Item } from '../ui/ui';
import {
  api,
  type Group,
  type Part,
  type Preview,
  type Project,
  type ValueFromCode,
  type Write,
  type Written,
} from '../program/api';
import {
  changesWith,
  getSession,
  groups,
  layoutNames,
  partOf,
  presetUpdates,
  refOf,
  valueOf,
} from '../program/session';
import { wordsOf } from '../program/words';

/** The screens that take the middle in place of the cards, by their button in the rail. */
export const screens = [
  { id: 'looks', ko: '모습', glyph: 'shapes' },
  { id: 'from-code', ko: '코드에서 찾기', glyph: 'code' },
  { id: 'map', ko: '디자인 파일 위치', glyph: 'file-text' },
  { id: 'figma', ko: 'Figma 변수', glyph: 'layers' },
  { id: 'activity', ko: '활동', glyph: 'history' },
  /* of the program, not of a project: at the foot of the rail, also with none open */
  { id: 'settings', ko: '설정', glyph: 'settings' },
] as const;
export type ScreenId = (typeof screens)[number]['id'];

/** A write, shown in the change dialog before it is made. */
export interface WriteAsk {
  kind: 'write';
  title: string;
  danger?: boolean;
  action?: 'undo' | 'save' | 'part' | 'update';
  project?: string;
  /** Whether the operation can be told which value file to write into, when the project has several. */
  takesFile?: boolean;
  /** The way on when the project has an older version of the preset (`older_version`): brings the newer one. */
  update?(): void;
  preview(file?: string): Promise<Preview>;
  write(preview: string, file?: string): Promise<Written>;
}
/** What the page around the catalogue is asked to show over it. */
export type Ask =
  | WriteAsk
  | { kind: 'preset'; name: string }
  | { kind: 'link' }
  | { kind: 'unlink'; project: Project }
  | { kind: 'add-value'; group: Group }
  /** The change dialog of create_values_from_code; `written` is told the write's id and files. */
  | {
      kind: 'from-code';
      values: ValueFromCode[];
      written(id: string, files: string[], shifts: { from: string; to: string }[]): void;
    };
/** The page around the catalogue (src/pages/Catalog.tsx). */
export interface CatalogHost {
  /** Shows a dialog; answers once it is closed, with true when it did what it asks about. A write refused before its
      preview (other than `in_use`) rejects with the refusal, for the place that asked to say. */
  ask(what: Ask): Promise<boolean>;
  /** The screen in the middle; null is the cards. */
  show(screen: ScreenId | null): void;
}
/** What the screens can ask of the catalogue. */
export interface CatalogControl {
  openProject(id: string | null): void;
  openScreen(screen: ScreenId | null): void;
  openValue(name: string): void;
  openPart(id: string): void;
  /** Opens the list of projects. */
  chooseProject(): void;
}
/** The two steps of an operation that writes, with its input. */
export const steps = <Input>(operation: Write<Input>, input: Input) => ({
  preview: (file?: string) => operation({ ...input, ...(file && { file }), dry_run: true }),
  write: (preview: string, file?: string) =>
    operation({ ...input, ...(file && { file }), preview }),
});

export const undoAsk = (project: string, write: string): WriteAsk => ({
  kind: 'write',
  title: '저장 전으로 되돌리기',
  action: 'undo',
  project,
  ...steps(api.undo_write, { project, write }),
});

const { esc, icon } = UI;
const n = (count: number) => `<i class="ui-mono">${UI.countWords(count)}</i>`;
const meta = (text: string) => `<span class="ui-list__meta">${text}</span>`;
const row = (data: string, title: string, more = '', mono = false) =>
  `<li><button type="button" class="ui-list__row" ${data}><span class="ui-list__title${mono ? ' ui-mono' : ''}">${title}</span>${more}</button></li>`;
const list = (rows: string[]) =>
  rows.length
    ? `<ul class="ui-list" data-density="compact" data-row="button">${rows.join('')}</ul>`
    : '';
const block = (title: string, count: number | null, body: string) =>
  `<section class="proj__sec"><h3>${title}${count === null ? '' : ' ' + n(count)}</h3>${body}</section>`;
const button = (data: string, opt: { label: string; variant?: string }) =>
  UI.button({ size: 's', variant: 'secondary', ...opt }).replace('<button', `<button ${data}`);
const tag = (tone: string, text: string, sign = '') =>
  `<span class="ui-tag" data-tone="${tone}">${sign ? icon(sign) : ''}${text}</span>`;
/** The banner of something that failed and a person has to mend; it stays until they have. */
const failure = (title: string, text: string) =>
  `<div class="ui-banner" data-type="danger" data-ground="tinted" data-has-action="false" role="status">${icon('x-circle')}<p class="ui-banner__text"><b>${title}</b><span>${text}</span></p></div>`;
export const outsideTag = () => tag('info', '밖에서 바뀜', 'info');

/** The head of the left column: the catalogue's name and 프로젝트 고르기, or the open project. */
export function headHTML(): string {
  const { projects, open: now, ai, problem } = getSession();
  const open = now?.project;
  const why = (p: Project) =>
    p.missing
      ? '폴더 없음'
      : p.problem
        ? '읽을 수 없음'
        : p.design_system
          ? ''
          : '디자인 시스템 없음';
  const opt = (data: string, label: string, role = 'menuitem') =>
    `<button type="button" class="ui-opt" role="${role}" ${data}>${label}</button>`;
  const item = (p: Project) =>
    opt(
      `aria-checked="${p.id === open?.id}" data-value="${esc(p.id)}"`,
      `<span class="proj__name">${esc(p.name)}</span>${why(p) ? `<span class="proj__why">${why(p)}</span>` : ''}`,
      'menuitemradio',
    );
  if (!open && projects?.length === 0)
    return `<b>사무실 기본</b><span class="proj" id="projMenu" data-open="false">${button('data-ask="link"', { label: '프로젝트 연결' })}</span>`;
  const trigger = open
    ? `<button type="button" class="proj__open" aria-haspopup="menu" aria-expanded="false" title="${esc(open.root)}"><span class="ui-vh">프로젝트 바꾸기: </span><b>${esc(open.name)}</b><span class="ui-mono">${esc(open.branch ?? '')}</span>${icon('chevrons-up-down', 's')}</button>`
    : UI.button({ label: '프로젝트 고르기', size: 's', variant: 'secondary' }).replace(
        '<button',
        '<button aria-haspopup="menu" aria-expanded="false"',
      );
  return `${open ? '' : '<b>디자인 시스템</b>'}<span class="proj" id="projMenu" data-ui="menu" data-part="dropdown-menu" data-open="${!!open}">${trigger}
    <div class="ui-float" role="menu" aria-label="프로젝트"${open ? '' : ' data-align="end"'} hidden>${
      projects?.length
        ? projects.map(item).join('')
        : `<p class="proj__none">${projects ? '연결한 프로젝트가 없습니다' : (problem.projects?.message ?? '프로젝트를 읽는 중입니다')}</p>`
    }<hr>${open ? opt('data-value=""', '프로젝트 고르지 않음') : ''}${opt('data-ask="link"', '프로젝트 연결')}${
      open && projects?.some((p) => p.id === open.id)
        ? opt('data-ask="unlink"', '이 프로젝트 연결 끊기')
        : ''
    }${
      ai
        ? `<hr><p class="proj__none"><span class="ui-status-dot" data-tone="${ai.on ? 'ok' : 'danger'}"><i aria-hidden="true"></i>AI 연결 ${ai.on ? '켜짐' : '꺼짐'}</span></p>`
        : ''
    }</div></span>`;
}

/** The parts a newer version has that do not come by themselves, by name; of many, the first ones. */
const newPartsLine = (ids: string[]): string => {
  const named = ids.slice(0, 6).map((id) => UI.items.get(id)?.ko ?? id);
  const more = ids.length - named.length;
  return ids.length
    ? `<p class="proj__line" data-new-parts>새 부품 ${ids.length}개: ${esc(named.join(', '))}${more ? ` 외 ${more}개` : ''}. 새 버전을 받은 뒤 카드를 골라 추가합니다.</p>`
    : '';
};

/** 개요: the project at a glance, beside the cards. */
export function overviewHTML(): string {
  const { project, details, values, parts } = getSession().open!;
  const of = (g: Group) => values.filter((v) => v.group === g).length;
  const valuesBlock = block(
    '값',
    values.length,
    values.length
      ? list(
          groups
            .filter((g) => of(g.id))
            .map((g) => row(`data-value-group="${g.id}"`, g.ko, meta(String(of(g.id))))),
        )
      : `<p class="proj__line">아직 값이 없습니다.</p><div class="proj__acts">${button('data-value-add', { label: '값 추가' })}</div>`,
  );
  if (!details)
    return `<div class="proj__view" data-level="overview"><h2 class="insp__level">개요</h2>
    <dl class="spec"><dt>구성</dt><dd>${layoutNames[project.layout]}</dd><dt>폴더</dt><dd class="ui-mono">${esc(project.root)}</dd></dl></div>
    ${block('부품', null, '<p class="proj__line">부품과 쓰는 곳을 읽고 있습니다.</p>')}
    ${valuesBlock}`;
  const used = [...parts.values()].filter((x) => x.used_by.length).length;
  const { preset } = details;
  const facts: [string, string, boolean][] = [
    ['구성', layoutNames[details.layout], false],
    ['폴더', details.root, true],
    ...details.value_files
      .slice(0, 1)
      .map((f): [string, string, boolean] => [
        '값 파일',
        f + (details.value_files.length > 1 ? ` 외 ${details.value_files.length - 1}개` : ''),
        true,
      ]),
    ...(preset
      ? ([['프리셋', `${preset.name ?? ''} ${preset.version.slice(0, 7)}`.trim(), false]] as [
          string,
          string,
          boolean,
        ][])
      : []),
  ];
  const { fonts } = details;
  return `<div class="proj__view" data-level="overview"><h2 class="insp__level">개요</h2>
    <dl class="spec">${facts.map(([k, v, mono]) => `<dt>${k}</dt><dd${mono ? ' class="ui-mono"' : ''}>${esc(v)}</dd>`).join('')}</dl></div>
    ${
      preset?.problem?.code === 'preset_version_unknown'
        ? block(
            '새 버전이 있는지 알 수 없습니다',
            null,
            `<p class="proj__line">${wordsOf(preset.problem)}</p>`,
          )
        : preset?.problem
          ? `<div class="proj__view">${failure('프로그램을 다시 설치해야 합니다', wordsOf(preset.problem))}</div>`
          : ''
    }
    ${
      preset?.update && preset.id
        ? block(
            '프리셋에 새 버전이 있습니다',
            null,
            `${newPartsLine(preset.new_parts)}<div class="proj__acts">${button('data-preset-update', { label: '프리셋 새 버전 받기' })}</div>`,
          )
        : preset && presetUpdates.has(project.id)
          ? block(
              '프리셋 새 버전을 받았습니다',
              null,
              `<div class="proj__acts">${button('data-preset-undo', { label: '저장 전으로 되돌리기' })}</div>`,
            )
          : ''
    }
    ${block(
      '부품',
      parts.size,
      parts.size
        ? `<p class="proj__line">쓰임 ${used} · 안 쓰임 ${parts.size - used}</p>`
        : '<p class="proj__line">아직 부품이 없습니다. 흐린 카드를 골라 이 프로젝트에 추가하세요.</p>',
    )}
    ${valuesBlock}
    ${
      fonts.length
        ? block(
            '글꼴',
            fonts.length,
            `<dl class="spec">${fonts.map((f) => `<dt>${esc(f.name)}</dt><dd class="ui-mono">${esc(f.path)}</dd>`).join('')}</dl>`,
          )
        : ''
    }`;
}

const usedTag = (part: Part) =>
  part.used_by.length ? tag('ok', '쓰임', 'check') : tag('neutral', '안 쓰임');
const heldPart = (it: Item): Part | undefined => {
  const p = partOf(it);
  return p ? getSession().open?.parts.get(p.id) : undefined;
};

/** A part's state in the project, for its card. */
export function cardTag(it: Item): { inside: boolean; html: string } {
  const part = heldPart(it);
  if (!part) return { inside: false, html: '<span class="ui-vh">프리셋에만 있음</span>' };
  return {
    inside: true,
    html: getSession().open!.outside.has(part.id)
      ? outsideTag()
      : part.used_by.length
        ? '<span class="ui-vh">쓰임</span>'
        : usedTag(part),
  };
}

const place = (part: Part, label: string) =>
  `<div class="proj__part">${usedTag(part)}<span class="ui-mono proj__path" title="${esc(part.path)}">${esc(part.path)}</span>${button('data-part-delete', { label, variant: 'danger' })}</div>`;
const users = (part: Part) =>
  block(
    '이 부품을 쓰는 파일',
    part.used_by.length,
    part.used_by.length
      ? `<ul class="proj__files ui-mono">${part.used_by.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`
      : '',
  );

/** Under a part's name in the right column: where it stands in the project, and 지우기 or 이 프로젝트에 추가. */
export function partHTML(it: Item): string {
  const p = partOf(it);
  if (!p || getSession().open?.reading) return '';
  const part = heldPart(it);
  const whole = p.whole ? `${p.ko} 전체 ` : '';
  return part
    ? place(part, `${whole}지우기`)
    : `<div class="proj__part">${tag('neutral', '프리셋에만 있음')}${button('data-part-add', { label: whole ? `${whole}추가` : '이 프로젝트에 추가', variant: 'primary' })}</div>`;
}
/** The files of the project that use a part; nothing for a part it does not have. */
export function usedByHTML(it: Item): string {
  const part = heldPart(it);
  return part ? users(part) : '';
}

/** The project's parts that no catalogue item shows: its own. */
export const ownParts = (): Part[] => {
  const { open, preset } = getSession();
  const shown = new Set(Object.values(preset?.items ?? {}));
  return open ? [...open.parts.values()].filter((p) => !shown.has(p.id)) : [];
};
/** Their cards: only the project's code draws them, so a card names the folder in place of the look. */
export const ownHTML = (parts: Part[]) => `<section class="frame" data-frame="own">
      <h2 class="frame__label"><b>이 프로젝트에만 있는 부품</b>${n(parts.length)}</h2>
      <div class="frame__grid">${parts
        .map(
          (p) => `<article class="cell" data-own="${esc(p.id)}">
      <div class="cell__stage"><span class="proj__own">${icon('folder')}<span class="ui-mono">${esc(p.path)}</span></span></div>
      <div class="cell__cap"><button type="button" class="cell__pick"><b class="cell__name">${esc(p.id)}</b><span class="cell__en">모양은 프로젝트의 코드에만 있습니다</span></button><span class="proj__card">${p.used_by.length ? '' : usedTag(p)}</span></div>
    </article>`,
        )
        .join('')}</div></section>`;
export function ownPartHTML(part: Part, names: Set<string>): string {
  return `<header class="insp__id"><h2>${esc(part.id)}</h2>${place(part, '지우기')}</header>
    ${users(part)}
    ${block(
      '쓰는 값',
      part.values.length,
      list(
        part.values.map((v) =>
          names.has(v)
            ? row(`data-value-open="${v}"`, v, '', true)
            : `<li><div class="ui-list__row"><span class="ui-list__title ui-mono">${esc(v)}</span></div></li>`,
        ),
      ),
    )}`;
}

/** A value's panel: what it is now, where it is declared, and what changes with it. */
export function valueHTML(v: {
  pending: number;
  ko: string;
  css: string;
  now: string;
  was: string | null;
  swatch: (text: string) => string;
  /** A colour as it comes to: its code, and its share when it is see-through. */
  colour: (css: string) => string;
}): string {
  const d = valueOf(v.css)!;
  const comesTo = (text: string | null) => {
    const now = d.group === 'color' && text ? v.colour(text) : (text ?? '');
    return v.swatch(now) + esc(now);
  };
  const also = changesWith(v.css);
  const ref = refOf(d.value);
  const open = getSession().open!;
  return `<header class="insp__id"><div class="insp__top"><h2>${esc(v.ko)}</h2>${button('data-value-delete', { label: '지우기', variant: 'danger' })}</div>${v.ko === v.css ? '' : `<p class="insp__en"><span class="ui-mono">${v.css}</span></p>`}${open.outside.has(v.css) ? `<div class="proj__part">${outsideTag()}</div>` : ''}</header>
    ${block(
      '값',
      null,
      `<p class="proj__now ui-mono">${v.was === null ? '' : `<s>${v.swatch(v.was)}${esc(v.was)}</s>${icon('arrow-right', 's')}`}<b>${v.swatch(v.now)}${esc(v.now)}</b></p>
      ${v.was === null ? '' : `<p class="proj__line">아직 저장 전</p><div class="proj__acts">${button('data-pane-go="changes"', { label: `변경 ${v.pending}개 확인` })}${button('data-value-revert', { label: '되돌리기' })}</div>`}
      <dl class="spec">${ref ? `<dt>가리키는 값</dt><dd class="ui-mono">${valueOf(ref) ? `<button type="button" class="ui-link" data-type="inline" data-value-open="${ref}">${ref}</button>` : ref}</dd>` : ''}${Object.entries(
        d.themes,
      )
        .map(
          ([theme, text]) =>
            `<dt>${theme === 'dark' ? '어두운 테마' : esc(theme)}</dt><dd class="ui-mono proj__theme">${comesTo(text.resolved ?? text.value)}</dd>`,
        )
        .join('')}<dt>선언된 곳</dt><dd class="ui-mono">${esc(d.file)}:${d.line}</dd></dl>`,
    )}
    ${block(
      '같이 바뀌는 것',
      also.values.length + also.parts.length,
      list([
        ...also.values.map((css) => row(`data-value-open="${css}"`, css, '', true)),
        ...also.parts.map((id) =>
          row(`data-part-open="${esc(id)}"`, esc(UI.items.get(id)?.ko ?? id), meta('부품')),
        ),
      ]),
    )}`;
}

/** The foot of 변경 for an open project: one preview for every collected value. */
export const footHTML = () =>
  `<p class="ui-inline-error proj__refused" data-type="error" role="alert" id="refused"></p>${UI.button({ variant: 'primary', label: '저장 전 미리보기' }).replace('<button', '<button data-preview')}
   <div class="pane__pair">${button('data-reset', { label: '전부 되돌리기', variant: 'ghost' })}</div>`;
