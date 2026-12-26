/* worn-values.ts: the values of an open project on the page. */
import type { Value } from '../program/api';

/* An open project's values are worn by what shows the project: the samples of the cards, the preview at the right,
   the large view, and whatever a sample puts elsewhere on the page. The program around them keeps its own, so that no
   project can make it unreadable (docs/SPEC.md, "The frame"). */
const WORN = ':where(.cell__stage, .insp__view, .big__view, .is-worn)';

/** What dresses those places; `theme` says which theme is shown, '' for the light one. */
export const wornValues = (theme: () => string) => {
  const worn = document.createElement('style');
  document.head.append(worn);
  /* what the catalogue's own stylesheets declare on the root, under a theme: a value that is worked out from another
     has to be said again where the other one changes */
  const declared = new Map<string, [string, string][]>();
  const declaredIn = (id: string): [string, string][] => {
    const known = declared.get(id);
    if (known) return known;
    const found: [string, string][] = [];
    const wanted = id ? `:root[data-theme="${id}"]` : ':root';
    for (const sheet of document.styleSheets)
      for (const rule of sheet.cssRules)
        if (
          rule instanceof CSSStyleRule &&
          rule.selectorText.split(',').some((one) => one.trim() === wanted)
        )
          for (const name of rule.style)
            if (name.startsWith('--')) found.push([name, rule.style.getPropertyValue(name)]);
    declared.set(id, found);
    return found;
  };
  let changes = 0;
  const wear = (values: Value[], edits: [string, string][]) => {
    /* the program's dark switch asks for the project's dark values; a project that has none stays as it is, whole */
    const id = theme() && values.some((v) => v.themes[theme()]) ? theme() : '';
    const all = new Map([...declaredIn(''), ...(id ? declaredIn(id) : [])]);
    for (const v of values) all.set(v.name, v.themes[id]?.value ?? v.value ?? '');
    for (const [css, text] of edits) all.set(css, text);
    /* set one by one, so that a text that is no value is left out and cannot reach past its own */
    const { style } = document.createElement('i');
    all.forEach((text, css) => style.setProperty(css, text));
    const text = `${WORN} {
      ${style.cssText}
      color-scheme: ${id === 'dark' ? 'dark' : 'light'};
      color: var(--color-ink);
      font-family: var(--font-sans);
      font-size: var(--type-body);
      letter-spacing: var(--type-tracking);
    }`;
    /* dressing anew costs the whole page's styles: not for the same values */
    if (text === worn.textContent) return;
    worn.textContent = text;
    document.documentElement.dataset.roles = String((changes += 1));
  };
  const undress = () => {
    if (!worn.textContent) return;
    worn.textContent = '';
    document.documentElement.dataset.roles = String((changes += 1));
  };

  return { wear, undress };
};
