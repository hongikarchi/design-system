/* Topic: 디자인 스타일 (Design styles). Registry and behaviour; the look is in design-styles.css.
   Names of whole visual styles. Each sample is one small card (a light with its switch) drawn in that
   foreign style on purpose, inside a hairline frame of the catalogue's own look. The switch works,
   and how it reacts to a press is part of the style (a ripple, a dent, a hard shadow that closes).
   `themes` names the themes that dress a whole product in the style; an empty list says it is a sample only.
   The first nine have a class of their own; the others are drawn wholly in design-styles.samples.css. */
import { UI, type Topic } from '../ui';

const { icon, $, on } = UI;

/* the same little card in every style: a name, a value and a switch */
const card = (
  id: string,
  extra = '',
) => `<div class="demo-ds" data-style="${id}"><div class="ui-${id}"${extra}>
      <span class="ui-${id}__head"><b>거실 조명</b><span class="ui-${id}__val">70%</span></span>
      <button type="button" class="ui-${id}__btn" data-toggle aria-pressed="false" data-ui="design-styles-press">${icon('sun')}<span>켜기</span></button>
    </div></div>`;

const press = `<button type="button" class="demo-ds__btn" data-toggle aria-pressed="false" data-ui="design-styles-press">${icon('sun')}<span>켜기</span></button>`;
const head =
  '<span class="demo-ds__head"><b>거실 조명</b><span class="demo-ds__val">70%</span></span>';

/* the card of a style drawn in the samples' stylesheet: what is in it, what lies behind it, what lies on it */
const look = (id: string, inner = '', behind = '', on = '') =>
  `<div class="demo-ds" data-style="${id}">${behind}<div class="demo-ds__card">${inner || head + press}${on}</div></div>`;
/* the default look has a light and a dark mode: one half each */
const half = (mode: string) =>
  `<span class="demo-ds__half" data-mode="${mode}">${head}${press}</span>`;

export const designStyles: Topic = {
  id: 'design-styles',
  ko: '디자인 스타일',
  en: 'Design styles',
  group: 'terms',
  kind: 'term',
  note: '화면 전체의 겉모양을 부르는 이름',
  items: [
    {
      id: 'default-look',
      ko: '기본 모습',
      en: 'Default look',
      also: ['기본 테마', '밝게와 어둡게'],
      keywords: ['흰 바탕에 검은 단추', '가는 회색 선', '어두운 화면', '조용한 업무 화면'],
      use: '업무 화면을 조용하고 또렷하게 짤 때.',
      more: '제품 전체에 입히는 모습이고, 밝은 화면과 어두운 화면이 있습니다.',
      diff: {
        neobrutalism: '굵은 선도 원색도 없다',
        minimalism: '여백보다 정보가 먼저',
        'dark-minimal': '밝은 화면과 짝을 이룬다',
      },
      themes: ['default', 'dark'],
      tokens: [],
      wide: true,
      stage: () => look('default-look', half('light') + half('dark')),
    },
    {
      id: 'neobrutalism',
      ko: '네오 브루탈리즘',
      en: 'Neobrutalism',
      also: ['네오브루탈리즘', '뉴브루탈리즘'],
      keywords: [
        '검은 테두리에 둥근 모서리',
        '번지지 않는 검은 그림자',
        '노랑과 보라 단추',
        '원색 이름표',
      ],
      use: '굵은 선과 원색으로 상태를 한눈에 읽히게 할 때.',
      more: '제품 전체에 입히는 모습이고, 테마 neobrutalism을 고르면 됩니다.',
      diff: {
        brutalism: '선이 가늘고 모서리가 둥글며 바탕이 차분하다',
        'flat-design': '검은 테와 그림자가 있다',
        'default-look': '선이 검고 원색을 쓴다',
      },
      themes: ['neobrutalism'],
      tokens: [],
      wide: true,
      stage: () => look('neobrutalism'),
    },
    {
      id: 'flat-design',
      ko: '플랫 디자인',
      en: 'Flat design',
      also: ['플랫', '플랫 UI'],
      keywords: ['그림자 없는 납작한 화면', '단색 면', '입체감 없음', '선명한 색 덩어리'],
      use: '입체 없이 색 면만으로 화면을 짤 때.',
      diff: { 'material-design': '그림자로 높이를 주지 않는다', minimalism: '색 면이 강하다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('flat-design'),
    },
    {
      id: 'material-design',
      ko: '머티리얼 디자인',
      en: 'Material design',
      also: ['머티리얼', '구글 머티리얼'],
      keywords: [
        '종이가 겹친 듯한 그림자',
        '떠 있는 둥근 단추',
        '누르면 물결',
        '높이에 따라 그림자',
      ],
      use: '층의 높이를 그림자로 읽히게 할 때.',
      diff: { 'flat-design': '그림자로 높이를 준다', neumorphism: '바탕과 다른 색의 판이 뜬다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('material-design'),
    },
    {
      id: 'skeuomorphism',
      ko: '스큐어모피즘',
      en: 'Skeuomorphism',
      also: ['스큐어', '실사풍 UI'],
      keywords: [
        '진짜 물건처럼 그림',
        '가죽과 나무 질감',
        '실제 단추 같은 입체',
        '반짝이는 금속 스위치',
      ],
      use: '실제 물건을 본떠 쓰는 법을 짐작게 할 때.',
      diff: { neumorphism: '재질과 질감까지 본뜬다', 'flat-design': '반대로 질감을 다 뺐다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('skeuomorphism'),
    },
    {
      id: 'neumorphism',
      ko: '뉴모피즘',
      en: 'Neumorphism',
      also: ['소프트 UI', '뉴 스큐어모피즘'],
      keywords: [
        '바탕에서 볼록 솟은 단추',
        '같은 색에 빛과 그림자',
        '말랑한 플라스틱 느낌',
        '누르면 쏙 들어감',
      ],
      use: '바탕과 같은 색으로 볼록, 오목을 보일 때.',
      diff: { claymorphism: '바탕과 한 몸이다', skeuomorphism: '재질 없이 빛만 쓴다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('neumorphism'),
    },
    {
      id: 'glassmorphism',
      ko: '글래스모피즘',
      en: 'Glassmorphism',
      also: ['글래스 UI', '프로스티드 글래스'],
      keywords: ['뿌연 유리판', '뒤가 비치는 반투명', '흐린 유리 카드', '색 덩어리 위 유리'],
      use: '뒤 그림 위에 흐린 유리판을 얹을 때.',
      diff: { neumorphism: '판이 반투명하고 뒤가 흐리다', 'liquid-glass': '맑지 않고 뿌옇다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () =>
        `<div class="demo-ds" data-style="glassmorphism" data-ui="design-styles-glass"><i class="ui-glassmorphism__blob" data-n="1"></i><i class="ui-glassmorphism__blob" data-n="2"></i><i class="ui-glassmorphism__blob" data-n="3"></i>${card(
          'glassmorphism',
        )
          .replace(/^<div class="demo-ds" data-style="glassmorphism">/, '')
          .replace(/<\/div>$/, '')}</div>`,
    },
    {
      id: 'claymorphism',
      ko: '클레이모피즘',
      en: 'Claymorphism',
      also: ['클레이 UI'],
      keywords: ['찰흙처럼 통통함', '둥글고 말랑한 입체', '풍선 같은 카드', '파스텔 색 덩어리'],
      use: '친근하고 통통한 느낌의 판을 띄울 때.',
      diff: { neumorphism: '바탕 위에 떠 있고 색이 있다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('claymorphism'),
    },
    {
      id: 'brutalism',
      ko: '브루탈리즘',
      en: 'Brutalism',
      also: ['브루탈', '웹 브루탈리즘'],
      keywords: ['굵은 검은 테두리', '거칠고 날것', '딱딱한 그림자', '원색 바탕에 고딕'],
      use: '거칠고 눈에 띄는 날것의 화면을 만들 때.',
      diff: {
        neobrutalism: '더 거칠고 모서리가 각지다',
        'flat-design': '굵은 테와 딱딱한 그림자',
        minimalism: '꾸밈을 오히려 드러낸다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('brutalism'),
    },
    {
      id: 'minimalism',
      ko: '미니멀리즘',
      en: 'Minimalism',
      also: ['미니멀', '미니멀 디자인'],
      keywords: ['여백이 많음', '꼭 필요한 것만', '장식 없는 화면', '가는 글자와 선 하나'],
      use: '꼭 필요한 것만 남기고 여백으로 짤 때.',
      diff: { 'flat-design': '색 면도 거의 없다', brutalism: '꾸밈을 빼서 조용하다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => card('minimalism'),
    },
    {
      id: 'bento-style',
      ko: '벤토 스타일',
      en: 'Bento style',
      also: ['벤토 UI', '벤토 박스 디자인'],
      keywords: [
        '도시락 칸처럼 나눈 소개 화면',
        '둥근 네모 타일 모음',
        '칸마다 다른 내용',
        '큰 숫자가 든 칸',
      ],
      use: '여러 장점을 둥근 칸에 나눠 소개할 때.',
      more: '제품 전체에 입히는 모습도 있고, 테마 bento를 고르면 됩니다.',
      diff: { 'bento-grid': '배치가 아니라 겉모양', 'grid-view': '칸마다 크기와 색이 다르다' },
      themes: ['bento'],
      tokens: [],
      wide: true,
      stage: () => `<div class="demo-ds" data-style="bento-style"><div class="ui-bento-style">
          <button type="button" class="ui-bento-style__tile" data-k="big" data-toggle aria-pressed="false" data-ui="design-styles-press"><b>70%</b><span>거실 조명</span></button>
          <span class="ui-bento-style__tile" data-k="dark">${icon('sun')}<span>자동</span></span>
          <span class="ui-bento-style__tile" data-k="tint"><b>3</b><span>방</span></span>
          <span class="ui-bento-style__tile" data-k="wide"><span>오늘 4시간</span></span>
        </div></div>`,
    },
    {
      id: 'soft-layers',
      ko: '부드러운 층',
      en: 'Soft layers',
      also: ['소프트 레이어', '레이어드 UI'],
      keywords: ['겹쳐 놓은 흰 판', '넓고 옅은 그림자', '둥근 모서리의 연한 화면', '살짝 뜬 카드'],
      use: '흰 판을 겹쳐 순서를 은은하게 보일 때.',

      diff: {
        'material-design': '그림자가 넓고 옅어 높이를 재지 않는다',
        neumorphism: '판이 바탕과 한 몸이 아니다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('soft-layers', '', '<i></i><i></i>'),
    },
    {
      id: 'liquid-glass',
      ko: '리퀴드 글래스',
      en: 'Liquid glass',
      also: ['액체 유리', '리퀴드 글라스'],
      keywords: [
        '물방울 같은 유리',
        '가장자리에서 휘는 빛',
        '맑고 두꺼운 유리 단추',
        '뒤가 또렷이 비침',
      ],
      use: '두꺼운 유리 방울처럼 뒤를 비추며 띄울 때.',

      diff: {
        glassmorphism: '뿌옇지 않고 가장자리가 빛난다',
        'chrome-style': '비추기만 하고 속이 비친다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('liquid-glass'),
    },
    {
      id: 'aurora',
      ko: '오로라',
      en: 'Aurora',
      also: ['오로라 UI', '메시 그라데이션'],
      keywords: ['번지는 색 빛', '보라와 초록이 섞인 바탕', '흐릿한 그라데이션', '밤하늘 빛 띠'],
      use: '첫 화면의 분위기를 번지는 빛으로 낼 때.',

      diff: {
        glassmorphism: '유리판이 아니라 바탕의 빛이 주인공',
        'glowing-nature': '모양 없이 빛만 번진다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('aurora'),
    },
    {
      id: 'editorial-style',
      ko: '에디토리얼',
      en: 'Editorial',
      also: ['매거진 스타일', '잡지 디자인'],
      keywords: ['잡지 같은 지면', '큰 명조 제목', '단으로 나눈 글', '가는 줄로 나눈 칸'],
      use: '긴 글과 제목을 잡지처럼 읽힐 때.',

      diff: { 'type-led': '제목과 본문이 단으로 짜인다', 'old-document': '깨끗한 새 지면이다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () =>
        look(
          'editorial-style',
          `<span class="demo-ds__head"><b>저녁의 빛</b><span class="demo-ds__val">거실 조명 70%</span></span><p>해가 지면 조명을 낮춘다. 눈이 쉬고 방이 넓어 보인다.</p>${press}`,
        ),
    },
    {
      id: 'dense-data',
      ko: '데이터 밀집형',
      en: 'Data-dense',
      also: ['고밀도 UI', '대시보드 밀집형'],
      keywords: [
        '작은 글자 가득한 표',
        '증권 단말기 같은 화면',
        '한 화면에 많은 숫자',
        '좁은 줄 간격',
      ],
      use: '많은 값을 한눈에 견줘야 할 때.',

      diff: { minimalism: '여백 대신 값으로 채운다', 'bento-style': '칸이 작고 고르다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () =>
        look(
          'dense-data',
          `<table><tbody>${[
            ['거실', '70%', '4.0'],
            ['주방', '35%', '2.5'],
            ['침실', '10%', '0.5'],
          ]
            .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>${press}`,
        ),
    },
    {
      id: 'dark-minimal',
      ko: '다크 미니멀',
      en: 'Dark minimal',
      also: ['다크 미니멀리즘', '어두운 미니멀'],
      keywords: ['거의 검은 화면', '가는 회색 테두리', '색 하나만 빛남', '개발 도구 같은 화면'],
      use: '어두운 바탕에 꼭 필요한 것만 둘 때.',

      diff: {
        minimalism: '바탕이 어둡고 가는 선으로 나눈다',
        'default-look': '밝은 짝 없이 처음부터 어둡다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('dark-minimal'),
    },
    {
      id: 'spatial-ui',
      ko: '공간형',
      en: 'Spatial',
      also: ['공간 UI', '스페이셜 디자인'],
      keywords: ['방 안에 떠 있는 창', '비스듬한 입체 판', '앞뒤 깊이', '가상현실 화면'],
      use: '화면을 방 안에 떠 있는 판으로 보일 때.',

      diff: {
        glassmorphism: '판이 방 안에서 기울고 거리가 있다',
        'material-design': '종이의 높이가 아니라 방의 깊이',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('spatial-ui', '', '<i></i>'),
    },
    {
      id: 'chrome-style',
      ko: '크롬',
      en: 'Chrome',
      also: ['크롬 메탈', '리퀴드 메탈'],
      keywords: ['번쩍이는 은색 금속', '거울처럼 비치는 글자판', '매끈한 자동차 장식', '은빛 물결'],
      use: '번쩍이는 금속으로 눈길을 끌 때.',

      diff: { skeuomorphism: '물건이 아니라 금속의 광만 쓴다', 'y2k-style': '색 없이 은빛뿐이다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('chrome-style'),
    },
    {
      id: 'type-led',
      ko: '글자 중심',
      en: 'Type-led',
      also: ['타이포그래피 중심', '타이포 디자인'],
      keywords: ['화면 가득한 큰 글자', '그림 없이 글자만', '두꺼운 고딕 제목', '포스터 같은 화면'],
      use: '그림 없이 큰 글자만으로 말할 때.',

      diff: {
        'editorial-style': '본문 없이 한마디가 화면을 채운다',
        minimalism: '비우지 않고 글자로 채운다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () =>
        look(
          'type-led',
          `<b class="demo-ds__big">70%</b><span class="demo-ds__head"><b>거실 조명</b>${press}</span>`,
        ),
    },
    {
      id: 'hand-drawn',
      ko: '손그림',
      en: 'Hand-drawn',
      also: ['핸드드로잉', '스케치 스타일'],
      keywords: ['펜으로 그은 삐뚤한 선', '연필 낙서', '종이에 그린 듯한 단추', '빗금으로 칠함'],
      use: '초안이나 이야기를 손으로 그린 듯 보일 때.',

      diff: { scrapbook: '붙이지 않고 그린다', neobrutalism: '선이 고르지 않다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('hand-drawn'),
    },
    {
      id: 'scrapbook',
      ko: '스크랩북',
      en: 'Scrapbook',
      also: ['콜라주', '다이어리 꾸미기'],
      keywords: ['테이프로 붙인 종이', '찢은 종이 조각', '사진과 메모를 겹침', '스티커'],
      use: '종이와 메모를 붙인 듯 모아 보일 때.',

      diff: { 'hand-drawn': '그리지 않고 붙인다', 'old-document': '새 종이를 여러 장 겹친다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('scrapbook', '', '<i></i><i></i>'),
    },
    {
      id: 'y2k-style',
      ko: 'Y2K',
      en: 'Y2K',
      also: ['와이투케이', '2000년대 스타일'],
      keywords: ['반짝이는 사탕 같은 단추', '분홍과 하늘색', '둥근 거품과 별', '2000년대 누리집'],
      use: '2000년 무렵의 밝고 반짝이는 느낌을 낼 때.',

      diff: {
        'y2k-machine': '기계가 아니라 사탕처럼 밝다',
        claymorphism: '말랑하지 않고 반들거린다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('y2k-style', '', '<i></i><i></i>'),
    },
    {
      id: 'biophilic',
      ko: '바이오필릭',
      en: 'Biophilic',
      also: ['바이오필릭 디자인', '자연 친화 디자인'],
      keywords: ['잎사귀 모양', '초록과 흙색', '둥글고 고르지 않은 모양', '숲 같은 화면'],
      use: '잎과 흙의 색으로 편안하게 보일 때.',

      diff: {
        'glowing-nature': '한낮의 자연이라 빛나지 않는다',
        'solid-wood': '재료가 아니라 살아 있는 잎이다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('biophilic', '', '<i></i><i></i><i></i>'),
    },
    {
      id: 'y2k-machine',
      ko: 'Y2K 기계',
      en: 'Y2K machine',
      also: ['Y2K 테크', '레트로 퓨처 기기'],
      keywords: ['은색 플라스틱 기계', '초록 액정 숫자', '나사와 홈', '옛 음악 재생기'],
      use: '옛 전자 기기를 만지는 느낌을 낼 때.',

      diff: {
        'y2k-style': '사탕색 대신 회색 기계와 액정',
        skeuomorphism: '실제 물건이 아니라 상상 속 기기',
        'chrome-style': '거울 광이 없는 무광 판',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('y2k-machine'),
    },
    {
      id: 'old-document',
      ko: '고문서',
      en: 'Old document',
      also: ['고서 스타일', '빈티지 문서'],
      keywords: ['누렇게 바랜 종이', '붉은 도장', '세로줄이 있는 옛 책', '먹으로 쓴 글씨'],
      use: '오래된 기록의 무게를 보일 때.',

      diff: { 'editorial-style': '바랜 종이와 도장이 있다', scrapbook: '한 장의 오래된 종이다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('old-document', '', '', '<i></i>'),
    },
    {
      id: 'solid-wood',
      ko: '원목',
      en: 'Solid wood',
      also: ['우드 스타일', '나무 질감'],
      keywords: ['밝은 나무판', '나뭇결', '가구 같은 화면', '나무 단추'],
      use: '나무 가구처럼 따뜻하게 보일 때.',

      diff: {
        skeuomorphism: '가죽과 금속 없이 나무만 쓴다',
        biophilic: '잎이 아니라 다듬은 재료다',
      },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('solid-wood'),
    },
    {
      id: 'glowing-nature',
      ko: '빛나는 자연',
      en: 'Glowing nature',
      also: ['바이오루미네선스', '생체 발광'],
      keywords: ['어두운 숲의 빛', '반딧불', '빛나는 버섯과 해파리', '청록색 빛무리'],
      use: '어두운 자연 속 빛으로 신비롭게 보일 때.',

      diff: { aurora: '띠가 아니라 살아 있는 점이 빛난다', biophilic: '밤이라 스스로 빛난다' },
      themes: [],
      tokens: [],
      wide: true,
      stage: () => look('glowing-nature', '', '<i></i><i></i><i></i><i></i>'),
    },
  ],
};

/* design-styles-press: the switch says what it does; material draws a ripple from the press point */
UI.part('design-styles-press', (el) =>
  on(el, 'click', (e) => {
    const word = $('span', el);
    if (word && !el.closest('.ui-bento-style'))
      word.textContent =
        el.getAttribute('aria-pressed') === 'true'
          ? '켜기'
          : '끄기'; /* behaviours.ts flips aria-pressed after this runs */
    if (!el.closest('.ui-material-design')) return;
    const r = el.getBoundingClientRect(),
      d = Math.max(r.width, r.height) * 2;
    const w = document.createElement('i');
    w.className = 'ui-material-design__ripple';
    Object.assign(w.style, {
      width: d + 'px',
      height: d + 'px',
      left: (e.clientX || r.left + r.width / 2) - r.left - d / 2 + 'px',
      top: (e.clientY || r.top + r.height / 2) - r.top - d / 2 + 'px',
    });
    el.append(w);
    setTimeout(() => w.remove(), 600);
  }),
);

/* glass: any press in the frame moves the shapes behind the glass, so the blur shows */
UI.part('design-styles-glass', (el) =>
  on(el, 'click', () => {
    el.dataset.shift = String(el.dataset.shift !== 'true');
  }),
);
