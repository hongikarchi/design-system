/* menu-start.ts: where a menu opened by its button takes the focus, for the plain menus and the React ones: at the
   chosen one of a menu of one choice, so Enter twice changes nothing; without one, and in a menu of ticks or of actions,
   at its first item, or its last where the Up arrow opened it. No DOM at import. */
export const menuStart = (panel: ParentNode, last = false): HTMLElement | undefined => {
  const items = [
    ...panel.querySelectorAll<HTMLElement>('[role^=menuitem]:not([hidden], :disabled)'),
  ];
  return (
    items.find((i) => i.matches('[role=menuitemradio][aria-checked=true]')) ??
    items.at(last ? -1 : 0)
  );
};
