/* Topic: 입력 폼 (Form). Registry and behaviour; the look is in form.css. A model topic. */
import { UI, type Topic, type Props } from '../ui';
import { wireAnswerGroup } from '../behaviours/form/answer-group';
import { wireCharCount } from '../behaviours/form/char-count';
import { wireCheckAll } from '../behaviours/form/check-all';
import { wireCheckbox } from '../behaviours/form/checkbox';
import { wireColorPicker } from '../behaviours/form/color-picker';
import { wireFileUpload } from '../behaviours/form/file-upload';
import { wireNumberField } from '../behaviours/form/number-field';
import { wireNumberStepper } from '../behaviours/form/number-stepper';
import { wireRadio } from '../behaviours/form/radio';
import { wireSlider } from '../behaviours/form/slider';
import { wireSelect } from '../select';

const { icon, attrs, $, on } = UI;
const off = (p: Props) => (p.state === 'disabled' ? ' disabled' : '');

const sizes = ['A3 가로', 'A3 세로', 'A1 가로', 'A1 세로', 'A0 가로'];
const options = (list: string[], picked?: string) =>
  list
    .map(
      (o) =>
        `<li class="ui-opt" role="option" tabindex="-1" aria-selected="${o === picked}">${o}</li>`,
    )
    .join('');

const checkbox = (p: Props, text = '평면도') =>
  `<label ${attrs('checkbox', p)} data-ui="checkbox"><input type="checkbox"${p.checked === 'true' ? ' checked' : ''}${off(p)}><span class="ui-checkbox__box"></span><span>${text}</span></label>`;
const radio = ({ arrows, ...p }: Props, text: string, name: string) =>
  `<label ${attrs('radio', { ...p, arrows: arrows === 'move' ? arrows : undefined })}${arrows === 'move' ? ' data-ui="radio"' : ''}><input type="radio" name="${name}"${p.checked === 'true' ? ' checked' : ''}${off(p)}><span class="ui-radio__dot"></span><span>${text}</span></label>`;
const toggle = (p: Props, text: string) =>
  `<label ${attrs('switch', p)}><input type="checkbox" role="switch"${p.checked === 'true' ? ' checked' : ''}${off(p)}><span class="ui-switch__track"></span><span>${text}</span></label>`;

/* number-field: a number grouped by threes, the unit after it inside the well. The specimen takes
   two places after the point (data-decimals) and up to 1,000,000; the error state shows a value past it. The helper line keeps
   its usual text in data-note while it shows an error, so it comes back once the value is right. */
const numberField = (p: Props) => {
  const error = p.state === 'error',
    note = '건축물대장에 적힌 연면적';
  return `<label ${attrs('number-field', p)} data-ui="number-field" data-decimals="2" data-max="1000000"><span class="ui-label">연면적</span><span class="ui-number-field__box"><input class="ui-input" type="text" inputmode="decimal" autocomplete="off" value="${error ? '1,250,000' : '12,480.25'}"${error ? ' aria-invalid="true"' : ''}${off(p)}${p.state === 'readonly' ? ' readonly' : ''}><span class="ui-number-field__unit">㎡</span></span><span class="ui-help"${error ? ` data-tone="error" data-note="${note}"` : ''}>${error ? icon('alert', 's') + '1,000,000보다 클 수 없습니다' : note}</span></label>`;
};

const PEOPLE = [
  ['김설계', '건축', true],
  ['이구조', '구조', true],
  ['박시공', '시공', false],
] as const;
/* one of the sizes; many: several people, each with a face and what they do */
const select = (p: Props) => {
  const many = p.many === 'true';
  const rows = many
    ? PEOPLE.map(
        ([n, note, on]) =>
          `<li class="ui-opt" role="option" tabindex="-1" aria-selected="${on}" data-label="${n}"><span class="ui-avatar" data-size="s" aria-hidden="true">${n[0]}</span>${n}<span class="ui-select__note">${note}</span></li>`,
      ).join('')
    : options(sizes, sizes[0]);
  return `<div ${attrs('select', { expanded: p.expanded, state: p.state, many: many ? 'true' : undefined })} data-ui="select"><span class="ui-label">${many ? '함께 하는 사람' : '종이 크기'}</span><div class="ui-select__box"><button type="button" class="ui-input ui-select__button" aria-haspopup="listbox" aria-expanded="${p.expanded}"${off(p)}><span class="ui-select__value">${many ? '김설계, 이구조' : sizes[0]}</span>${icon('chevron-down')}</button><ul class="ui-float" role="listbox"${many ? ' aria-multiselectable="true"' : ''}${p.expanded === 'true' ? ' data-static' : ' hidden'}>${rows}</ul></div></div>`;
};

/* answer-button: an answer and what follows it; several stand in the group of one question. An empty note is none.
   data-filled is written only when it is on */
const answer = (p: Props, title: string, note: string, value: string) =>
  `<button type="button" ${attrs('answer-button', { ...p, filled: p.filled === 'true' ? 'true' : undefined })} data-value="${value}"${p.state === 'sending' ? ' aria-busy="true"' : ''}${off(p)}><span class="ui-answer-button__title">${title}</span>${
    p.state === 'sending'
      ? '<span class="ui-answer-button__mark"><span class="ui-spinner" data-size="s" aria-hidden="true"></span>보내는 중</span>'
      : p.recommended === 'true'
        ? '<span class="ui-answer-button__mark">추천</span>'
        : ''
  }${note && `<span class="ui-answer-button__note">${note}</span>`}</button>`;

export const form: Topic = {
  id: 'form',
  ko: '입력 폼',
  en: 'Form',
  group: 'parts',
  note: '값을 넣고 고르는 것',
  items: [
    {
      id: 'text-field',
      ko: '텍스트 필드',
      en: 'Text field',
      also: ['인풋', '입력창', '입력 칸'],
      keywords: ['글자 넣는 칸', '한 줄 입력', '네모 칸에 글쓰기', '이름 적는 곳'],
      use: '한 줄짜리 글을 받을 때.',
      diff: { 'text-area': '한 줄만 받는다', 'number-field': '아무 글이나 받는다' },
      props: { state: ['default', 'hover', 'focus', 'error', 'disabled', 'readonly'] },
      parts: { 라벨: 'label', 플레이스홀더: 'placeholder', 도움말: 'helper-text' },
      slots: { props: ['label', 'helper-text'] },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/focus',
        'color/danger',
        'type/body',
        'type/input-touch',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/control',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        `<label ${attrs('text-field', p)}><span class="ui-label">이름</span><input class="ui-input" type="text" ${p.state === 'error' ? 'value="1층 평면도!!" aria-invalid="true"' : p.state === 'default' || p.state === 'hover' ? 'placeholder="도면 이름"' : 'value="1층 평면도"'}${off(p)}${p.state === 'readonly' ? ' readonly' : ''}><span class="ui-help"${p.state === 'error' ? ' data-tone="error"' : ''}>${p.state === 'error' ? icon('alert', 's') + '특수 문자는 쓸 수 없습니다' : '도면 목록에 보이는 이름'}</span></label>`,
    },
    {
      id: 'text-area',
      ko: '텍스트 에어리어',
      en: 'Text area',
      also: ['여러 줄 입력', '메모 칸'],
      keywords: ['여러 줄 글 칸', '큰 입력 칸', '메모 적는 곳', '글자 수 세기'],
      use: '여러 줄 글을 받을 때.',
      diff: { 'text-field': '줄을 바꿔 길게 쓴다' },
      props: { state: ['default', 'focus', 'error', 'disabled'] },
      parts: { 라벨: 'label', 도움말: 'helper-text', '글자 수': 'character-count' },
      slots: { props: ['label', 'helper-text'] },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/focus',
        'color/danger',
        'type/body',
        'type/input-touch',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/control',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        `<label ${attrs('text-area', p)} data-ui="char-count"><span class="ui-label">메모</span><textarea class="ui-input" rows="2" maxlength="60" placeholder="전할 말"${p.state === 'error' ? ' aria-invalid="true"' : ''}${off(p)}>${p.state === 'default' ? '' : '단면은 내일 올리겠습니다.'}</textarea><span class="ui-text-area__foot"><span class="ui-help"${p.state === 'error' ? ' data-tone="error"' : ''}>${p.state === 'error' ? '너무 짧습니다' : ''}</span><span class="ui-text-area__count">0 / 60</span></span></label>`,
    },
    {
      id: 'select',
      ko: '셀렉트',
      en: 'Select',
      also: ['드롭다운', '셀렉트 박스', '선택 상자'],
      keywords: [
        '누르면 목록이 펼쳐지는 칸',
        '아래 화살표 칸',
        '여럿 중 하나 고르기',
        '여러 사람 고르기',
      ],
      use: '정해진 것 중 하나나 여럿을 고를 때. 다섯 개가 넘으면. 휴대폰의 기본 목록이 나은 화면에서는 브라우저의 <select>에 ui-input 클래스를 붙인다. 테두리와 바탕과 높이는 이 칸과 같고, 화살표는 브라우저의 것이다.',
      diff: { radio: '목록을 접어 둔다' },
      props: {
        expanded: ['false', 'true'],
        state: ['default', 'hover', 'focus', 'disabled'],
        many: ['false', 'true'],
      },
      labels: { many: '여럿 고르기' },
      parts: {
        라벨: 'label',
        '고른 값': 'value',
        화살표: 'chevron',
        목록: 'listbox',
        항목: 'option',
      },
      slots: { props: ['label'] },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/focus',
        'color/danger',
        'type/body',
        'type/input-touch',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/control',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) => select(p),
      stage: () =>
        `<div class="ui-select" data-ui="select"><span class="ui-label">종이 크기</span><div class="ui-select__box"><button type="button" class="ui-input ui-select__button" aria-haspopup="listbox" aria-expanded="false"><span class="ui-select__value">${sizes[0]}</span>${icon('chevron-down')}</button><ul class="ui-float" role="listbox" hidden>${options(sizes, sizes[0])}</ul></div></div>`,
    },
    {
      id: 'checkbox',
      ko: '체크박스',
      en: 'Checkbox',
      also: ['체크', '확인란'],
      keywords: ['네모에 체크 표시', '여러 개 고르기', '동의 네모'],
      use: '여러 개를 함께 골라도 될 때.',
      diff: {
        radio: '여러 개를 고를 수 있다',
        switch: '저장을 눌러야 적용된다',
        'consent-list': '하나의 칸, 까닭 줄 없이',
      },
      props: {
        checked: ['false', 'true', 'indeterminate'],
        state: ['default', 'hover', 'focus', 'disabled'],
      },
      labels: { false: '빈 칸', true: '체크', indeterminate: '일부만' },
      parts: { 상자: 'box', 글: 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/surface',
        'color/ink-3',
        'color/line-control',
        'color/cta',
        'color/on-cta',
        'color/focus',
        'space/2',
        'size/hit-touch',
        'radius/s',
        'line/edge',
        'motion/fast',
      ],
      render: (p) => checkbox(p),
      stage: () =>
        `<div class="demo-form-stack" data-ui="check-all" style="width:auto">${checkbox({ checked: 'indeterminate' }, '도면 전체')}<div style="padding-left:1.5rem;display:flex;flex-direction:column">${checkbox({ checked: 'true' }, '평면도')}${checkbox({ checked: 'false' }, '단면도')}</div></div>`,
    },
    {
      id: 'radio',
      ko: '라디오 버튼',
      en: 'Radio button',
      also: ['라디오', '옵션 버튼'],
      keywords: ['동그라미 안에 점', '하나만 고르기', '둘 중 하나'],
      use: '둘에서 다섯 개 가운데 하나만 고를 때.',
      diff: { checkbox: '하나만 고른다', select: '전부 펼쳐 보인다' },
      props: {
        checked: ['false', 'true'],
        state: ['default', 'hover', 'focus', 'disabled'],
        arrows: ['pick', 'move'],
      },
      labels: {
        false: '안 고름',
        true: '고름',
        arrows: '화살표 키',
        pick: '바로 고름',
        move: '옮겨 가기만, 고르기는 스페이스',
      },
      parts: { 점: 'dot', 글: 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-3',
        'color/line-control',
        'color/cta',
        'color/focus',
        'space/1',
        'space/2',
        'size/hit-touch',
        'radius/pill',
        'line/edge',
        'motion/fast',
      ],
      render: (p) => radio(p, '가로', UI.uid('r')),
      stage: () => {
        const n = UI.uid('r');
        return `<div class="ui-radio-group" role="radiogroup" aria-label="방향">${radio({ checked: 'true' }, '가로', n)}${radio({ checked: 'false' }, '세로', n)}${radio({ checked: 'false' }, '정사각', n)}</div>`;
      },
    },
    {
      id: 'switch',
      ko: '스위치',
      en: 'Switch',
      also: ['토글', '토글 스위치'],
      keywords: ['켜고 끄는 것', '알약 안에서 동그라미가 움직임', '온 오프', '켰다 껐다'],
      use: '켜고 끄면 바로 적용될 때.',
      diff: { checkbox: '저장 없이 바로 바뀐다' },
      props: { checked: ['false', 'true'], state: ['default', 'hover', 'focus', 'disabled'] },
      labels: { false: '끔', true: '켬' },
      parts: { 길: 'track', 손잡이: 'thumb', 글: 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/surface',
        'color/ink-2',
        'color/ink-3',
        'color/line-control',
        'color/cta',
        'color/cta-hover',
        'color/on-cta',
        'color/focus',
        'space/2',
        'size/hit-touch',
        'radius/pill',
        'line/hair',
        'line/mark',
        'motion/fast',
        'motion/ease',
      ],
      render: (p) => toggle(p, '알림'),
      stage: () =>
        `<div class="demo-form-stack" style="width:auto">${toggle({ checked: 'true' }, '알림 받기')}${toggle({ checked: 'false' }, '자동 저장')}</div>`,
    },
    {
      id: 'segmented-control',
      ko: '세그먼트',
      en: 'Segmented control',
      also: ['세그먼트 컨트롤', '토글 버튼 그룹'],
      keywords: [
        '붙어 있는 단추 묶음',
        '둘셋 중 고른 하나만 흰 판',
        '보기 방식 바꾸기',
        '목록 격자 전환',
      ],
      use: '같은 내용을 보는 방식만 바꿀 때.',
      diff: { 'top-tabs': '내용은 그대로, 보기만 바뀐다' },
      props: { size: ['m', 's'], state: ['default', 'hover', 'focus', 'disabled'] },
      /* slots: none; the options come from a data prop, each with its value and label */
      slots: {},
      tokens: [
        'color/press',
        'color/chosen-view',
        'color/tray',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/focus',
        'type/body',
        'type/label',
        'weight/control',
        'space/3',
        'size/control',
        'size/control-s',
        'size/hit-touch',
        'size/tray',
        'radius/s',
        'radius/m',
        'line/hair',
        'line/edge',
        'motion/fast',
      ],
      render: (p) =>
        `<div ${attrs('segmented-control', p)} role="radiogroup" aria-label="보기" data-ui="radios">${['목록', '격자', '지도'].map((t, i) => `<button type="button" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}"${off(p)}>${t}</button>`).join('')}</div>`,
      stage: () =>
        `<div class="demo-form-stack" style="align-items:center" data-ui="view-switch"><div class="ui-segmented-control" role="radiogroup" aria-label="보기" data-ui="radios">${[
          ['list', '목록', 'list'],
          ['grid', '격자', 'grid'],
          ['map', '지도', 'pin'],
        ]
          .map(
            ([v, t, g], i) =>
              `<button type="button" role="radio" data-value="${v}" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${icon(g!, 's')}${t}</button>`,
          )
          .join('')}</div><div class="demo-form-view" data-view="list"></div></div>`,
    },
    {
      id: 'slider',
      ko: '슬라이더',
      en: 'Slider',
      also: ['레인지', '조절 막대'],
      keywords: ['줄 위의 동그란 손잡이', '밀어서 값 고르기', '밝기 조절', '끌어서 조절'],
      use: '범위 안에서 대략의 값을 고를 때.',
      props: { state: ['default', 'hover', 'focus', 'disabled'] },
      parts: { 길: 'track', 손잡이: 'thumb', 값: 'value' },
      tokens: [
        'color/surface',
        'color/ink',
        'color/cta',
        'color/focus',
        'color/danger',
        'type/body',
        'type/label',
        'weight/control',
        'space/3',
        'size/hit-touch',
        'radius/s',
        'radius/pill',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        `<div ${attrs('slider', p)} data-ui="slider"><input type="range" min="0" max="100" value="40" aria-label="투명도"${off(p)}><output>40%</output></div>`,
      stage: () =>
        `<div class="demo-form-stack"><span class="ui-label">투명도</span><div class="ui-slider" data-ui="slider"><input type="range" min="0" max="100" value="40" aria-label="투명도"><output>40%</output></div></div>`,
    },
    {
      id: 'number-stepper',
      ko: '수량 스테퍼',
      en: 'Number stepper',
      also: ['스테퍼', '넘버 인풋', '증감 버튼'],
      keywords: ['빼기 더하기 단추 사이 숫자', '수량 고르기', '하나씩 올리기'],
      use: '작은 수를 하나씩 올리고 내릴 때.',
      diff: {
        'step-indicator': '이름만 비슷하다. 이쪽은 수를 바꾼다',
        'number-field': '작은 수를 단추로 하나씩 바꾼다',
      },
      props: { state: ['default', 'minimum', 'disabled'] },
      labels: { minimum: '가장 작은 값' },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-4',
        'color/line',
        'color/line-control',
        'color/focus',
        'type/body',
        'type/input-touch',
        'space/1',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'line/hair',
        'line/edge',
        'motion/fast',
      ],
      render: (p) =>
        `<div ${attrs('number-stepper', p)} data-ui="number-stepper" data-min="1" data-max="20"><button type="button" aria-label="하나 줄이기"${off(p)}>${icon('minus')}</button><input inputmode="numeric" value="${p.state === 'minimum' ? 1 : 2}" aria-label="부수"${off(p)}><button type="button" aria-label="하나 늘리기"${off(p)}>${icon('plus')}</button></div>`,
    },
    {
      id: 'number-field',
      ko: '숫자 필드',
      en: 'Number field',
      also: ['숫자 입력 칸', '단위 입력 칸', '금액 입력 칸'],
      keywords: [
        '단위가 붙은 숫자 칸',
        '세 자리마다 쉼표',
        '면적 적는 칸',
        '금액 적는 곳',
        '소수 넣는 칸',
      ],
      use: '수를 받을 때. 세 자리마다 쉼표를 찍고 뒤에 단위를 붙인다. 소수는 자리 수를 정해서 받는다.',
      diff: {
        'text-field': '숫자만 받고 단위가 붙는다',
        'number-stepper': '큰 수를 바로 적는다',
      },
      props: { state: ['default', 'hover', 'focus', 'error', 'disabled', 'readonly'] },
      parts: { 라벨: 'label', 값: 'value', 단위: 'unit', 도움말: 'helper-text' },
      slots: { props: ['label', 'unit', 'helper-text'] },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/focus',
        'color/danger',
        'type/body',
        'type/input-touch',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/control',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) => numberField(p),
    },
    {
      id: 'file-upload',
      ko: '파일 업로드',
      en: 'File upload',
      also: ['드롭존', '드래그 앤 드롭', '첨부'],
      keywords: ['점선 네모', '파일 끌어다 놓기', '첨부하는 곳', '올리기'],
      use: '파일을 끌어다 놓거나 골라서 올릴 때.',
      props: {
        state: ['default', 'hover', 'dragover', 'filled'],
        disabled: ['false', 'true'],
        folder: ['false', 'true'],
      },
      labels: {
        folder: '폴더째 고르기',
        dragover: '끌어 올림',
        filled: '올린 뒤',
        disabled: '사용',
        'disabled.false': '쓸 수 있음',
        'disabled.true': '쓸 수 없음',
      },
      parts: { '놓는 곳': 'dropzone', 안내: 'hint', '올린 파일': 'file-item' },
      slots: { props: ['hint'] },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/ink-4',
        'color/line',
        'color/line-control',
        'color/accent',
        'color/accent-muted',
        'color/accent-subtle',
        'color/focus',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'radius/m',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: ({ folder, ...p }) =>
        p.state === 'filled'
          ? `<div ${attrs('file-upload', p)}><input type="file" class="ui-vh" hidden multiple${p.disabled === 'true' ? ' disabled' : ''}><span class="ui-file-upload__file">${icon('file')}<span>평면도.pdf</span><i>2.4MB</i><button type="button" aria-label="평면도.pdf 빼기"${p.disabled === 'true' ? ' disabled' : ''}>${icon('close', 's')}</button></span></div>`
          : `<label ${attrs('file-upload', p)} data-ui="file-upload"><input type="file" class="ui-vh" multiple${folder === 'true' ? ' webkitdirectory=""' : ''}${p.disabled === 'true' ? ' disabled' : ''}>${icon('upload')}<span class="ui-file-upload__text">끌어다 놓거나 <u>${folder === 'true' ? '폴더' : '파일'} 고르기</u></span><span class="ui-file-upload__hint">PDF, JPG / 20MB까지</span></label>`,
    },
    {
      id: 'form-sections',
      ko: '입력 구역',
      en: 'Form sections',
      also: ['폼 레이아웃', '폼 섹션', '필드 그룹'],
      keywords: [
        '긴 입력 화면 나누기',
        '왼쪽에 제목 오른쪽에 칸',
        '칸 둘씩 나란히',
        '아래에 남는 저장 버튼',
      ],
      use: '칸이 여럿인 입력 화면을 이름 붙인 구역으로 나눌 때. 놓인 자리의 너비를 스스로 재서, 좁으면 한 줄에 하나씩 놓고 버튼을 아래에 남기며, 넓으면 구역 이름을 칸 옆에 둔다.',
      rules: ['짧은 칸(날짜, 고르기)만 둘씩 묶는다. 글을 쓰는 칸은 혼자 둔다.'],
      diff: {
        'text-field': '칸 하나가 아니라 칸들의 자리',
        'panel-grid': '보는 판이 아니라 채우는 칸',
      },
      parts: { 구역: 'section', '구역 이름': 'name', '나란한 칸': 'row', 버튼: 'actions' },
      slots: { props: ['actions'], children: 'section' },
      needs: ['basics'],
      tokens: [
        'color/ground',
        'color/surface',
        'color/ground-2',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/focus',
        'color/danger',
        'type/title',
        'type/body',
        'type/input-touch',
        'weight/control',
        'weight/title',
        'space/2',
        'space/3',
        'space/4',
        'space/6',
        'size/control',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'line/hair',
        'line/edge',
        'motion/fast',
        'screen/pad',
      ],
      wide: true,
      render: () => {
        const id = UI.uid('form-section');
        return `<form ${attrs('form-sections', {})}><div class="ui-form-sections__column"><section class="ui-form-sections__section" aria-labelledby="${id}"><h2 class="ui-form-sections__name" id="${id}">일정</h2><div class="ui-form-sections__fields"><div class="ui-form-sections__row">${['시작', '마감'].map((t, i) => `<label class="ui-text-field"><span class="ui-label">${t}</span><input class="ui-input" value="${['2026.12.30', '2027.01.06'][i]}"></label>`).join('')}</div></div></section><div class="ui-form-sections__actions"><button type="button" class="ui-button" data-variant="primary" data-size="m">만들기</button></div></div></form>`;
      },
    },
    {
      id: 'answer-button',
      ko: '답 버튼',
      en: 'Answer button',
      also: ['선택지 버튼', '답 고르기'],
      keywords: [
        '질문 아래 세로로 쌓인 큰 버튼',
        '제목 아래 설명이 붙은 버튼',
        '추천이라고 적힌 답',
        '누르면 바로 보내는 답',
        '답이 하나뿐인 카드의 진한 버튼',
      ],
      use: '질문 하나에 누르면 바로 답이 되는 버튼을 둘에서 넷까지 세로로 쌓을 때. 굵은 줄에 답을, 아랫줄에 그다음 일어날 일을 적는다. 답이 하나뿐이면 채운 모양으로 하나만 둔다.',
      rules: [
        '추천은 한 묶음에 하나만 둔다.',
        '채운 모양은 답이 하나뿐일 때만 쓴다. 화면의 주 버튼이므로 그 옆에 다른 주 버튼을 두지 않고, 추천도 적지 않는다.',
        '하나를 보내는 동안에는 나머지를 누를 수 없다. 보내지 못하면 버튼을 되돌리고 까닭을 말한다.',
        '묶음(ui-answer-group)의 이름은 질문이다.',
      ],
      diff: {
        button: '답과 그다음 일어날 일을 두 줄로 적는다',
        radio: '골라 두는 것이 아니라 누르면 바로 보낸다',
      },
      props: {
        recommended: ['false', 'true'],
        filled: ['false', 'true'],
        state: ['default', 'hover', 'pressed', 'focus', 'disabled', 'sending'],
      },
      labels: { recommended: '추천', filled: '채움', sending: '보내는 중' },
      parts: { 답: 'title', '추천 말': 'mark', '일어날 일': 'note', 묶음: 'group' },
      slots: { children: 'title', props: ['note'] },
      needs: ['loading'],
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line-filled',
        'color/cta',
        'color/cta-hover',
        'color/on-cta',
        'type/body',
        'type/label',
        'type/small',
        'weight/title',
        'space/2',
        'space/3',
        'space/4',
        'radius/m',
        'line/edge',
        'line/strong',
        'shadow/control',
        'motion/fast',
        'motion/ease',
      ],
      wide: true,
      render: (p) => answer(p, '남쪽에 둔다', '배치도와 1층 평면도를 고칩니다.', 'south'),
      stage: () =>
        `<div class="ui-answer-group demo-form-answers" role="group" aria-label="출입구를 어느 쪽에 둘까요?" data-ui="answer-group">${answer({ recommended: 'true', state: 'default' }, '남쪽에 둔다', '', 'south')}${answer({ recommended: 'false', state: 'default' }, '그대로 둔다', '', 'keep')}<span class="ui-vh" role="status"></span></div>`,
    },
    {
      id: 'color-picker',
      ko: '색 고르기',
      en: 'Color picker',
      also: ['컬러 피커', '색 선택'],
      keywords: ['색 칩과 색 코드 칸', '눌러서 색을 고르는 판', '헥스 코드 입력'],
      use: '색 값을 직접 쓰거나 프로젝트의 다른 색을 가리키게 할 때.',
      diff: {
        'text-field': '색 견본이 붙고, 누르면 색 판이 열린다',
        select: '목록 밖의 색도 쓸 수 있다',
      },
      props: {
        state: ['default', 'hover', 'focus', 'error', 'disabled'],
        expanded: ['false', 'true'],
      },
      labels: { expanded: '판 열림' },
      parts: {
        라벨: 'label',
        견본: 'swatch',
        값: 'value',
        판: 'panel',
        '색 평면': 'plane',
        색상: 'hue',
        '프로젝트 색': 'color-values',
        도움말: 'helper-text',
      },
      slots: { props: ['label', 'helper-text'] },
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/cta',
        'color/focus',
        'color/danger',
        'type/body',
        'type/input-touch',
        'type/label',
        'type/small',
        'weight/control',
        'font/mono',
        'space/1',
        'space/2',
        'space/3',
        'size/control',
        'size/hit-touch',
        'radius/s',
        'radius/pill',
        'line/hair',
        'line/edge',
        'line/strong',
        'motion/fast',
      ],
      wide: true,
      render: (p) => colorPicker(p),
      stage: () => colorPicker({ state: 'default', expanded: 'false' }),
    },
  ],
};

/* color-picker: a sample colour, the plane at its hue and the values of the project (here this system's own roles,
   since the catalogue belongs to no project). A literal is written as hex, a reference as var(--name). */
const projectColors = [
  '--color-ink',
  '--color-accent',
  '--color-ok',
  '--color-warn',
  '--color-danger',
];
/* the value-swatch of the indicators topic, at s: --_v is the colour it shows */
const swatch = (color: string) =>
  `<span class="ui-value-swatch" data-kind="color" data-size="s" style="--_v:${color}" aria-hidden="true"><span class="ui-value-swatch__mark"></span></span>`;
/* the plane is a picture of colour at one hue, not of the theme: its layers are set inline, from the value */
const planeStyle = (hue: number) =>
  `background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hue} 100% 50%)`;
const hueStyle = `background: linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360].map((h) => `hsl(${h} 100% 50%)`).join(', ')})`;
const colorPicker = (p: Props) => {
  const open = p.expanded === 'true',
    bad = p.state === 'error',
    value = bad ? '#2F5D8' : '#2F5D8A';
  return `<div ${attrs('color-picker', p)} data-ui="color-picker"><span class="ui-label">선 색</span><div class="ui-color-picker__box"><div class="ui-color-picker__field"><button type="button" class="ui-color-picker__swatch" aria-haspopup="dialog" aria-expanded="${open}" aria-label="색 고르기"${off(p)}>${swatch(bad ? 'transparent' : value)}</button><input class="ui-color-picker__value" type="text" value="${value}" aria-label="선 색 값" autocomplete="off" spellcheck="false"${bad ? ' aria-invalid="true"' : ''}${off(p)}></div><div class="ui-float ui-color-picker__panel" role="dialog" aria-label="색 고르기"${open ? ' data-static' : ' hidden'}><div class="ui-color-picker__plane" style="${planeStyle(210)}"><span class="ui-color-picker__thumb" style="left: 66%; top: 46%"></span></div><input class="ui-color-picker__hue" type="range" min="0" max="360" value="210" aria-label="색상" style="${hueStyle}"><span class="ui-label">프로젝트 색</span><div class="ui-color-picker__values" role="listbox" aria-label="프로젝트 색">${projectColors.map((c) => `<button type="button" class="ui-opt" role="option" aria-selected="false" data-value="var(${c})">${swatch(`var(${c})`)}<span>${c}</span></button>`).join('')}</div></div></div><span class="ui-help"${bad ? ' data-tone="error"' : ''}>${bad ? icon('alert', 's') + '색 값으로 읽을 수 없습니다' : 'hex 값이나 var(--이름)'}</span></div>`;
};

/* select: a button that opens a listbox of .ui-opt[role=option] */
UI.part('select', wireSelect);

UI.part('checkbox', wireCheckbox);

UI.part('radio', wireRadio);

UI.part('check-all', wireCheckAll);

UI.part('char-count', wireCharCount);

UI.part('slider', wireSlider);

UI.part('number-stepper', wireNumberStepper);

UI.part('number-field', wireNumberField);

UI.part('file-upload', wireFileUpload);

UI.part('color-picker', wireColorPicker);

/* answer-group: in the sample the answer has arrived after a moment, and the buttons come back */
UI.part('answer-group', (el) =>
  wireAnswerGroup(el, { onAnswer: (_value, done) => setTimeout(done, 1200) }),
);

/* view-switch (sample only): the segmented control changes how the strip below is drawn */
UI.part('view-switch', (el) => {
  on(el, 'ui-pick', (e) => {
    $('.demo-form-view', el).dataset.view = e.detail.dataset.value;
  });
});
