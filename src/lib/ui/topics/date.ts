/* Topic: 날짜와 시간 (Date and time). Registry and behaviour; the look is in date.css.
   The month grid is one component, inline-calendar (part "calendar"); the date picker and the range
   picker put the same grid in a floating panel. Floating panels here use the popover attribute, so
   they sit in the top layer and are never cut by the frame around the cells;
   behaviours/date/date-pop.ts places them under their button. The samples use a fixed "today" (10 December 2026)
   so that the screen does not change from day to day; a project passes its own. */
import { wireDateField } from '../behaviours/date/date-field';
import { wireDatePicker } from '../behaviours/date/date-picker';
import { dayCount, short, wireDateRangePicker } from '../behaviours/date/date-range-picker';
import { gridHTML, wireInlineCalendar } from '../behaviours/date/inline-calendar';
import { monthRowInner, wireMonthPicker, yearInner } from '../behaviours/date/month-picker';
import { viewInner, wireMonthView } from '../behaviours/date/month-view';
import { wireTimePicker } from '../behaviours/date/time-picker';
import { weekInner, wireWeekStrip } from '../behaviours/date/week-strip';
import { wireWheelPicker } from '../behaviours/date/wheel-picker';
import { UI, type Topic, type El, type Props } from '../ui';
import {
  addDays,
  longDay as long,
  numberDay,
  pad,
  parseDay as parse,
  WEEKDAYS as WD,
  type DayEntry,
} from '../days';
import { dueTitle, dueWords } from '../due';
import { axisMarks, barPlace, dateSide, place, spanOf, weekends } from '../schedule';

const { icon, attrs, $, on } = UI;

const TODAY = '2026-12-10';
const events: Record<string, string> = {
  '2026-12-03': '구조 검토',
  '2026-12-14': '설계 회의',
  '2026-12-18': '도면 제출',
  '2026-12-22': '현장 답사',
  '2027-01-07': '모형 반입',
};

/* ---------- the month grid (inline-calendar) ---------- */

const calendar = (o: Props, more = '') =>
  `<div class="ui-inline-calendar" data-ui="calendar" data-month="${o.month}"${o.value ? ` data-value="${o.value}"` : ''}${o.mode ? ` data-mode="${o.mode}"` : ''}${o.from ? ` data-from="${o.from}"` : ''}${o.to ? ` data-to="${o.to}"` : ''}${o.dots ? ' data-dots' : ''}${o.dates === 'numbers' ? ' data-dates="numbers"' : ''}${more}>${gridHTML({ ...o, month: o.month, today: TODAY, events })}</div>`;

/* ---------- the month of a schedule (month-view) ---------- */

const work: Record<string, DayEntry> = {
  '2026-12-03': { names: ['구조 검토'] },
  '2026-12-07': { late: 2 },
  '2026-12-09': { late: 1 },
  '2026-12-10': { due: 1 },
  '2026-12-14': { names: ['설계 회의'], due: 3 },
  '2026-12-16': { due: 2 },
  '2026-12-18': { names: ['중간 도면 제출과 설명서 묶기', '모형 사진 찍기', '패널 출력'], due: 4 },
  '2026-12-22': { names: ['현장 답사'] },
  '2026-12-29': { due: 1 },
  '2027-01-07': { names: ['모형 반입'] },
};
/* data-ground and data-name-lines are written only when asked for */
const monthView = (
  { ground, 'name-lines': lines, height, dates, ...p }: Props,
  month = '2026-12',
  value = '2026-12-14',
) => {
  const asked = {
    ground: ground === 'recessed' ? ground : undefined,
    'name-lines': lines === 'two' ? lines : undefined,
    height: height === 'fill' ? height : undefined,
    dates: dates === 'numbers' ? dates : undefined,
  };
  return `<div ${attrs('month-view', { ...p, ...asked })} data-ui="month-view" data-month="${month}" data-value="${value}">${viewInner({ month, value, today: TODAY, days: work, ground, dates })}</div>`;
};

/* ---------- the work with a due date on one axis (schedule-bars) ---------- */

type BarRow = {
  title: string;
  start: string;
  end: string;
  of: [number, number];
  category: string;
  status: string;
};
/* the categories of the samples, by their number: 설계, 구조, 시공 */
const FIELDS: Record<string, string> = { '1': '설계', '2': '구조', '5': '시공' };
const barRows: BarRow[] = [
  {
    title: '구조 검토 의견 반영',
    start: '2026-12-01',
    end: '2026-12-11',
    of: [2, 4],
    category: '2',
    status: 'doing',
  },
  {
    title: '1층 창호 도면',
    start: '2026-11-20',
    end: '2026-12-18',
    of: [5, 8],
    category: '1',
    status: 'review',
  },
  {
    title: '외장재 견본 고르기',
    start: '2026-12-09',
    end: '2026-12-22',
    of: [0, 5],
    category: '1',
    status: 'ask',
  },
  {
    title: '현장 가설 계획',
    start: '2026-12-07',
    end: '2027-01-08',
    of: [9, 14],
    category: '5',
    status: 'waiting',
  },
];
const scheduleBars = (p: Props) => {
  const { events, passed, ...v } = p;
  const rows = barRows.map((r, i) =>
    passed === 'true' && i === 0 ? { ...r, end: '2026-12-08' } : r,
  );
  const span = spanOf(
    rows.map((r) => r.end),
    { today: TODAY },
  );
  const eventAt = place(span, '2026-12-04', 0.5);
  const eventRow = `<li class="ui-schedule-bars__row" data-kind="events"><span class="ui-schedule-bars__label">${icon('flag')}<span class="ui-schedule-bars__title">제출</span></span><span class="ui-schedule-bars__lane"><span class="ui-schedule-bars__event" data-words="after" style="--_x:${eventAt}%;--_room:${100 - eventAt}" title="기본설계 2026.12.04"><span class="ui-schedule-bars__name">기본설계</span><span class="ui-vh"> 2026.12.04</span></span></span></li>`;
  return `<div ${attrs('schedule-bars', v)}><div class="ui-schedule-bars__head"><div class="ui-schedule-bars__heading"><b>일정</b><small>기한이 있는 일 ${barRows.length}건</small></div><div class="ui-schedule-bars__axis" aria-hidden="true">${axisMarks(
    span,
    TODAY,
  )
    .map(
      (m) =>
        `<span data-kind="${m.kind}"${m.close ? ' data-close=""' : ''} style="--_x:${m.x}%;--_need:${m.need}">${m.words}</span>`,
    )
    .join(
      '',
    )}</div></div><div class="ui-schedule-bars__body"><div class="ui-schedule-bars__ground" aria-hidden="true"><div class="ui-schedule-bars__days">${weekends(
    span,
  )
    .map((w) => `<i class="ui-schedule-bars__weekend" style="--_x:${w.x}%;--_w:${w.w}%"></i>`)
    .join(
      '',
    )}<i class="ui-schedule-bars__now" style="--_x:${place(span, TODAY, 0.5)}%"></i></div></div><ul class="ui-schedule-bars__list">${events === 'true' ? eventRow : ''}${rows
    .map((r) => {
      const b = barPlace(span, r.start, r.end),
        over = r.end < TODAY,
        date = dateSide(b, over);
      return `<li class="ui-schedule-bars__row" data-category="${r.category}"><span class="ui-schedule-bars__label">${UI.statusTag(r.status, '', 'sign', 'pie')}${UI.tag('neutral', FIELDS[r.category], 'auto', 'quiet', { category: r.category, width: 'even' })}<span class="ui-schedule-bars__title">${r.title}</span><span class="ui-schedule-bars__note">${r.of[0]} / ${r.of[1]}</span></span><span class="ui-schedule-bars__lane"><i class="ui-schedule-bars__bar" aria-hidden="true"${b.cut ? ' data-cut=""' : ''}${r.of[0] ? ' data-done=""' : ''} style="--_x:${b.x}%;--_w:${b.w}%;--_at:${(r.of[0] / r.of[1]) * 100}%"></i><time class="ui-schedule-bars__end" datetime="${r.end}"${dueWords(r.end, { today: TODAY, soon: 1 }).when !== 'later' ? ' data-near=""' : ''} data-side="${date.side}" style="--_x:${date.x}%"><span class="ui-vh">${numberDay(r.start)}부터 </span>${over ? icon('alert') : ''}${numberDay(r.end)}${over ? '<span class="ui-vh"> 지남</span>' : ''}</time></span></li>`;
    })
    .join('')}</ul></div></div>`;
};

const dateField = (p: Props, value = '2026-12-14') => {
  const d = parse(value),
    err = p.state === 'error';
  const [y, m, dd] = err
    ? ['2026', '02', '30']
    : [String(d.getFullYear()), pad(d.getMonth() + 1), pad(d.getDate())];
  const id = UI.uid('df');
  const off = p.state === 'disabled' ? ' disabled' : '';
  /* with the names of the boxes shown, an empty one: value and placeholder */
  const box = (v: string, name: string) =>
    p.placeholders === 'true' ? `value="" placeholder="${name}"` : `value="${v}"`;
  const [opener, layer] =
    p.calendar === 'false'
      ? ['', '']
      : [
          `<button type="button" class="ui-date-field__open" data-open="#${id}-days" aria-haspopup="dialog" aria-label="달력 열기"${off}>${icon('calendar')}</button>`,
          `<dialog class="ui-layer ui-bottom-sheet ui-responsive-modal" data-type="content" data-closable="true" data-size="s" id="${id}-days" aria-labelledby="${id}"><span class="ui-bottom-sheet__handle"></span><header class="ui-bottom-sheet__head"><h2 class="ui-bottom-sheet__title">제출일</h2><button type="button" class="ui-button" data-variant="ghost" data-size="s" data-icon="only" aria-label="닫기" data-close>${icon('close')}</button></header><div class="ui-bottom-sheet__text"><div class="ui-inline-calendar ui-date-field__days" data-ui="calendar" data-dates="numbers"></div></div></dialog>`,
        ];
  return `<div ${attrs('date-field', { state: p.state, calendar: p.calendar === 'false' ? 'false' : undefined })} data-ui="date-field" role="group" aria-labelledby="${id}"><span class="ui-label" id="${id}">제출일</span><div class="ui-input ui-date-field__box"${err ? ' aria-invalid="true"' : ''}><input data-seg="y" inputmode="numeric" maxlength="4" ${box(y, '연도')} aria-label="년"${err ? ' aria-invalid="true"' : ''}${p.state === 'disabled' ? ' disabled' : ''}><i>.</i><input data-seg="m" inputmode="numeric" maxlength="2" ${box(m, '월')} aria-label="월"${err ? ' aria-invalid="true"' : ''}${p.state === 'disabled' ? ' disabled' : ''}><i>.</i><input data-seg="d" inputmode="numeric" maxlength="2" ${box(dd, '일')} aria-label="일"${err ? ' aria-invalid="true"' : ''}${p.state === 'disabled' ? ' disabled' : ''}><span class="ui-date-field__wd">${err || p.placeholders === 'true' ? '' : `(${WD[d.getDay()]})`}</span>${opener}</div><span class="ui-help" aria-live="polite"${err ? ' data-tone="error"' : ''}>${err ? icon('alert', 's') + '2월에는 30일이 없습니다' : '↑ ↓ 키로 하나씩 바꿉니다'}</span>${layer}</div>`;
};

const pickerField = (value: string, open: boolean) => {
  const id = UI.uid('dp');
  return `<div class="ui-date-picker" data-ui="date-picker"><span class="ui-label">제출일</span><button type="button" class="ui-input ui-date-picker__button" aria-haspopup="dialog" aria-expanded="${open}"${open ? '' : ` popovertarget="${id}"`}><span class="ui-date-picker__value">${long(value)}</span>${icon('calendar')}</button>${
    open
      ? `<div class="ui-float ui-date-picker__pop" data-static>${calendar({ month: value.slice(0, 7), value })}</div>`
      : `<div class="ui-float ui-date-picker__pop" id="${id}" popover role="dialog" aria-label="날짜 고르기">${calendar({ month: value.slice(0, 7), value })}</div>`
  }</div>`;
};

const rangeField = (from: string, to: string, { expanded, dates }: Props) => {
  const open = expanded === 'true';
  const numbers = dates === 'numbers';
  const day = numbers ? numberDay : short;
  const id = UI.uid('dr');
  const cal = calendar({ month: from.slice(0, 7), from, to, mode: 'range', dates });
  return `<div ${attrs('date-range-picker', { expanded, dates: numbers ? dates : undefined })} data-ui="date-range-picker"><span class="ui-label">전시 기간</span><button type="button" class="ui-input ui-date-picker__button" aria-haspopup="dialog" aria-expanded="${open}"${open ? '' : ` popovertarget="${id}"`}><span class="ui-date-range-picker__value"><b>${day(from)}</b><i>–</i><b>${day(to)}</b><em>${dayCount(from, to)}일</em></span>${icon('calendar')}</button>${
    open
      ? `<div class="ui-float ui-date-picker__pop" data-static>${cal}<p class="ui-date-range-picker__note">${day(from)} – ${day(to)} · ${dayCount(from, to)}일</p></div>`
      : `<div class="ui-float ui-date-picker__pop" id="${id}" popover role="dialog" aria-label="기간 고르기">${cal}<p class="ui-date-range-picker__note">시작일을 고른 뒤 끝날을 고르세요</p></div>`
  }</div>`;
};

const monthPicker = (p: Props, value = '2026-12') => {
  const y = +value.slice(0, 4);
  const [min, max] = p.limits === 'true' ? ['2026-04', '2026-12'] : [];
  const limits = min ? ` data-min="${min}" data-max="${max}"` : '';
  if (p.form === 'row')
    return `<div ${attrs('month-picker', { state: p.state, form: 'row', dates: p.dates === 'numbers' ? p.dates : undefined })} data-ui="month-picker" data-value="${value}"${limits} role="group" aria-label="달">${monthRowInner(value, p.dates, min, max)}</div>`;
  return `<div ${attrs('month-picker', { state: p.state })} data-ui="month-picker" data-year="${y}" data-value="${value}"${limits}>${yearInner(y, value, TODAY.slice(0, 7), min, max)}</div>`;
};

const times = Array.from(
  { length: 19 },
  (_, i) => `${pad(9 + Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`,
);
const timePicker = (p: Props, value = '14:30') => {
  const id = UI.uid('tp'),
    open = p.expanded === 'true';
  const list = times
    .map(
      (t) =>
        `<li class="ui-opt" role="option" tabindex="-1" aria-selected="${t === value}" data-time="${t}"><span class="ui-tabular">${t}</span></li>`,
    )
    .join('');
  return `<div ${attrs('time-picker', p)} data-ui="time-picker"><span class="ui-label">회의 시각</span><button type="button" class="ui-input ui-time-picker__button" aria-haspopup="listbox" aria-expanded="${open}"${open ? '' : ` popovertarget="${id}"`}${p.state === 'disabled' ? ' disabled' : ''}><span class="ui-time-picker__value ui-tabular">${value}</span>${icon('clock')}</button>${
    open
      ? `<ul class="ui-float ui-time-picker__pop" data-static role="listbox" aria-label="시각">${list}</ul>`
      : `<ul class="ui-float ui-date-picker__pop ui-time-picker__pop" id="${id}" popover role="listbox" aria-label="시각">${list}</ul>`
  }</div>`;
};

const wheelCols: Record<string, string[]> = {
  half: ['오전', '오후'],
  hour: Array.from({ length: 12 }, (_, i) => String(i + 1)),
  minute: ['00', '10', '20', '30', '40', '50'],
};
const wheel = (p: Props, v: Record<string, string> = { half: '오후', hour: '2', minute: '30' }) =>
  `<div ${attrs('wheel-picker', p)} data-ui="wheel-picker">${Object.entries(wheelCols)
    .map(
      ([k, list]) =>
        `<div class="ui-wheel-picker__col" data-col="${k}" role="listbox" tabindex="0" aria-label="${({ half: '오전 오후', hour: '시', minute: '분' } as Record<string, string>)[k]}">${list.map((x) => `<span role="option" aria-selected="${x === v[k]}">${x}</span>`).join('')}</div>`,
    )
    .join('')}<span class="ui-wheel-picker__band" aria-hidden="true"></span></div>`;

const presets: [string, string, number, number][] = [
  ['today', '오늘', 0, 0],
  ['week', '이번 주', -4, 2],
  ['last7', '지난 7일', -6, 0],
  ['month', '이번 달', -9, 21],
];
const presetChips = (p: Props, picked = 'week') =>
  `<div ${attrs('date-presets', p)} role="radiogroup" aria-label="빠른 기간" data-ui="radios">${presets.map(([v, t]) => `<button type="button" role="radio" class="ui-chip" data-value="${v}" aria-checked="${v === picked}" tabindex="${v === picked ? 0 : -1}">${t}</button>`).join('')}</div>`;

const weekStrip = (p: Props, start = '2026-12-06', value = TODAY) =>
  `<div ${attrs('week-strip', p)} data-ui="week-strip" data-start="${start}" data-value="${value}">${weekInner(start, value, { today: TODAY, events })}</div>`;

export const date: Topic = {
  id: 'date',
  ko: '날짜와 시간',
  en: 'Date and time',
  group: 'parts',
  note: '날짜와 시각을 고르고 넣는 것',
  items: [
    {
      id: 'date-picker',
      ko: '데이트 피커',
      en: 'Date picker',
      also: ['날짜 선택', '달력 팝업', '캘린더 피커'],
      keywords: ['누르면 달력이 뜨는 칸', '달력에서 날짜 고르기', '달력 아이콘 칸'],
      use: '날짜 하나를 달력에서 골라 넣을 때. 휴대폰의 기본 달력이 나은 화면에서는 브라우저의 <input type="date">에 ui-input 클래스를 붙인다. 모양은 이 칸과 같다.',
      diff: { 'inline-calendar': '칸을 눌러야 달력이 뜬다', 'date-field': '달력에서만 고른다' },
      needs: ['form'],
      props: { expanded: ['false', 'true'] },
      parts: { 칸: 'field', '달력 판': 'popover', 달력: 'calendar' },
      tokens: [
        'color/surface',
        'color/press',
        'color/ink-3',
        'color/focus',
        'space/1',
        'space/2',
        'space/3',
        'size/hit-touch',
        'line/edge',
      ],
      wide: true,
      render: (p) => pickerField('2026-12-14', p.expanded === 'true'),
    },
    {
      id: 'date-field',
      ko: '날짜 입력 칸',
      en: 'Date field',
      also: ['날짜 인풋', '연월일 칸', '세그먼트 날짜'],
      keywords: ['연 월 일을 나눠 치는 칸', '숫자로 날짜 넣기', '화살표 키로 날짜 바꾸기'],
      use: '날짜를 숫자로 빨리 치거나, 칸 끝의 버튼으로 달력을 열어 고를 때. 생일처럼 외우는 날짜는 달력 버튼을 뺀다.',
      diff: {
        'date-picker': '숫자로도 친다. 달력은 버튼으로 연다',
        'text-field': '연월일 칸이 나뉜다',
      },
      needs: ['form', 'basics', 'feedback'],
      props: {
        state: ['default', 'error', 'disabled'],
        calendar: ['true', 'false'],
        placeholders: ['false', 'true'],
      },
      labels: { calendar: '달력 버튼', placeholders: '빈칸에 이름' },
      parts: {
        라벨: 'label',
        연: 'year',
        월: 'month',
        일: 'day',
        요일: 'weekday',
        '달력 버튼': 'open',
        '달력 버튼 자리의 것': 'end',
        도움말: 'helper-text',
      },
      slots: { props: ['label', 'helper-text', 'end'] },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/ink-4',
        'color/line',
        'color/line-control',
        'color/focus',
        'color/danger',
        'type/body',
        'type/input-touch',
        'space/1',
        'space/2',
        'size/hit-touch',
        'radius/s',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) => dateField(p),
    },
    {
      id: 'date-range-picker',
      ko: '기간 선택',
      en: 'Date range picker',
      also: ['레인지 피커', '기간 달력', '시작일 종료일'],
      keywords: ['시작과 끝을 고르는 달력', '날짜 두 개 사이가 칠해짐', '며칠간 고르기'],
      use: '시작일과 끝날을 함께 고를 때.',
      diff: { 'date-picker': '두 날짜와 그 사이', 'date-presets': '달력에서 직접 고른다' },
      needs: ['form'],
      props: { expanded: ['false', 'true'], dates: ['words', 'numbers'] },
      labels: { dates: '날짜 쓰기', words: '12.14', numbers: '2026.12.14' },
      parts: { 라벨: 'label', 시작: 'start', 끝: 'end', 사이: 'range' },
      /* the start, the end and the days between come from the value; the label is the caller's */
      slots: { props: ['label'] },
      tokens: [
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/label',
        'weight/body',
        'space/1',
        'space/2',
        'space/3',
        'line/hair',
      ],
      wide: true,
      render: (p) => rangeField('2026-12-14', '2026-12-18', p),
    },
    {
      id: 'month-picker',
      ko: '월 선택',
      en: 'Month picker',
      also: ['월 피커', '연월 선택'],
      keywords: [
        '열두 달 네모 판',
        '날짜 말고 달만 고르기',
        '연도 넘기며 달 고르기',
        '한 달씩 앞뒤로 넘기는 줄',
        '이번 달 버튼',
      ],
      use: '날까지는 필요 없고 달만 고를 때. 한 달 치 내용(가계부, 근무표) 위에서는 한 줄(form="row")로 놓고 앞뒤로 넘긴다.',
      rules: [
        '아직 오지 않은 달이나 기록이 없는 달은 고르지 못하게 처음(min)과 마지막(max) 달을 준다. 그 밖의 달은 흐려지고 화살표도 거기에서 멈춘다.',
      ],
      diff: { 'date-picker': '날이 아니라 달을 고른다' },
      needs: ['basics'],
      props: {
        state: ['default', 'hover'],
        form: ['grid', 'row'],
        dates: ['words', 'numbers'],
        limits: ['false', 'true'],
      },
      labels: {
        limits: '고를 수 있는 처음과 마지막 달',
        form: '모양',
        grid: '열두 달',
        row: '한 줄',
        dates: '줄의 달 쓰기',
        words: '2026년 12월',
        numbers: '2026.12',
      },
      parts: { 해: 'year', 달: 'month' },
      /* slots: none; the year and the twelve months are drawn from the value */
      slots: {},
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/line-control',
        'color/cta',
        'color/cta-hover',
        'color/on-cta',
        'type/title',
        'type/body',
        'weight/control',
        'weight/title',
        'space/1',
        'size/hit-touch',
        'radius/s',
        'line/hair',
        'motion/fast',
      ],
      render: (p) => monthPicker(p),
    },
    {
      id: 'time-picker',
      ko: '시간 선택',
      en: 'Time picker',
      also: ['타임 피커', '시각 선택'],
      keywords: ['시계 아이콘 칸', '30분 단위 시각 목록', '회의 시각 고르기'],
      use: '정해진 간격의 시각 하나를 고를 때. 휴대폰의 기본 시계가 나은 화면에서는 브라우저의 <input type="time">에 ui-input 클래스를 붙인다. 모양은 이 칸과 같다.',
      diff: { 'wheel-picker': '목록에서 고른다', select: '시각을 간격대로 늘어놓는다' },
      needs: ['form'],
      props: { expanded: ['false', 'true'], state: ['default', 'disabled'] },
      parts: { 칸: 'field', '시각 목록': 'listbox' },
      tokens: ['color/surface', 'color/press', 'color/ink-3', 'color/focus', 'space/1', 'space/2'],
      wide: true,
      render: (p) => timePicker(p),
    },
    {
      id: 'wheel-picker',
      ko: '휠 피커',
      en: 'Wheel picker',
      also: ['드럼 피커', '롤 피커', '스크롤 피커'],
      keywords: ['위아래로 굴리는 숫자 기둥', '휴대폰 알람 시간 고르기', '가운데 줄에 걸린 값'],
      use: '휴대폰에서 손가락으로 굴려 값을 고를 때.',
      diff: {
        'time-picker': '굴려서 가운데에 맞춘다',
        'number-stepper': '여러 기둥을 함께 굴린다',
      },
      parts: { 기둥: 'column', '가운데 띠': 'selection-band' },
      tokens: [
        'color/hover',
        'color/ink',
        'color/ink-3',
        'type/body',
        'weight/control',
        'space/1',
        'space/2',
        'size/hit-touch',
        'radius/s',
        'motion/fast',
      ],
      render: (p) => wheel(p),
      stage: () =>
        `<div class="demo-phone" data-edge="bottom"><p class="demo-date-phone__head">알림 시각 <b class="ui-tabular" data-wheel-out>오후 2:30</b></p>${wheel({})}</div>`,
    },
    {
      id: 'date-presets',
      ko: '빠른 기간',
      en: 'Date presets',
      also: ['프리셋', '기간 바로가기', '퀵 레인지'],
      keywords: ['오늘 이번 주 같은 알약', '눌러서 기간 한 번에', '지난 7일 단추'],
      use: '자주 쓰는 기간을 한 번에 고를 때.',
      diff: {
        'date-range-picker': '정해 둔 기간만 누른다',
        'segmented-control': '고르면 날짜가 바뀐다',
      },
      parts: { '기간 알약': 'preset-chip', '고른 기간': 'range-readout' },
      /* slots: none; the chips come from a data prop, and the readout of the dates is the caller's own line */
      slots: {},
      tokens: ['color/chosen', 'color/ink', 'color/line-filled', 'space/2', 'shadow/control'],
      wide: true,
      render: (p) => presetChips(p),
      stage: () =>
        `<div class="demo-date-stack" data-ui="date-presets-demo">${presetChips({})}<p class="demo-date-readout"><span>보는 기간</span><b class="ui-tabular" data-out>${short(addDays(TODAY, -4))} – ${short(addDays(TODAY, 2))}</b><i class="ui-tabular" data-n>7일</i></p></div>`,
    },
    {
      id: 'week-strip',
      ko: '주간 띠',
      en: 'Week strip',
      also: ['위클리 캘린더', '주간 달력', '날짜 띠'],
      keywords: ['한 주 일곱 날 한 줄', '요일과 날짜가 나란히', '옆으로 넘기는 주'],
      use: '한 주 안에서 날을 바꿔 가며 볼 때.',
      diff: { 'inline-calendar': '한 주만 한 줄로', 'top-tabs': '날짜로 넘긴다' },
      parts: { 요일: 'weekday', 날짜: 'day', 넘기기: 'step' },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/line-control',
        'color/cta',
        'color/on-cta',
        'type/small',
        'weight/control',
        'size/hit-touch',
        'radius/s',
        'radius/pill',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      /* a day other than today is chosen, so both marks are seen */
      render: (p) => weekStrip(p, '2026-12-06', '2026-12-08'),
      stage: () =>
        `<div class="demo-screen demo-date-week" data-ui="week-agenda">${weekStrip({})}<p class="demo-date-agenda" data-agenda>${agenda(TODAY)}</p></div>`,
    },
    {
      id: 'inline-calendar',
      ko: '인라인 달력',
      en: 'Inline calendar',
      also: ['캘린더', '월 달력', '달력 보기'],
      keywords: ['화면에 펼쳐 둔 달력', '한 달이 다 보이는 칸', '일정 점이 찍힌 달력'],
      use: '한 달을 펼쳐 두고 날짜와 일정을 볼 때.',
      diff: { 'date-picker': '늘 펼쳐져 있다', 'week-strip': '한 달을 다 본다' },
      props: { dots: ['true', 'false'], dates: ['words', 'numbers'] },
      labels: { dots: '일정 점', dates: '날짜 쓰기', words: '2026년 12월', numbers: '2026.12' },
      parts: { 머리: 'header', 요일: 'weekday', 날: 'day', 오늘: 'today', '일정 점': 'event-dot' },
      /* slots: none; the month, the chosen day and the event days are data props */
      slots: {},
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line-control',
        'color/cta',
        'color/cta-hover',
        'color/on-cta',
        'type/body',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'radius/pill',
        'line/hair',
        'line/strong',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        calendar({
          month: '2026-12',
          value: '2026-12-14',
          dots: p.dots === 'true',
          dates: p.dates,
        }),
      stage: () =>
        `<div class="demo-screen demo-date-cal" data-ui="calendar-agenda"><div class="demo-date-cal__scroll">${calendar({ month: '2026-12', value: TODAY, dots: true })}</div><p class="demo-date-agenda" data-agenda>${agenda(TODAY)}</p></div>`,
    },
    {
      id: 'month-view',
      ko: '월 일정',
      en: 'Month view',
      also: ['일정 달력', '큰 달력', '월간 일정'],
      keywords: [
        '칸마다 일정 이름이 적힌 달력',
        '며칠에 마감이 몇 개인지',
        '화면을 채우는 큰 달력',
        '지연 개수가 보이는 달력',
      ],
      use: '한 달의 일정 이름과 마감 개수를 날짜 칸에서 읽을 때. 그날의 내용은 옆이나 아래에 따로 둔다.',
      rules: [
        '칸에는 이름을 둘까지 적고, 더 있으면 몇 개 더 있는지 적는다. 나머지는 고른 날의 목록에서 보인다.',
        '자리가 좁으면(휴대폰) 이름은 점이 되고, 지연과 마감은 표지와 수로 남는다.',
        '흰 종이가 아닌 회색 화면(sheet=none)이나 회색 칸에서는 같은 바탕(ground=recessed)으로 두어, 고른 날 한 칸만 흰 종이로 보인다.',
      ],
      diff: {
        'inline-calendar': '날짜를 고르는 것이 아니라 일정을 읽는다. 놓인 자리의 폭을 채운다',
        'week-strip': '한 달을 다 본다',
      },
      needs: ['basics'],
      props: {
        form: ['auto', 'narrow'],
        ground: ['page', 'recessed'],
        'name-lines': ['one', 'two'],
        height: ['content', 'fill'],
        dates: ['words', 'numbers'],
      },
      labels: {
        form: '모양',
        auto: '자리 폭 따라',
        narrow: '좁은 자리',
        ground: '바탕',
        page: '흰 상자',
        recessed: '회색 바탕 (고른 날은 흰 종이)',
        'name-lines': '이름 줄 수',
        one: '한 줄',
        two: '두 줄까지',
        height: '높이',
        content: '내용만큼',
        fill: '남은 자리를 채움',
        dates: '날짜 쓰기',
        words: '2026년 12월',
        numbers: '2026.12, 쉬는 날은 붉게',
      },
      parts: {
        머리: 'head',
        달: 'title',
        '머리 단추': 'action',
        넘기기: 'steps',
        요일: 'weekday',
        날: 'day',
        날짜: 'date',
        '일정 이름': 'name',
        '쉬는 날 이름': 'rest',
        '더 있음': 'more',
        개수: 'count',
      },
      /* the month, the chosen day and what each day holds are data props */
      slots: { props: ['action'] },
      tokens: [
        'color/surface',
        'color/recessed',
        'color/hover',
        'color/press',
        'color/selected',
        'color/day',
        'color/on-day',
        'color/today',
        'color/rest',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/danger',
        'type/title',
        'type/label',
        'type/small',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'radius/s',
        'radius/m',
        'radius/pill',
        'radius/tag',
        'line/hair',
        'line/edge',
        'line/mark',
        'shadow/raised',
        'motion/fast',
      ],
      wide: true,
      render: (p) => monthView(p),
      /* the cell shows a piece: the month in its narrow form, which scrolls inside the cell */
      stage: () => `<div class="demo-date-month">${monthView({ form: 'narrow' })}</div>`,
    },
    {
      id: 'schedule-bars',
      ko: '일정 막대',
      en: 'Schedule bars',
      also: ['간트 차트', '막대 일정표', '기간 막대'],
      keywords: [
        '날짜 축 위에 가로 막대가 여러 줄',
        '일마다 시작과 끝을 잇는 막대',
        '오늘을 가리키는 세로줄',
        '주말에 옅은 띠',
      ],
      use: '기한이 있는 일 여럿을 한 날짜 축에 놓고 언제까지 얼마나 했는지 볼 때.',
      diff: {
        timeline: '일어난 때가 아니라 기간과 기한',
        'month-view': '한 달의 칸이 아니라 한 줄에 일 하나',
      },
      rules: [
        '날짜는 늘 2026.12.30 꼴로 적는다. 오늘과 내일, 지난 날만 붉게 쓴다.',
        '마감일(due-date)도 있는 화면은 두 부품에 같은 soon을 준다.',
        '지난 날짜 앞에는 표지를 두고, 화면 읽기 프로그램에는 "지남"이라고 읽힌다.',
        '줄의 단추에 이름을 따로 줄 때는 aria-label에 제목부터 적고 날짜와 단계를 잇는다.',
      ],
      props: { events: ['false', 'true'], passed: ['false', 'true'] },
      labels: { events: '일정 줄 (점)', passed: '기한이 지난 일' },
      parts: {
        머리: 'heading',
        '날짜 축': 'axis',
        주말: 'weekend',
        오늘: 'now',
        줄: 'row',
        막대: 'bar',
        기한: 'end',
        '일정의 점': 'event',
      },
      /* the rows and the events are data props */
      slots: { props: ['heading'] },
      needs: ['basics'],
      tokens: [
        'color/surface',
        'color/press',
        'color/today',
        'color/weekend',
        'color/track',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'color/focus',
        'color/danger',
        'type/label',
        'type/small',
        'weight/control',
        'weight/title',
        'space/2',
        'space/4',
        'radius/pill',
        'radius/tag',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => scheduleBars(p),
      stage: () =>
        `<div class="demo-date-month"><section class="ui-box" data-content="text" data-ground="surface"><div class="ui-box__content">${scheduleBars({ events: 'true' })}</div></section></div>`,
    },
    {
      id: 'due-date',
      ko: '마감일',
      en: 'Due date',
      also: ['기한', '데드라인', '남은 날'],
      keywords: ['빨간 1일 지연', '오늘 내일 3일 뒤', '줄 끝의 날짜', '늦은 날짜 표시'],
      use: '할 일의 마감이 얼마나 남았는지 한 줄 글로 알릴 때. 목록에서는 줄의 오른쪽 끝에 맞춘다.',
      rules: [
        '늦음만 빨갛다. 색을 보지 못해도 말(지연, 오늘, 내일)과 굵기로 구분된다.',
        '끝난 일에는 지연을 쓰지 않는다. 끝난 날을 보통 글로 적는다.',
        '오늘이 며칠인지와 며칠까지가 곧인지는 화면이 정한다. 글은 lib/ui/due.ts의 dueWords가 만든다.',
      ],
      diff: { 'status-tag': '상태가 아니라 날짜, 알약 없이 글만' },
      props: {
        when: ['late', 'today', 'soon', 'later'],
        align: ['end', 'start'],
        dates: ['words', 'numbers'],
      },
      labels: {
        when: '남은 날',
        late: '늦음',
        today: '오늘',
        soon: '며칠 안',
        later: '그 뒤',
        align: '맞춤',
        end: '오른쪽',
        start: '왼쪽',
        dates: '쓰는 법',
        words: '말로, 3일 뒤',
        numbers: '날짜로, 2026.12.30',
      },
      slots: {},
      tokens: [
        'color/ink',
        'color/ink-3',
        'color/danger',
        'type/body',
        'type/label',
        'weight/title',
      ],
      render: (p) => dueDate(p),
      stage: () =>
        `<ul class="demo-date-due">${(
          [
            ['late', '구조 계산서 받기'],
            ['today', '1층 평면도 고치기'],
            ['soon', '창호 목록 정리'],
            ['later', '조경 도면 검토'],
          ] as const
        )
          .map(([when, work]) => `<li><span>${work}</span>${dueDate({ when, align: 'end' })}</li>`)
          .join('')}</ul>`,
    },
  ],
};

/* due-date: how many days from the samples' today each kind is */
function dueDate(p: Props) {
  const days: Record<string, number> = { late: -1, today: 0, soon: 3, later: 14 };
  const date = addDays(TODAY, days[p.when]!);
  const numbers = p.dates === 'numbers';
  const { when, words } = dueWords(date, { today: TODAY });
  return `<time ${attrs('due-date', { ...p, dates: numbers ? p.dates : undefined })} datetime="${date}" title="${dueTitle(date, p.dates)}">${numbers ? `${when === 'later' ? '' : `<span class="ui-vh">${words}, </span>`}${numberDay(date)}` : words}</time>`;
}

function agenda(s: string) {
  return `<b>${long(s)}</b>${events[s] ? `<span>${icon('clock', 's')}14:00 ${events[s]}</span>` : '<span class="demo-date-none">일정 없음</span>'}`;
}

/* ---------- behaviour ---------- */

UI.part('calendar', (el) => wireInlineCalendar(el, { today: TODAY, events }));
UI.part('month-view', (el) => wireMonthView(el, { today: TODAY, days: work }));
UI.part('date-picker', wireDatePicker);
UI.part('date-range-picker', wireDateRangePicker);
UI.part('date-field', wireDateField);
UI.part('month-picker', (el) => wireMonthPicker(el, { now: TODAY.slice(0, 7) }));
UI.part('time-picker', wireTimePicker);
UI.part('wheel-picker', wireWheelPicker);

/* date-presets-demo (sample): a preset writes its dates under the chips */
UI.part('date-presets-demo', (el) => {
  on(el, 'ui-pick', (e) => {
    const [, , a, b] = presets.find((x) => x[0] === e.detail.dataset.value)!;
    const from = addDays(TODAY, a),
      to = addDays(TODAY, b);
    $('[data-out]', el).textContent = a === b ? short(from) : `${short(from)} – ${short(to)}`;
    $('[data-n]', el).textContent = `${dayCount(from, to)}일`;
  });
});

UI.part('week-strip', (el) => wireWeekStrip(el, { today: TODAY, events }));

/* week-agenda, calendar-agenda (samples): the line under the days shows the picked day's plan */
const agendaPart = (el: El) =>
  on(el, 'ui-date', (e) => {
    $('[data-agenda]', el).innerHTML = agenda(e.detail.value);
  });
UI.part('week-agenda', agendaPart);
UI.part('calendar-agenda', agendaPart);
