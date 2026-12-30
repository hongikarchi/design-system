/* comment-box.ts: the box grows when it is taken and goes back when it is left empty; an @ opens the names. A page
   that attached a photo or a file sets data-attached="true" on the box: it stays open and can be sent without text.
   While the box holds the line that says why (.ui-comment-box__reason) the text stays and nothing is sent */
import { $, $$, esc, focused, on, type El } from '../../dom';
import { askedName, matching, nobody, putName } from '../../mention';
import { roomFor } from '../../uncut-list';

/** Counts the boxes: each list of names has an id of its own. */
let lists = 0;

export function wireCommentBox(
  el: El,
  {
    names = [],
    onSend,
  }: {
    /** Who can be named after an @, and what they do. Left out, an @ is a letter like any other. */
    names?: { name: string; note?: string }[];
    /** Called with the text when it is sent; the box has emptied itself. Left out, nothing is sent and the text
        stays. */
    onSend?: (text: string) => void;
  } = {},
): void {
  const field = $<HTMLTextAreaElement>('textarea', el),
    send = $<HTMLButtonElement>('.ui-comment-box__answers > .ui-button', el);
  const list = document.createElement('div');
  list.className = 'ui-float';
  list.id = `names-${++lists}`;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', '이름 고르기');
  const none = document.createElement('div');
  none.className = 'ui-float ui-comment-box__none';
  none.textContent = '맞는 사람이 없습니다';
  let found: typeof names = [],
    at = 0;
  const draw = () => {
    list.innerHTML = found
      .map(
        (n, i) =>
          `<div class="ui-opt" role="option" id="${list.id}-${i}" aria-selected="${i === at}" data-i="${i}"><span class="ui-avatar" data-size="s" aria-hidden="true">${esc(n.name[0])}</span>${esc(n.name)}${n.note ? `<span class="ui-comment-box__note">${esc(n.note)}</span>` : ''}</div>`,
      )
      .join('');
    if (found.length) {
      el.append(list);
      field.setAttribute('aria-controls', list.id);
      field.setAttribute('aria-activedescendant', `${list.id}-${at}`);
    } else {
      list.remove();
      field.removeAttribute('aria-controls');
      field.removeAttribute('aria-activedescendant');
    }
  };
  const close = () => {
    found = [];
    draw();
    none.remove();
  };
  /** Both boxes open where there is room, and are no higher than it. */
  const place = () => {
    const { above, height } = roomFor(field, el);
    for (const box of [list, none]) {
      if (above) box.dataset.side = 'top';
      else delete box.dataset.side;
      box.style.maxHeight = `min(12.5rem, ${height}px)`;
    }
  };
  // the box grows with the text, and a moment late where movement is reduced
  new ResizeObserver(() => {
    if (list.isConnected || none.isConnected) place();
  }).observe(el);
  const attached = () => el.dataset.attached === 'true';
  const blocked = () => !!$('.ui-comment-box__reason', el);
  const look = () => {
    const open = field.value || attached() || el.contains(focused(el));
    el.dataset.state = !open ? 'rest' : blocked() ? 'blocked' : 'open';
    send.disabled = !blocked() && !field.value.trim() && !attached();
  };
  const choose = (i: number) => {
    const put = putName(field.value, field.selectionStart, found[i]!.name);
    field.value = put.text;
    field.focus();
    field.setSelectionRange(put.caret, put.caret);
    close();
    look();
  };
  const sent = () => {
    if (!onSend || blocked() || (!field.value.trim() && !attached())) return;
    const text = field.value.trim();
    field.value = '';
    delete el.dataset.attached;
    close();
    look();
    onSend(text);
  };
  on(el, 'focusin', look);
  on(el, 'focusout', (e) => {
    /* Safari gives a pressed button no focus: folding now would take it from under the finger */
    if (!el.contains(e.relatedTarget)) $$('.ui-comment-box__foot :enabled:active', el)[0]?.focus();
    setTimeout(() => {
      if (el.contains(focused(el))) return;
      close();
      look();
    });
  });
  on(field, 'input', () => {
    const typed = askedName(field.value, field.selectionStart);
    if (typed !== null && !list.isConnected && !none.isConnected) place();
    found = typed === null ? [] : matching(names, typed);
    at = 0;
    draw();
    if (names.length && typed !== null && nobody(names, typed)) $('[aria-live]', el).append(none);
    else none.remove();
    look();
  });
  on(field, 'keydown', (e) => {
    if (e.isComposing) return;
    if (found.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      at = (at + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length;
      draw();
    } else if (found.length && (e.key === 'Enter' || e.key === 'Tab') && !e.ctrlKey) choose(at);
    else if ((found.length || none.isConnected) && e.key === 'Escape') {
      close();
      e.stopPropagation();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sent();
    else return;
    e.preventDefault();
  });
  on(send, 'click', sent);
  on(list, 'pointerdown', (e) => e.preventDefault());
  on(list, 'mousedown', (e) => e.preventDefault());
  on(list, 'click', (e) => {
    const o = e.target.closest('.ui-opt');
    if (o) choose(+o.dataset.i);
  });
}
