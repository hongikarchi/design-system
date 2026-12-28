/* dependency-map.ts: a press on a thing keeps its whole chain, before and after, and pales the rest; a second press gives
   the map back. The links are read from the lines, which name both their ends. Tab enters the map once and the arrows go
   from one thing to the next, by where they stand */
import { chainOf, mapStep } from '../../dependency';
import { $$, on, type El } from '../../dom';

export function wireDependencyMap(el: El): void {
  const nodes = $$('.ui-dependency-map__node', el);
  const lines = $$('[data-from][data-to]', el);
  const links = lines.map((l) => ({ from: l.dataset.from!, to: l.dataset.to! }));
  const look = (x: El, on: boolean, chain: boolean) => {
    if (chain) x.dataset.chain = on ? 'in' : 'out';
    else delete x.dataset.chain;
  };
  const enter = (node?: El) => nodes.forEach((n) => (n.tabIndex = n === node ? 0 : -1));
  const nodeOf = (e: Event) => (e.target as El).closest('.ui-dependency-map__node') as El | null;
  enter(nodes.find((n) => n.getAttribute('aria-pressed') === 'true') ?? nodes[0]);
  on(el, 'focusin', (e) => {
    const node = nodeOf(e);
    if (node) enter(node);
  });
  on(el, 'keydown', (e) => {
    const node = nodeOf(e);
    if (!node || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const places = new Map(
      nodes.map((n) => [n.dataset.id!, { col: n.offsetLeft, row: n.offsetTop }]),
    );
    const to = mapStep(places, node.dataset.id!, e.key);
    if (to === undefined) return;
    e.preventDefault();
    nodes.find((n) => n.dataset.id === to)!.focus();
  });
  on(el, 'click', (e) => {
    const node = nodeOf(e);
    if (!node) return;
    enter(node); // Safari gives a pressed button no focus
    const chosen = node.getAttribute('aria-pressed') !== 'true';
    const chain = chainOf(links, node.dataset.id!);
    for (const n of nodes) {
      n.setAttribute('aria-pressed', String(chosen && n === node));
      look(n, chain.has(n.dataset.id!), chosen);
    }
    for (const l of lines) look(l, chain.has(l.dataset.from!) && chain.has(l.dataset.to!), chosen);
  });
}
