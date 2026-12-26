/* language-switcher.ts: the button shows the language that was picked, in its own word or as its code
   (data-label="code"). The menu is wired on its own (wireMenu, on the same element), and its ui-pick tells the page,
   which changes its words: the item holds data-lang */
import { $, on, type El } from '../../dom';

export function wireLanguageSwitcher(el: El): void {
  on(el, 'ui-pick', (e) => {
    const k = e.detail.dataset.lang,
      b = $('.ui-language-switcher__button', el),
      word = $('span', b);
    word.textContent = el.dataset.label === 'code' ? k.toUpperCase() : e.detail.textContent;
    b.setAttribute('aria-label', `언어 바꾸기, 지금 ${e.detail.textContent}`);
  });
}
