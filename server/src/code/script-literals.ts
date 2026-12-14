import { LOOK_ATTRIBUTES, markupOf } from './markup.ts';
import { nameOf, parentsOf, unwrapped, walk, type Node } from './script.ts';
import { numberOf, outcomes, textOf } from './script-text.ts';
import { stylesOf, type Style } from './styles.ts';

/* The colours and type sizes a script holds outside every style: what it draws with, its named colours, the SVG and
   the stylesheets it writes as text. Nothing there says "this is a colour", so a text counts by its form and by the
   name it stands under; `#add` may be an address and `#1234` a number. */

/** Names that something in them is a colour. */
const COLOR_NAME = /colou?r|fill|stroke|background|^bg|palette|tint|shade/i;
/** Names under which a text that looks like a colour is an address, a key or something to compare with. */
const NOT_COLOR_NAME =
  /^(querySelector(All)?|closest|matches|getElementById|\$\$?|jQuery|locator|waitForSelector|click|fillIn|hash|href|xlinkHref|id|selector|anchor|url|src|key|sha|commit|toBe|toEqual|toStrictEqual|toContain|toMatch|equal|strictEqual|deepEqual|includes|indexOf|startsWith|endsWith|split|replace|replaceAll|test|match)$/;
const SIZE_NAME = /^font[-_]?size$/i;
/** No one reads text smaller than this: the number is in a drawing's own units. */
export const SMALLEST = 5;

export function scriptLiterals(program: Node, source: string): Style[] {
  const styles: Style[] = [];
  const parents = parentsOf(program);
  const { places: sizeArguments, defaults } = sizeParameters(program, source, parents);
  const pieces = new Set<Node>();

  const size = (node: Node): void => {
    for (const one of outcomes(node)) {
      const text = one.type === 'StringLiteral' ? (one.value as string) : '';
      const n = numberOf(one) ?? (/^\s*\d[\d.]*\s*$/.test(text) ? Number(text) : null);
      if (n !== null && n >= SMALLEST)
        styles.push({ property: 'font-size', value: `${n}px`, at: one.start });
      else if (text) styles.push({ property: 'font-size', value: text, at: one.start + 1 });
    }
  };

  for (const one of defaults) size(one);

  walk(program, (node) => {
    if (node.type === 'CallExpression') {
      const taken = sizeArguments.get(nameOf(node.callee) ?? '');
      (node.arguments as Node[]).forEach((one, i) => taken?.has(i) && size(one));
      return;
    }
    if (node.type === 'NumericLiteral') {
      const raw = source.slice(node.start, node.end);
      if (!/^0x[\da-f]{6}$/i.test(raw)) {
        if (SIZE_NAME.test(namesOf(node, parents)[0] ?? '')) size(node);
      } else if (namesOf(node, parents).some((name) => COLOR_NAME.test(name)))
        styles.push({ property: 'color', value: '#' + raw.slice(2), at: node.start });
      return;
    }
    if (pieces.has(node)) return;
    const text = textOf(node, source);
    if (!text) return;
    for (const piece of text.pieces) if (piece !== node) pieces.add(piece);
    // the strings of a sum are read with it; a string on its own may be a colour or a size
    const whole = node.type === 'BinaryExpression' ? null : text.text.slice(1, -1);
    const names = whole === null ? [] : namesOf(node, parents);
    if (whole !== null && isKey(node, parents)) return;
    if (whole !== null && looksLikeColor(whole, names))
      styles.push({ property: 'color', value: whole, at: text.at + 1 });
    else if (whole !== null && SIZE_NAME.test(names[0] ?? '')) size(node);
    else if (whole !== null && names[0] === 'font')
      styles.push({ property: 'font', value: whole, at: text.at + 1 });
    else written(text.text, text.at);
  });
  return styles;

  /** What a text holds that a script writes: SVG's attributes, a stylesheet. */
  function written(text: string, at: number): void {
    if (text.includes('<'))
      for (const piece of markupOf(text)) {
        if (piece.kind === 'attribute') {
          const value = pixels(piece.text, piece.scaled);
          if (value !== null)
            styles.push({
              property: LOOK_ATTRIBUTES[piece.name]!,
              value,
              at: at + piece.at,
            });
        } else if (piece.kind === 'sheet') sheet(piece.text, at + piece.at);
      }
    else if (/\{[^{}]*[\w-]+\s*:[^{}]+\}/.test(text)) sheet(text, at);
  }
  function sheet(text: string, at: number): void {
    for (const style of stylesOf(text)) styles.push({ ...style, at: at + style.at });
  }
}

/** An attribute's value with its unit: a bare type size is pixels, unless the drawing has units of its own (null). */
export function pixels(text: string, scaled: boolean): string | null {
  if (!/^\s*[\d.]+\s*$/.test(text)) return text;
  return scaled || Number(text) < SMALLEST ? null : `${text.trim()}px`;
}

function looksLikeColor(text: string, names: string[]): boolean {
  if (NOT_COLOR_NAME.test(names[0] ?? '')) return false;
  const named = names.some((name) => COLOR_NAME.test(name));
  const digits = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(text)?.[1];
  if (digits) {
    if (named || digits.length === 6) return true;
    if (digits.length === 8) return !/^\d+$/.test(digits);
    // `#add`, `#face` are words, `#1234` is a number; `#fff` and `#1a2` are neither
    if (/^[a-f]+$/i.test(digits)) return /^(.)\1+$/i.test(digits);
    return digits.length === 3;
  }
  if (/^(rgb|hsl)a?\([^()]*\)$/i.test(text)) return true;
  if (/^[a-z]+$/i.test(text)) return named;
  return /^[a-z-]*gradient\(/i.test(text) || /\b(solid|dashed|dotted)\s+[#rh]/i.test(text);
}

/** Whether a text is an object's key, an index, or one side of a comparison. */
function isKey(node: Node, parents: Map<Node, Node>): boolean {
  const parent = parents.get(node);
  if (!parent) return false;
  if (/^Object(Property|Method)$/.test(parent.type)) return parent.key === node;
  if (/^(Optional)?MemberExpression$|^SwitchCase$/.test(parent.type)) return true;
  return parent.type === 'BinaryExpression' && /^([=!]==?|in|[<>]=?)$/.test(`${parent.operator}`);
}

/** The names a value stands under, the nearest first: its key or its variable, what it is an argument of, and the
    names of the objects and lists around it. */
function namesOf(node: Node, parents: Map<Node, Node>): string[] {
  const names: string[] = [];
  const add = (name: string | undefined): void => void (name && names.push(name));
  for (let child = node, at = parents.get(node); at; child = at, at = parents.get(at)) {
    if (at.type === 'ObjectProperty') add(nameOf(at.key));
    else if (/^(AssignmentPattern|AssignmentExpression)$/.test(at.type)) {
      add(nameOf(at.left));
      break;
    } else if (/^(VariableDeclarator|ClassProperty)$/.test(at.type)) {
      add(nameOf(at.id ?? at.key));
      break;
    } else if (at.type === 'JSXAttribute') {
      add(nameOf(at.name));
      break;
    } else if (/^(CallExpression|NewExpression)$/.test(at.type)) {
      // `attr('fill', …)` and its like name what they set first
      const [first] = at.arguments as Node[];
      if (first?.type === 'StringLiteral' && first !== child) add(first.value as string);
      add(nameOf(at.callee));
      break;
    } else if (
      !/^((Array|Object|Conditional|Logical|Unary|TS\w+|Parenthesized)Expression|TemplateLiteral|JSXExpressionContainer)$/.test(
        at.type,
      )
    )
      break;
  }
  return names;
}

/** The functions of a script that set type in a size they are given: by name, the places of that argument, and the
    sizes it has when none is given. A size handed on to such a function is one too. */
function sizeParameters(
  program: Node,
  source: string,
  parents: Map<Node, Node>,
): { places: Map<string, Set<number>>; defaults: Node[] } {
  const found = new Map<string, Set<number>>();
  const defaults: Node[] = [];
  const calls: Node[] = [];
  let grew = false;
  /** Marks the parameter an expression is, if it is one. */
  const mark = (given: Node): void => {
    const used = unwrapped(given);
    if (used.type !== 'Identifier') return;
    for (let at = parents.get(used); at; at = parents.get(at)) {
      if (!/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(at.type))
        continue;
      const index = (at.params as Node[]).findIndex(
        (one) => nameOf(one.type === 'AssignmentPattern' ? one.left : one) === used.name,
      );
      if (index < 0) continue;
      const around = parents.get(at);
      const name = nameOf(at.id) ?? (around?.type === 'VariableDeclarator' && nameOf(around.id));
      if (!name) return;
      const places = found.get(name) ?? new Set();
      found.set(name, places);
      if (places.has(index)) return;
      places.add(index);
      const parameter = (at.params as Node[])[index]!;
      if (parameter.type === 'AssignmentPattern') defaults.push(parameter.right as Node);
      grew = true;
      return;
    }
  };
  walk(program, (node) => {
    if (node.type === 'CallExpression') calls.push(node);
    else if (node.type === 'ObjectProperty') {
      if (SIZE_NAME.test(nameOf(node.key) ?? '')) mark(node.value as Node);
    } else if (/^(TemplateLiteral|BinaryExpression)$/.test(node.type)) {
      const text = textOf(node, source);
      for (const hole of text?.holes ?? []) {
        const before = text!.text.slice(0, hole.start - text!.at);
        if (/font-size\s*[=:]\s*["']?[\s]*$/i.test(before)) mark(hole);
      }
    }
  });
  do {
    grew = false;
    for (const call of calls) {
      const places = found.get(nameOf(call.callee) ?? '');
      for (const i of [...(places ?? [])]) {
        const given = (call.arguments as Node[])[i];
        if (given) mark(given);
      }
    }
  } while (grew);
  return { places: found, defaults };
}
