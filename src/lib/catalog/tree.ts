/* tree.ts: the tree at the left: which rows are shown and open, how many parts each says, and its keys. chrome.ts writes
   its rows; catalog.ts answers the presses on them and writes the count of the values' row. */
import { UI, type El } from '../ui/ui';
import { ownGroup, treeMove } from '../ui/tree-keys';

const { $, $$, on } = UI;
const byId = (id: string) => document.getElementById(id) as El;

/** The tree in `side`: `state` is what the page shows, `kept` the parts the switch in the bar keeps. */
export const pageTree = (
  side: El,
  state: { topic: string; q: string; used: boolean; screen: string | null },
  kept: () => Set<string>,
) => {
  /* the tree's rows say their place among the siblings shown (a row's group is beside it and is made its own, and a
     screen reader is not left to count), and one shown row stays the Tab stop when a close, a search or the used-only filter
     hides the one that was: the current row, else the first */
  const treePlaces = () => {
    const tree = byId('tree');
    if (!tree) return;
    const rows = $$('button.tree__row', tree);
    rows.forEach(ownGroup);
    // hidden on its own way up to its list (a filtered row), not merely inside a closed branch
    const filtered = (r: El, list: El) => {
      for (let x: El | null = r; x && x !== list; x = x.parentElement) if (x.hidden) return true;
      return false;
    };
    const lists = new Map<El, El[]>();
    rows.forEach((r) => {
      const list = (r.parentElement!.closest('[role=group]') ?? tree) as El;
      if (filtered(r, list)) return;
      lists.set(list, [...(lists.get(list) ?? []), r]);
    });
    lists.forEach((sib) =>
      sib.forEach((r, i) => {
        r.setAttribute('aria-setsize', String(sib.length));
        r.setAttribute('aria-posinset', String(i + 1));
      }),
    );
    const shown = rows.filter((r) => !r.closest('[hidden]'));
    if (!shown.some((r) => r.tabIndex === 0)) {
      const to = shown.find((r) => r.hasAttribute('aria-current')) ?? shown[0];
      rows.forEach((x) => {
        x.tabIndex = x === to ? 0 : -1;
      });
    }
  };

  /* the rows for what the page shows now; `ids` are the cards shown */
  const showTree = (searching: boolean, ids: string[]) => {
    // a tree row's count is shown as digits and read with its words (UI.countWords)
    $$('.tree__row[data-topic]', side).forEach((r) => {
      const t = UI.topics.find((x) => x.id === r.dataset.topic),
        n = $('i', r);
      if (t && n)
        n.innerHTML = UI.countWords(
          state.used ? t.items.filter((i) => kept().has(i.id)).length : t.items.length,
        );
    });
    // a system row counts the parts of its topics, in use or all
    $$('.tree__sys[data-sys-toggle]', side).forEach((r) => {
      const items = UI.topics
          .filter((t) => (t.system || 'ui') === r.dataset.sysToggle)
          .flatMap((t) => t.items),
        n = $('i', r);
      if (n)
        n.innerHTML = UI.countWords(
          state.used ? items.filter((i) => kept().has(i.id)).length : items.length,
        );
    });
    const allN = $('.tree__row[data-topic="all"] > i', side);
    if (allN) allN.innerHTML = UI.countWords(state.used ? kept().size : UI.items.size);
    $$('.tree__g', side).forEach((g) => {
      const n = $('.tree__head > i', g),
        topicsIn = $$('.tree__node', g);
      if (n)
        n.innerHTML = UI.countWords(
          state.used
            ? topicsIn.filter((t) => $$('[data-leaf]', t).some((l) => kept().has(l.dataset.leaf!)))
                .length
            : topicsIn.length,
        );
    });

    /* the tree follows: the current topic is marked and open, a search leaves only what matches */
    const keep = new Set(ids);
    $$('.tree__node', side).forEach((n) => {
      const row = $('.tree__row', n),
        kids = $('.tree__kids', n);
      let any = false;
      $$('[data-leaf]', n).forEach((l) => {
        l.hidden =
          (searching && !keep.has(l.dataset.leaf!)) || (state.used && !kept().has(l.dataset.leaf!));
        if (!l.hidden) any = true;
      });
      n.hidden = (searching || state.used) && !any;
      const openNow = searching ? any : n.dataset.node === state.topic || n.dataset.open === 'true';
      kids.hidden = !openNow;
      row.setAttribute('aria-expanded', String(openNow));
    });
    $$('.tree__g', side).forEach((g) => {
      const any = !!$('.tree__node:not([hidden])', g),
        openNow = searching ? any : g.dataset.open === 'true';
      g.hidden = (searching || state.used) && !any;
      $('.tree__in', g).hidden = !openNow;
      $('.tree__head', g).setAttribute('aria-expanded', String(openNow));
    });
    $$('.tree__s[data-open]', side).forEach((s) => {
      const any = !!$('.tree__g:not([hidden])', s),
        openNow = searching ? any : s.dataset.open === 'true';
      s.hidden = (searching || state.used) && !any;
      $('.tree__sin', s).hidden = !openNow;
      $('[data-sys-toggle]', s).setAttribute('aria-expanded', String(openNow));
    });
    $$('.tree__row[data-topic], .tree__row[data-view]', side).forEach((r) =>
      !searching && !state.screen && (r.dataset.topic || r.dataset.view) === state.topic
        ? r.setAttribute('aria-current', 'true')
        : r.removeAttribute('aria-current'),
    );
    treePlaces();
  };
  /* open the system, group and topic that hold a topic (or an element's topic), nothing else */
  const openPath = (id: string) => {
    if (/^(sys|grp):/.test(id)) {
      const [, sid, gid] = id.split(':'),
        s = $(`.tree__s[data-system="${sid}"]`, side);
      if (s) s.dataset.open = 'true';
      const g = gid && s && $(`.tree__g[data-group="${gid}"]`, s);
      if (g) g.dataset.open = 'true';
      return;
    }
    const it = UI.items.get(id),
      node = $(`.tree__node[data-node="${it ? it.topic : id}"]`, side);
    if (!node) return;
    if (it) node.dataset.open = 'true';
    const g = node.closest<HTMLElement>('.tree__g'),
      s = node.closest<HTMLElement>('.tree__s');
    if (g) g.dataset.open = 'true';
    if (s) s.dataset.open = 'true';
  };

  /* the tree from the keyboard, by the shared keys of a tree (tree-keys.ts): up and down, home and end, right opens or
     goes in, left closes or goes up (levels: a system 1, its groups 2, their topics 3, a topic's elements 4; the top
     rows 1), a letter goes to the next row whose name starts with it. Opening and closing is the chevron's: the
     row's box keeps data-open and apply() draws it; the current topic stays open, so left then goes up instead. */
  const wireTreeKeys = (apply: () => void) =>
    on(side, 'keydown', (e) => {
      const row = e.target.closest('.tree__row');
      const tree = byId('tree');
      if (!row || !tree || !tree.contains(row) || e.defaultPrevented) return;
      const rows = $$('button.tree__row', tree).filter((r) => !r.closest('[hidden]'));
      const move = treeMove(e, row, rows, (r) => $('.tree__n, span', r)?.textContent ?? '');
      if (!move) return;
      e.preventDefault();
      const focus = (r: El | undefined) => {
        if (!r) return;
        rows.forEach((x) => {
          x.tabIndex = x === r ? 0 : -1;
        });
        r.focus();
      };
      if (!move.toggle) return focus(move.to);
      // the row keyed is the Tab stop, so a close that hides the old one leaves one
      focus(row);
      const box = row.closest('.tree__node, .tree__g, .tree__s[data-open]') as El;
      const was = row.getAttribute('aria-expanded');
      // while searching every branch with a match is open whatever was saved: keys do not change what was saved
      if (!state.q) {
        box.dataset.open = String(was !== 'true');
        apply();
      }
      // a branch apply() keeps open (the current topic, a search) does not close: left goes up to the row above it
      if (e.key === 'ArrowLeft' && row.getAttribute('aria-expanded') === was) {
        const lvl = Number(row.getAttribute('aria-level'));
        const shown = $$('button.tree__row', tree).filter((r) => !r.closest('[hidden]'));
        focus(
          shown
            .slice(0, shown.indexOf(row))
            .reverse()
            .find((r) => Number(r.getAttribute('aria-level')) < lvl),
        );
      }
    });

  return { showTree, openPath, wireTreeKeys };
};
