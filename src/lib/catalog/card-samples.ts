/* card-samples.ts: the samples in the cards of the canvas: filled when their card comes near, still while it is out of
   sight. */
import { UI, type El, type Item } from '../ui/ui';
import { zoomNotes } from './zoom-notes';

const { $, $$, on } = UI;

/** What looks after the cards of `sheet`, which scrolls in `canvas`; `stage` draws the sample of an item. Each card is
    given to `sight` and `near` once it is on the page. */
export const cardSamples = (sheet: El, canvas: El, stage: (it: Item) => string) => {
  /* Out of sight an endless movement stands still: one of them, wherever it is, has the browser go through every layer
     of this page in every frame (#509). It goes on where it stood when its card comes into sight. A movement that ends
     by itself is left alone, or a card would come into sight half drawn. All cards in one go: asking a card for its own
     goes through those of the whole page. */
  const rest = () =>
    document.getAnimations().forEach((a) => {
      if (a.effect?.getTiming().iterations !== Infinity) return;
      const cell = (a.effect as KeyframeEffect).target?.closest('#sheet .cell');
      if (cell?.hasAttribute('data-away')) a.pause();
      else if (cell && a.playState === 'paused') a.play();
    });
  /* While one moves in sight, in a card or beside them, catalog.css leaves the cards out of sight out of the frame
     (#528); at rest none, since that keeps WebKit at work by itself. Looked at once a scroll has come to rest, and each
     second while one moves: a sample that is taken away does not say that its movement ended. */
  let look: ReturnType<typeof setTimeout> | undefined;
  const lookSoon = (wait = 300) => {
    clearTimeout(look);
    look = setTimeout(() => {
      const moves = document.getAnimations().some((a) => {
        const { target } = (a.effect as KeyframeEffect | null) ?? {};
        const endless = a.effect?.getTiming().iterations === Infinity;
        return endless && a.playState === 'running' && !target?.closest('.cell[data-away]');
      });
      sheet.toggleAttribute('data-moving', moves);
      if (moves) lookSoon(1000);
    }, wait);
  };
  const sight = new IntersectionObserver((cards) => {
    cards.forEach((c) => c.target.toggleAttribute('data-away', !c.isIntersecting));
    rest();
    lookSoon();
  });
  /* one that starts later: a card shown again by a search, a sample that begins to wait */
  on(document, 'animationstart', (e) => {
    if ((e.target as El).closest('.cell[data-away]')) rest();
    else lookSoon();
  });

  /* A card gets its sample when it comes near, one screen ahead: the samples of all cards are most of the page's
     elements, and so of its memory and of the time it takes to open (#541). The card's own size does not depend on it,
     but for the frames `due` names. All that come are written first and started then, so the page is laid out once for
     them. */
  const fill = (cells: El[]) => {
    const bare = cells.filter((c) => !$('.cell__stage', c)!.firstChild);
    bare.forEach((c) => {
      near.unobserve(c);
      $('.cell__stage', c)!.innerHTML = stage(UI.items.get(c.dataset.id!)!);
    });
    bare.forEach((c) => UI.init(c));
    UI.lay?.watch(...bare); /* all together (#493) */
    bare.forEach((c) => zoomNotes(c));
  };
  /* Where the page has one column for them, the cards of a frame with a wide drawing are as wide as their samples make
     them (#535): such a frame is filled whole, or they would change under the reader. */
  const due = (card: El): El[] => {
    const frame = card.closest<HTMLElement>('.frame')!;
    return $('.cell[data-wide]', frame) ? $$('.cell', frame) : [card];
  };
  const near = new IntersectionObserver(
    (cards) => {
      const come = cards.filter((c) => c.isIntersecting).flatMap((c) => due(c.target as El));
      fill([...new Set(come)]);
    },
    { root: canvas, rootMargin: '100% 0px' },
  );
  const fillAll = () => fill($$('.cell[data-id]', sheet));
  UI.fillAll = fillAll; /* for the checks that go through all cards */
  /* on paper a sample stands as its movement ends: one drawn just now would be printed at its start, often unseen */
  on(window, 'beforeprint', () => {
    fillAll();
    sheet.getAnimations({ subtree: true }).forEach((a) => {
      if (a.effect?.getTiming().iterations !== Infinity) a.finish();
    });
  });

  return { sight, near, fillAll };
};
