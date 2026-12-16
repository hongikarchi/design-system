/* template-viewer.ts: the viewer of the templates: every template as a small page, by which of the two source documents has
   it; a press opens one at full size, where the frame can be switched and the grid and the slots shown.
   Words on screen are few on purpose. Not part of the system: src/pages/Templates.tsx renders #tv and #open and calls
   startViewer(); its stylesheets are listed in src/pages/templates.css. */
import { Layout as L, type Frame, type Template } from '../lib/layout/layout';
/* everything the browser build holds (the UI and drawing systems, the layout runtime, the templates), as a deck has it */
import '../lib/browser';

let started = false;

/** Fills #tv with the overview and wires #open, the large view. Runs once; a second call does nothing. */
export function startViewer(): void {
  if (started) return;
  started = true;
  const esc = L.h.esc;
  const GROUPS: [Template['documents'], string][] = [
    ['both', '두 문서 모두'],
    ['a3', 'A3 문서'],
    ['wide', '16:9 발표'],
    ['none', '원본 없음 (새 쪽)'],
  ];
  const FRAME: Record<Frame, string> = { a3: 'A3', wide: '16:9' };
  const brand = import.meta.env.BASE_URL + 'images/brand/';

  /* the furniture every sample page carries: the office's mark, a step bar of three groups, a page number, two buttons */
  L.furniture = {
    brand: {
      ink: brand + 'mark-ink.png',
      white: brand + 'mark-white.png',
      label: '사무소 마크',
      inset: 0.117,
    },
    steps: [
      { name: '첫째 묶음', pages: ['쪽 1', '쪽 2', '쪽 3'] },
      { name: '둘째 묶음', pages: ['쪽 4', '쪽 5', '쪽 6', '쪽 7'] },
      { name: '셋째 묶음', pages: ['쪽 8', '쪽 9'] },
    ],
    at: [1, 1],
    number: '5/9',
    back: '← 이전',
    next: '다음 쪽 →',
  };

  const list = L.order
    .map(function (id) {
      return L.templates[id];
    })
    .filter(function (t): t is Template {
      return !!t && !!t.body;
    });
  const tv = document.getElementById('tv')!,
    open = document.getElementById('open')!;

  function stage(t: Template, frame: Frame) {
    return (
      '<div class="layout-stage tv-stage" data-frame="' +
      frame +
      '">' +
      L.page(t.id, { frame: frame }) +
      '</div>'
    );
  }
  tv.innerHTML =
    '<header class="tv-top"><h1>템플릿</h1><span>' +
    list.length +
    '</span><span>문서와 발표 자료의 쪽 배치를 살펴보는 곳입니다.</span><a href="/#topic=sys:layout">카탈로그</a></header>' +
    GROUPS.map(function (g) {
      const ts = list.filter(function (t) {
        return t.documents === g[0];
      });
      if (!ts.length) return '';
      return (
        '<section class="tv-group"><h2>' +
        g[1] +
        '<small>' +
        ts.length +
        '</small></h2><div class="tv-grid">' +
        ts
          .map(function (t) {
            return (
              '<div class="tv-item" role="button" tabindex="0" data-id="' +
              t.id +
              '">' +
              stage(t, t.frames[0]!) +
              '<span class="tv-name">' +
              esc(t.name) +
              '<small>' +
              t.frames
                .map(function (f) {
                  return FRAME[f];
                })
                .join(' · ') +
              '</small></span></div>'
            );
          })
          .join('') +
        '</div></section>'
      );
    }).join('');

  function fitAll() {
    document.querySelectorAll<HTMLElement>('.layout-stage').forEach(L.fit);
    L.ready(document);
    if (cur) slots();
  }
  let cur: string | null = null,
    frame: Frame = 'a3';
  const show = { grid: false, slots: false };

  /* the grid and the slots of the open page (Layout.overlay, src/lib/layout/overlay.ts, shared with the catalogue) */
  function slots() {
    L.overlay(open.querySelector<HTMLElement>('.layout-page')!, show);
  }
  function render() {
    const t = L.templates[cur!]!;
    open.innerHTML =
      '<div class="tv-bar"><b>' +
      esc(t.name) +
      '</b>' +
      (t.frames.length > 1
        ? '<span class="tv-seg">' +
          t.frames
            .map(function (f) {
              return (
                '<button type="button" data-frame="' +
                f +
                '" aria-pressed="' +
                (f === frame) +
                '">' +
                FRAME[f] +
                '</button>'
              );
            })
            .join('') +
          '</span>'
        : '<span class="tv-only">' + FRAME[t.frames[0]!] + '</span>') +
      '<span class="tv-seg"><button type="button" data-show="grid" aria-pressed="' +
      show.grid +
      '">그리드</button><button type="button" data-show="slots" aria-pressed="' +
      show.slots +
      '">슬롯</button></span>' +
      '<button type="button" class="tv-close" data-close aria-label="닫기">닫기</button></div>' +
      stage(t, frame);
    open.hidden = false;
    fitAll();
    if (history.replaceState)
      history.replaceState(null, '', '#' + cur + (frame !== t.frames[0] ? '/' + frame : ''));
  }
  function openAt(id: string | undefined, f?: string) {
    const t = id ? L.templates[id] : undefined;
    if (!t) return;
    cur = id!;
    frame = f && t.frames.indexOf(f as Frame) >= 0 ? (f as Frame) : t.frames[0]!;
    render();
  }
  function close() {
    cur = null;
    open.hidden = true;
    open.innerHTML = '';
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  }
  function step(d: number) {
    const ids = Array.from(tv.querySelectorAll<HTMLElement>('.tv-item'), function (el) {
        return el.dataset.id!;
      }),
      i = ids.indexOf(cur!) + d;
    /* the order on screen */ if (i >= 0 && i < ids.length) openAt(ids[i]);
  }

  document.addEventListener('click', function (ev) {
    const target = ev.target as HTMLElement;
    const item = target.closest<HTMLElement>('.tv-item'),
      fr = target.closest<HTMLElement>('.tv-bar [data-frame]'),
      sh = target.closest<HTMLElement>('.tv-bar [data-show]');
    if (item) return openAt(item.dataset.id);
    if (fr) {
      frame = fr.dataset.frame as Frame;
      return render();
    }
    if (sh) {
      const k = sh.dataset.show as keyof typeof show;
      show[k] = !show[k];
      return render();
    }
    if (target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', function (ev) {
    const target = ev.target as HTMLElement;
    if (!cur) {
      const it =
        (ev.key === 'Enter' || ev.key === ' ') &&
        target.closest &&
        target.closest<HTMLElement>('.tv-item');
      if (it) {
        ev.preventDefault();
        openAt(it.dataset.id);
      }
      return;
    }
    if (ev.key === 'Escape') close();
    else if (ev.key === 'ArrowRight') step(1);
    else if (ev.key === 'ArrowLeft') step(-1);
    else if (ev.key === 'g') {
      show.grid = !show.grid;
      render();
    } else if (ev.key === 's') {
      show.slots = !show.slots;
      render();
    } else if (ev.key === 'f') {
      const t = L.templates[cur]!;
      frame = t.frames[(t.frames.indexOf(frame) + 1) % t.frames.length]!;
      render();
    }
  });
  window.addEventListener('resize', fitAll);
  fitAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  const hash = location.hash.slice(1).split('/');
  if (hash[0]) openAt(hash[0], hash[1]);
}
