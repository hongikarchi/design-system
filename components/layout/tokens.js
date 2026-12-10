/* The layout/* roles as data, one entry per role in tokens.semantic.css. Same fields as components/ui/tokens.js.
   Lengths are px on a page 1920 wide; the values shown are the A3 frame's (the 16:9 frame re-points some on its
   pages, tokens.semantic.css). Line heights, weights and counts have no unit and are edited as text ("number").
   The two colour roles are made of shared colour roles on each page (themes/document.css), so they are not edited
   here. */
UI.tokens([
  { group: "문서 글자 크기", en: "layout type", system: "layout", items: [
    { path: "layout/type-title", type: "size", ko: "쪽 제목" },
    { path: "layout/type-head", type: "size", ko: "묶음 이름" },
    { path: "layout/type-subhead", type: "size", ko: "일정표 줄 이름" },
    { path: "layout/type-lead", type: "size", ko: "제목 아래 한 줄" },
    { path: "layout/type-small", type: "size", ko: "표 칸, 카드 글" },
    { path: "layout/type-body", type: "size", ko: "본문" },
    { path: "layout/type-label", type: "size", ko: "사진 설명, 표 머리" },
    { path: "layout/type-remark", type: "size", ko: "출처, 크레딧" },
    { path: "layout/type-note", type: "size", ko: "주석, 단계 막대" },
    { path: "layout/type-fine", type: "size", ko: "카드, 숫자 아래 작은 줄" },
    { path: "layout/type-mark", type: "size", ko: "번호 원 안 숫자" },
    { path: "layout/type-figure", type: "size", ko: "표지 이름" },
    { path: "layout/type-display", type: "size", ko: "닫는 쪽 큰 글" },
    { path: "layout/type-display-s", type: "size", ko: "큰 글 (작게)" },
    { path: "layout/type-display-m", type: "size", ko: "큰 글 (보통)" },
    { path: "layout/type-number", type: "size", ko: "보여 주는 숫자" },
    { path: "layout/type-nav", type: "size", ko: "이전, 다음 버튼" },
    { path: "layout/type-card", type: "size", ko: "카드 이름" }
  ] },
  { group: "문서 줄 간격, 굵기, 자간", en: "layout leading", system: "layout", items: [
    { path: "layout/leading-title", type: "number", ko: "쪽 제목 줄 간격" },
    { path: "layout/leading-head", type: "number", ko: "묶음 이름 줄 간격" },
    { path: "layout/leading-subhead", type: "number", ko: "일정표 줄 이름 줄 간격" },
    { path: "layout/leading-lead", type: "number", ko: "제목 아래 한 줄 줄 간격" },
    { path: "layout/leading-small", type: "number", ko: "표 칸 줄 간격" },
    { path: "layout/leading-body", type: "number", ko: "본문 줄 간격" },
    { path: "layout/leading-label", type: "number", ko: "사진 설명 줄 간격" },
    { path: "layout/leading-remark", type: "number", ko: "출처 줄 간격" },
    { path: "layout/leading-note", type: "number", ko: "주석 줄 간격" },
    { path: "layout/leading-fine", type: "number", ko: "작은 줄 줄 간격" },
    { path: "layout/leading-mark", type: "number", ko: "번호 원 줄 간격" },
    { path: "layout/leading-figure", type: "number", ko: "표지 이름 줄 간격" },
    { path: "layout/leading-display", type: "number", ko: "큰 글 줄 간격" },
    { path: "layout/leading-display-s", type: "number", ko: "큰 글 (작게) 줄 간격" },
    { path: "layout/leading-display-m", type: "number", ko: "큰 글 (보통) 줄 간격" },
    { path: "layout/leading-number", type: "number", ko: "숫자 줄 간격" },
    { path: "layout/tracking-title", type: "text", ko: "쪽 제목 자간" },
    { path: "layout/tracking-figure", type: "text", ko: "표지 이름 자간" },
    { path: "layout/tracking-display", type: "text", ko: "큰 글 자간" },
    { path: "layout/tracking-number", type: "text", ko: "숫자 자간" },
    { path: "layout/weight-title", type: "number", ko: "제목 굵기" },
    { path: "layout/weight-text", type: "number", ko: "글 굵기" },
    { path: "layout/weight-note", type: "number", ko: "주석 굵기" },
    { path: "layout/weight-strong", type: "number", ko: "강조 굵기" },
    { path: "layout/weight-number", type: "number", ko: "숫자 굵기" }
  ] },
  { group: "쪽의 틀 (px)", en: "layout page", system: "layout", items: [
    { path: "layout/page-w", type: "size", ko: "쪽 너비" },
    { path: "layout/page-h", type: "size", ko: "쪽 높이" },
    { path: "layout/margin-x", type: "size", ko: "옆 여백" },
    { path: "layout/margin-top", type: "size", ko: "제목 위" },
    { path: "layout/margin-bottom", type: "size", ko: "내용 아래" },
    { path: "layout/head-h", type: "size", ko: "제목 묶음 높이" },
    { path: "layout/title-h", type: "size", ko: "제목 줄 높이" },
    { path: "layout/lead-w", type: "size", ko: "한 줄 최대 너비" },
    { path: "layout/lead-gap", type: "size", ko: "제목과 한 줄 사이" },
    { path: "layout/columns", type: "number", ko: "칸 수" },
    { path: "layout/rows", type: "number", ko: "줄 수" },
    { path: "layout/gutter", type: "size", ko: "칸 사이" }
  ] },
  { group: "쪽의 고정 요소 (px)", en: "layout furniture", system: "layout", items: [
    { path: "layout/brand-x", type: "size", ko: "로고 왼쪽" },
    { path: "layout/brand-top", type: "size", ko: "로고 위" },
    { path: "layout/brand-size", type: "size", ko: "로고 크기" },
    { path: "layout/steps-top", type: "size", ko: "단계 막대 위" },
    { path: "layout/steps-right", type: "size", ko: "단계 막대 오른쪽" },
    { path: "layout/number-bottom", type: "size", ko: "쪽 번호 아래" },
    { path: "layout/nav-bottom", type: "size", ko: "이전, 다음 아래" },
    { path: "layout/nav-x", type: "size", ko: "이전, 다음 옆" }
  ] },
  { group: "쪽 부품 (px)", en: "layout part", system: "layout", items: [
    { path: "layout/caption-gap", type: "size", ko: "사진과 설명 사이" },
    { path: "layout/facts-row", type: "size", ko: "요약 표 줄 높이" },
    { path: "layout/mark", type: "size", ko: "번호 원" },
    { path: "layout/radius-picture", type: "size", ko: "사진 모서리" },
    { path: "layout/radius-card", type: "size", ko: "카드 모서리" },
    { path: "layout/color-bar", type: "color", ko: "단계 막대 글자", edit: false },
    { path: "layout/color-placeholder", type: "color", ko: "사진 없는 자리", edit: false },
    { path: "layout/motion-turn", type: "time", ko: "쪽 넘김 시간" },
    { path: "layout/motion-ease", type: "text", ko: "쪽 넘김 곡선" }
  ] }
]);
