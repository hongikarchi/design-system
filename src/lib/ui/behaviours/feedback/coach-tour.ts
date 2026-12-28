/* coach-tour.ts: a press on [data-coach-start] in the element walks the page with a ring and a card. The steps come from
   its hidden <ol>: each <li data-target> names what to point at anywhere in the page, its <b> the title, its <span> the
   text */
import { $, $$, on, type El } from '../../dom';

export function wireCoachTour(el: El): void {
  const steps = $$('ol > li', el)
    .map((li) => ({
      target: li.dataset.target!,
      title: $('b', li).textContent,
      text: $('span', li).textContent,
    }))
    .filter((s) => $(s.target));
  let dlg: HTMLDialogElement,
    hole: El,
    card: El,
    i = 0,
    opener: El;
  const end = () => {
    removeEventListener('resize', place);
    removeEventListener('scroll', place, true);
  };
  const place = () => {
    if (!dlg.isConnected) return end(); // taken out of the page while open: no close is told
    const t = $(steps[i]!.target);
    if (!t) return;
    const r = t.getBoundingClientRect(),
      pad = 6,
      gap = 12;
    Object.assign(hole.style, {
      left: r.left - pad + 'px',
      top: r.top - pad + 'px',
      width: r.width + pad * 2 + 'px',
      height: Math.min(r.height, innerHeight - r.top - pad) + pad * 2 + 'px',
    });
    const c = card.getBoundingClientRect();
    const below = r.bottom + pad + gap + c.height < innerHeight;
    const beside = !below && r.top - pad - gap - c.height < 0;
    const x = beside
      ? r.left > innerWidth / 2
        ? r.left - pad - gap - c.width
        : r.right + pad + gap
      : Math.max(16, Math.min(r.left - pad, innerWidth - c.width - 16));
    const y = beside
      ? Math.max(16, r.top)
      : below
        ? r.bottom + pad + gap
        : r.top - pad - gap - c.height;
    card.style.left = x + 'px';
    card.style.top = y + 'px';
    card.dataset.side = below || beside ? 'bottom' : 'top';
    card.style.setProperty(
      '--_at',
      beside ? '-99rem' : Math.max(12, Math.min(r.left + r.width / 2 - x, c.width - 12)) + 'px',
    );
  };
  const show = (n: number) => {
    i = n;
    $('.ui-coach-mark__step', card).textContent = `${i + 1} / ${steps.length}`;
    $('.ui-coach-mark__title', card).textContent = steps[i]!.title;
    $('.ui-coach-mark__text', card).textContent = steps[i]!.text;
    $('[data-next]', card).textContent = i === steps.length - 1 ? '마침' : '다음';
    const t = $(steps[i]!.target);
    if (t) t.scrollIntoView({ block: 'nearest' });
    place();
  };
  const build = () => {
    dlg = document.createElement('dialog');
    dlg.className = 'ui-coach-tour';
    dlg.innerHTML = `<div class="ui-coach-tour__hole"></div><div class="ui-coach-mark" data-side="bottom"><p class="ui-coach-mark__step"></p><p class="ui-coach-mark__title"></p><p class="ui-coach-mark__text"></p><div class="ui-coach-mark__foot"><button type="button" class="ui-button" data-variant="ghost" data-size="s" data-skip>건너뛰기</button><button type="button" class="ui-button" data-variant="primary" data-size="s" data-next>다음</button></div></div>`;
    el.append(dlg);
    hole = $('.ui-coach-tour__hole', dlg);
    card = $('.ui-coach-mark', dlg);
    on(dlg, 'click', (e) => {
      if (e.target.closest('[data-skip]')) dlg.close();
      else if (e.target.closest('[data-next]')) i < steps.length - 1 ? show(i + 1) : dlg.close();
    });
    on(dlg, 'close', () => {
      end();
      if (opener) opener.focus();
    });
  };
  on(el, 'click', (e) => {
    opener = e.target.closest('[data-coach-start]');
    if (!opener || !steps.length) return;
    if (!dlg) build();
    dlg.showModal();
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    show(0);
    $('[data-next]', card).focus();
  });
}
