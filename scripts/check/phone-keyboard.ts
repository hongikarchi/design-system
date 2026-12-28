// A phone's keyboard, played: a computer's browser has none. Text for the page of a check: a visualViewport (`view`)
// whose numbers and events the check gives, as a phone's keyboard changes them. How it comes up is the check's own `see`.
export const KEYBOARD = `
const view = Object.assign(new EventTarget(), { width: innerWidth, height: innerHeight, offsetTop: 0, scale: 1 });
Object.defineProperty(window, 'visualViewport', { value: view });
// as an iPhone has it where the page does not scroll: moving what is seen takes from innerHeight, and is told as a scroll
const high = innerHeight;
Object.defineProperty(window, 'innerHeight', { get: () => high - view.offsetTop });
// and rects count from the edge of what is seen there, while what is fixed counts from the window's (issue #445)
window.glass = false;
const pan = () => (glass ? view.offsetTop : 0);
const { getBoundingClientRect } = Element.prototype;
Element.prototype.getBoundingClientRect = function () {
  const { x, y, width, height } = getBoundingClientRect.call(this);
  return new DOMRect(x, y - pan(), width, height);
};
`;
