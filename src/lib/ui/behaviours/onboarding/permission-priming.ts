/* permission-priming.ts: allow has the page ask the phone or the browser, and says what was answered; later leaves it for
   another time */
import { $, on, type El } from '../../dom';

/** The system's question as a picture of it, which stands in the element (.ui-permission-priming__system): brings it, and
    gives what was pressed. It asks nobody, so nothing is on after it. */
export const drawnQuestion = (el: El): Promise<boolean> => {
  const sys = $('.ui-permission-priming__system', el);
  sys.hidden = false;
  $('[data-answer="yes"]', sys).focus();
  return new Promise((give) => {
    sys.onclick = (e) => {
      const b = (e.target as El).closest<El>('[data-answer]');
      if (!b) return;
      sys.hidden = true;
      el.focus();
      give(b.dataset.answer === 'yes');
    };
  });
};

export function wirePermissionPriming(
  el: El,
  {
    ask,
  }: {
    /** Asks the phone or the browser (`async () => (await Notification.requestPermission()) === 'granted'`), and says
        whether it is on now; a refusal says that it could not be turned on. Left out, the drawn question comes, and
        after its 허용 nothing is said to be on. */
    ask?: () => boolean | Promise<boolean>;
  } = {},
): void {
  const said = $('.ui-permission-priming__said', el),
    main = $('.ui-permission-priming__foot .ui-button', el);
  let t = 0,
    asking = false;
  const say = (text: string) => {
    el.dataset.answered = 'true';
    said.hidden = false;
    said.textContent = text;
    clearTimeout(t);
    t = window.setTimeout(() => {
      el.removeAttribute('data-answered');
      said.hidden = true;
    }, 2400);
  };
  on(main, 'click', async () => {
    if (asking) return;
    asking = true;
    try {
      const yes = await (ask ? ask() : drawnQuestion(el));
      if (!yes) say('꺼 두었습니다');
      else if (ask) say('켰습니다');
    } catch {
      say('켜지 못했습니다');
    }
    asking = false;
  });
  on($('[data-later]', el), 'click', () => say('설정에서 언제든 켤 수 있습니다'));
}
