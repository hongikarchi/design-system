/* dependency-map.ts: a press on a thing keeps its whole chain, before and after, and pales the rest; a second press gives
   the map back. The links are read from the lines, which name both their ends */
import { chainOf } from '../../dependency';
import { $$, on, type El } from '../../dom';

export function wireDependencyMap(el: El): void {
  const nodes = $$('.ui-dependency-map__node', el);
  const lines = $$('[data-from][data-to]', el);
  const links = lines.map((l) => ({ from: l.dataset.from!, to: l.dataset.to! }));
  const look = (x: El, on: boolean, chain: boolean) => {
    if (chain) x.dataset.chain = on ? 'in' : 'out';
    else delete x.dataset.chain;
  };
  on(el, 'click', (e) => {
    const node = e.target.closest('.ui-dependency-map__node') as El | null;
    if (!node) return;
    const chosen = node.getAttribute('aria-pressed') !== 'true';
    const chain = chainOf(links, node.dataset.id!);
    for (const n of nodes) {
      n.setAttribute('aria-pressed', String(chosen && n === node));
      look(n, chain.has(n.dataset.id!), chosen);
    }
    for (const l of lines) look(l, chain.has(l.dataset.from!) && chain.has(l.dataset.to!), chosen);
  });
}
