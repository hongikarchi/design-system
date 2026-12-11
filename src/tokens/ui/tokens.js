/* The semantic roles as data. The page draws its values frame and the on-screen editor
   from this list, and catalog.json exports it. One entry per role in tokens.semantic.css.
   path  the Figma variable name; the CSS custom property is "--" + path with "/" -> "-"
   type  color | size | time | text   (what kind of editor the role gets)
   edit  false for roles derived from other roles */
UI.tokens([
  { group: "색: 면과 글자", en: "color", items: [
    { path: "color/ground", type: "color", ko: "화면 바탕" },
    { path: "color/surface", type: "color", ko: "카드, 입력 칸" },
    { path: "color/ground-2", type: "color", ko: "조용한 채움" },
    { path: "color/recessed", type: "color", ko: "뒤로 물러난 바탕" },
    { path: "color/hover", type: "color", ko: "올렸을 때" },
    { path: "color/press", type: "color", ko: "눌렀을 때" },
    { path: "color/selected", type: "color", ko: "고른 줄의 바탕" },
    { path: "color/ink", type: "color", ko: "글자" },
    { path: "color/ink-2", type: "color", ko: "둘째 글자" },
    { path: "color/ink-3", type: "color", ko: "라벨, 주석" },
    { path: "color/ink-4", type: "color", ko: "꺼진 것만" },
    { path: "color/line", type: "color", ko: "테두리, 나누는 선" },
    { path: "color/line-2", type: "color", ko: "가장 옅은 선" },
    { path: "color/scrim", type: "color", ko: "뒤를 가리는 막" }
  ] },
  { group: "색: 행동과 상태", en: "color", items: [
    { path: "color/cta", type: "color", ko: "주 버튼" },
    { path: "color/cta-hover", type: "color", ko: "주 버튼 (올림)" },
    { path: "color/on-cta", type: "color", ko: "주 버튼 글자" },
    { path: "color/accent", type: "color", ko: "포인트" },
    { path: "color/accent-strong", type: "color", ko: "포인트 (작은 글자)" },
    { path: "color/accent-muted", type: "color", ko: "포인트 테두리", edit: false },
    { path: "color/accent-subtle", type: "color", ko: "포인트 바탕", edit: false },
    { path: "color/focus", type: "color", ko: "초점 테", edit: false },
    { path: "color/ok", type: "color", ko: "맞음, 끝남" },
    { path: "color/warn", type: "color", ko: "주의" },
    { path: "color/danger", type: "color", ko: "오류, 지우기" },
    { path: "color/info", type: "color", ko: "정보, 링크" },
    { path: "color/na", type: "color", ko: "해당 없음" },
    { path: "color/ok-subtle", type: "color", ko: "맞음 바탕", edit: false },
    { path: "color/warn-subtle", type: "color", ko: "주의 바탕", edit: false },
    { path: "color/danger-subtle", type: "color", ko: "오류 바탕", edit: false },
    { path: "color/info-subtle", type: "color", ko: "정보 바탕", edit: false }
  ] },
  { group: "색: 범주", en: "color", items: [
    { path: "color/category-1", type: "color", ko: "범주 1" },
    { path: "color/category-2", type: "color", ko: "범주 2" },
    { path: "color/category-3", type: "color", ko: "범주 3" },
    { path: "color/category-4", type: "color", ko: "범주 4" },
    { path: "color/category-5", type: "color", ko: "범주 5" },
    { path: "color/category-6", type: "color", ko: "범주 6" },
    { path: "color/category-7", type: "color", ko: "범주 7" },
    { path: "color/category-8", type: "color", ko: "범주 8" },
    { path: "color/category-9", type: "color", ko: "범주 9" },
    { path: "color/category-10", type: "color", ko: "범주 10" },
    { path: "color/category-11", type: "color", ko: "범주 11" },
    { path: "color/category-12", type: "color", ko: "범주 12" }
  ] },
  { group: "글자", en: "type", items: [
    { path: "type/display", type: "size", ko: "큰 제목" },
    { path: "type/title", type: "size", ko: "제목" },
    { path: "type/body", type: "size", ko: "본문" },
    { path: "type/label", type: "size", ko: "보조 글" },
    { path: "type/small", type: "size", ko: "작은 표지" },
    { path: "type/tracking", type: "size", ko: "글자 사이" },
    { path: "font/sans", type: "text", ko: "글꼴" },
    { path: "font/mono", type: "text", ko: "숫자와 코드 글꼴" }
  ] },
  { group: "간격", en: "space", items: [
    { path: "space/1", type: "size", ko: "붙어 있는 것 사이" },
    { path: "space/2", type: "size", ko: "나란한 버튼 사이" },
    { path: "space/3", type: "size", ko: "칸 안쪽 여백" },
    { path: "space/4", type: "size", ko: "묶음 안쪽 여백" },
    { path: "space/5", type: "size", ko: "묶음 사이" },
    { path: "space/6", type: "size", ko: "큰 여백" },
    { path: "space/7", type: "size", ko: "가장 큰 여백" }
  ] },
  { group: "크기, 모서리, 선", en: "size, radius, line", items: [
    { path: "size/control", type: "size", ko: "버튼, 입력 칸 높이" },
    { path: "size/control-s", type: "size", ko: "작은 부품 높이" },
    { path: "size/hit", type: "size", ko: "누르는 곳 (마우스)" },
    { path: "size/hit-touch", type: "size", ko: "누르는 곳 (손가락)" },
    { path: "size/icon", type: "size", ko: "아이콘" },
    { path: "radius/s", type: "size", ko: "줄, 버튼, 입력 칸" },
    { path: "radius/m", type: "size", ko: "카드, 떠 있는 판" },
    { path: "radius/l", type: "size", ko: "창" },
    { path: "radius/pill", type: "size", ko: "점과 알약" },
    { path: "line/hair", type: "size", ko: "모든 테두리" },
    { path: "line/strong", type: "size", ko: "지금 탭의 밑줄" },
    { path: "shadow/float", type: "text", ko: "떠 있는 것의 그림자" }
  ] },
  { group: "움직임", en: "motion", items: [
    { path: "motion/fast", type: "time", ko: "누름, 올림" },
    { path: "motion/slow", type: "time", ko: "열림, 닫힘" },
    { path: "motion/ease", type: "text", ko: "가속 곡선" }
  ] },
  { group: "화면 틀", en: "screen", items: [
    { path: "screen/rail", type: "size", ko: "아이콘 줄 폭" },
    { path: "screen/side", type: "size", ko: "왼쪽 판 폭" },
    { path: "screen/aside", type: "size", ko: "오른쪽 판 폭" },
    { path: "screen/status", type: "size", ko: "상태 줄 높이" }
  ] }
]);
