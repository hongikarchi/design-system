/* measure.js: what a compared page tells of itself (docs/SPEC.md, "화면 비교"). A page has an origin of its own, so the
   program's page cannot read into it: the server writes this file into every page it serves for the comparison
   (server/src/pages.rs), and it answers there. Plain JavaScript that imports nothing, since a browser runs it as it is;
   its types are in measure.d.ts. */

/** Every element under the body, in order. `root` is the address the project's files were opened at: a style names a
    picture by its whole address, which is another one before and after the write also when the picture is the same. */
export function snapshotOf(doc, root = '') {
  const shots = [];
  const walk = (el, path) => {
    const style = doc.defaultView.getComputedStyle(el);
    const kept = {};
    for (let i = 0; i < style.length; i += 1) {
      const name = style.item(i);
      // a custom property is the means, not the look: what it comes to shows in the others
      if (!name.startsWith('--')) kept[name] = style.getPropertyValue(name).replaceAll(root, '');
    }
    const r = el.getBoundingClientRect();
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .trim()
      .slice(0, 24);
    shots.push({
      path,
      text: own,
      box: [r.x, r.y, r.width, r.height].map(Math.round),
      style: kept,
    });
    [...el.children].forEach((child, i) =>
      walk(child, `${path}/${child.tagName.toLowerCase()}[${i}]`),
    );
  };
  walk(doc.body, 'body');
  return shots;
}

/** Answers the program's page, at one of the addresses `screens`, when it asks with the `root` of `snapshotOf`: 'here' at
    once, then what the page is once its fonts are there, or null when it cannot be read. A page that is not `there` says
    'gone'. */
export function answer(screens, there) {
  const program = window.parent;
  document.currentScript.remove();
  window.addEventListener('message', ({ source, origin, data }) => {
    if (source !== program || !screens.includes(origin)) return;
    const say = (what) => program.postMessage(what, origin);
    say(there ? 'here' : 'gone');
    if (!there) return;
    document.fonts.ready
      .then(() => ({
        title: document.title,
        height: document.documentElement.scrollHeight,
        shots: snapshotOf(document, data),
      }))
      .then(say)
      .catch(() => say(null));
  });
}
