/* invite-field.ts: Enter, a comma or a space turns what was typed into a chip; Backspace on an
   empty input takes the last chip away; a pasted list is split; a wrong address stays in the
   input with the reason under the field. While the page sends, the addresses stay */
import { $, $$, esc, on, type El } from '../../dom';
import { icon } from '../../icons';

/** One address in the field, with the cross that takes it out. */
export const mailChip = (a: string, off?: boolean) =>
  `<span class="ui-chip" data-type="input" data-value="${esc(a)}">${esc(a)}<button type="button" class="ui-chip__remove" aria-label="${esc(a)} 빼기"${off ? ' disabled' : ''}>${icon('close', 's')}</button></span>`;

export function wireInviteField(
  el: El,
  {
    onInvite,
  }: {
    /** Called with the addresses: the page sends the invitations. When it returns a promise, the addresses stay until it
        is kept, and only then are the invitations said to be sent; refused, they stay to be sent again. When it returns
        nothing the addresses go at once, and what became of them is the page's to say. Left out, nothing is sent and
        the addresses stay. */
    onInvite?: (mails: string[]) => unknown;
  } = {},
): void {
  const box = $('.ui-invite-field__box', el),
    input = $('.ui-invite-field__input', el),
    help = $('.ui-help', el),
    send = $('.ui-invite-field__send', el);
  if (input.disabled) return;
  const hint = 'Enter로 더합니다';
  const chips = () => $$('.ui-chip', box);
  let sending = false;
  const tell = (text: string, error?: boolean) => {
    help.textContent = text;
    if (error) help.dataset.tone = 'error';
    else delete help.dataset.tone;
    el.dataset.state = error ? 'error' : 'default';
    if (error) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };
  const sync = () => {
    const n = chips().length;
    send.disabled = !n || sending;
    send.textContent = n ? `${n}명 초대` : '초대';
  };
  const add = (raw: string) => {
    const left: string[] = [];
    let why = '';
    raw
      .split(/[\s,;]+/)
      .filter(Boolean)
      .forEach((a: string) => {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(a)) {
          left.push(a);
          why = '메일 주소가 아닙니다';
        } else if (chips().some((c) => c.dataset.value === a.toLowerCase()))
          why = why || '이미 넣은 주소입니다';
        else input.insertAdjacentHTML('beforebegin', mailChip(a.toLowerCase()));
      });
    input.value = left.join(' ');
    tell(why || hint, !!why);
    sync();
    box.scrollTop = box.scrollHeight;
    return !why;
  };
  on(input, 'keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      add(input.value);
    } else if (e.key === 'Backspace' && !input.value) {
      const last = chips().pop();
      if (last) {
        last.remove();
        tell(hint);
        sync();
      }
    }
  });
  on(input, 'paste', (e) => {
    const text = (e.clipboardData || (window as any).clipboardData).getData('text');
    if (!/[\s,;]/.test(text.trim())) return;
    e.preventDefault();
    add(input.value + ' ' + text);
  });
  on(input, 'input', () => {
    if (el.dataset.state === 'error') tell(hint);
  });
  on(input, 'blur', () => {
    if (input.value.trim()) add(input.value);
  });
  on(box, 'click', (e) => {
    const x = e.target.closest('.ui-chip__remove');
    if (x) {
      x.closest('.ui-chip').remove();
      tell(hint);
      sync();
    }
    if (x || e.target === box) input.focus();
  });
  on(send, 'click', async () => {
    const sent = chips();
    if (!onInvite || !sent.length) return;
    input.focus();
    const answer = onInvite(sent.map((c) => c.dataset.value!)),
      waits = typeof (answer as PromiseLike<unknown> | undefined)?.then === 'function';
    try {
      if (waits) {
        sending = true;
        tell('초대를 보내는 중');
        sync();
        await answer;
      }
      sent.forEach((c) => c.remove());
      tell(waits ? '초대를 보냈습니다' : hint);
    } catch {
      tell('초대를 보내지 못했습니다');
      help.dataset.tone = 'error';
    }
    sending = false;
    sync();
  });
  if (el.dataset.state !== 'error') sync();
}
