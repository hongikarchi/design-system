/* collaborator-avatars.ts: the +N circle opens the list of the people who did not fit */
import { $, on, type El } from '../../dom';
import { float } from '../../float';

export function wireCollaboratorAvatars(el: El): void {
  const b = $('.ui-collaborator-avatars__more', el),
    panel = $('.ui-collaborator-avatars__list', el);
  if (!b || !panel) return;
  const f = float(b, panel);
  on(b, 'click', f.toggle);
}
