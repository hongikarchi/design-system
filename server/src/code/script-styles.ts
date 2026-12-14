import { markupOf } from './markup.ts';
import { nameOf, unwrapped, walk, type Node } from './script.ts';
import { numberOf, outcomes, textOf } from './script-text.ts';
import { stylesOf, type Style } from './styles.ts';

/* The declarations a script makes: in style objects, in the `style` of an element, and in the style attributes of
   the HTML it writes as text. */

/** Keys that only a style object has: an object with one is a style object wherever it stands. `color`, `padding`
    or `gap` alone are not such keys, since a chart's or a model's settings have them too. */
const ONLY_STYLE =
  /^(font(Size|Family|Weight|Style)|lineHeight|letterSpacing|text(Align|Decoration|Transform|Overflow)|background(Color|Image|Size)?|border(Top|Right|Bottom|Left|Radius|Color|Width|Style)\w*|boxShadow|alignItems|justifyContent|flexDirection|flexWrap|gridTemplate\w*|whiteSpace|zIndex|(margin|padding)(Top|Right|Bottom|Left|Inline|Block)\w*|(max|min)(Width|Height)|pointerEvents|userSelect|boxSizing)$/;
const STYLE_NAME = /^style$|Style$/;

const cssName = (key: string): string =>
  key.startsWith('--') ? key : key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const scriptName = (key: string): string =>
  key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

export function scriptStyles(program: Node, source: string): Style[] {
  const styles: Style[] = [];
  const objects = styleObjects(program);
  /** The pieces of joined texts, read with the whole and not again on their own. */
  const pieces = new Set<Node>();

  /** Every literal an expression may come to, each as a value of the property. */
  const values = (property: string, given: Node): void => {
    for (const node of outcomes(given)) {
      const number = numberOf(node);
      if (number !== null) {
        // a bare number is a length in pixels where the property takes one
        if (/^(font-size$|margin|padding|.*gap$)/.test(property))
          styles.push({ property, value: `${number}px`, at: node.start });
        continue;
      }
      const text = textOf(node, source);
      if (text) styles.push({ property, value: text.text, at: text.at });
    }
  };
  const declarations = (text: string, at: number): void => {
    for (const style of stylesOf(text)) styles.push({ ...style, at: at + style.at });
  };
  /** An expression that is a style attribute's whole text. */
  const attribute = (node: Node): void => {
    const text = textOf(unwrapped(node), source);
    if (text) declarations(text.text, text.at);
  };

  /** What an expression puts into a style attribute, after the text before it: a value where a property waits for
      one (`color: ${on ? 'red' : 'tan'}`), declarations anywhere else. Its numbers get their unit outside it. */
  const filled = (node: Node, before: string): void => {
    const property = /(?:^|;)[\s\uE000]*([\w-]+)\s*:[^;]*$/.exec(before)?.[1];
    for (const one of outcomes(node)) {
      if (numberOf(one) !== null) continue;
      if (property) values(property.toLowerCase(), one);
      else attribute(one);
    }
  };

  walk(program, (node) => {
    if (node.type === 'ObjectExpression') {
      if (!objects.has(node)) return;
      for (const entry of node.properties as Node[]) {
        const key =
          entry.type === 'ObjectProperty' && !entry.computed ? nameOf(entry.key) : undefined;
        if (key) values(cssName(key), entry.value as Node);
      }
    } else if (node.type === 'AssignmentExpression') {
      const left = node.left as Node;
      const key = nameOf(left);
      if (!key || left.type !== 'MemberExpression') return;
      if (key === 'cssText' || key === 'style') attribute(node.right as Node);
      else if (nameOf(left.object) === 'style') values(cssName(key), node.right as Node);
    } else if (node.type === 'JSXAttribute') {
      if (nameOf(node.name) === 'style' && node.value) attribute(node.value as Node);
    } else if (node.type === 'CallExpression') {
      const [name, value] = node.arguments as Node[];
      if (name?.type !== 'StringLiteral' || !value) return;
      const called = nameOf(node.callee);
      if (called === 'setAttribute' && name.value === 'style') attribute(value);
      else if (called === 'setProperty') values((name.value as string).toLowerCase(), value);
    } else if (!pieces.has(node)) {
      const text = textOf(node, source);
      if (!text) return;
      for (const piece of text.pieces) pieces.add(piece);
      if (!/style\s*=/i.test(text.text)) return;
      for (const piece of markupOf(text.text)) {
        if (piece.kind !== 'style') continue;
        declarations(piece.text, text.at + piece.at);
        for (const hole of text.holes) {
          const at = hole.start - text.at - piece.at;
          if (at >= 0 && at < piece.text.length) filled(hole, piece.text.slice(0, at));
        }
      }
    }
  });
  return styles;
}

/** The style objects of a script: what `style` is given, followed to where the file declares it, and every object
    with a key only style objects have. */
function styleObjects(program: Node): Set<Node> {
  const declared = new Map<string, Node[]>();
  const given: Node[] = [];
  const found = new Set<Node>();
  walk(program, (node) => {
    if (node.type === 'VariableDeclarator' && node.init) {
      const id = node.id as Node;
      const init = node.init as Node;
      const name = nameOf(id);
      if (name) declared.set(name, [...(declared.get(name) ?? []), init]);
      if (id.typeAnnotation && namesStyleType(id.typeAnnotation as Node)) given.push(init);
    } else if (/^TS(As|Satisfies)Expression$/.test(node.type)) {
      if (namesStyleType(node.typeAnnotation as Node)) given.push(node.expression as Node);
    } else if (node.type === 'JSXAttribute') {
      const value = node.value as Node | null;
      if (value?.type === 'JSXExpressionContainer' && STYLE_NAME.test(nameOf(node.name) ?? ''))
        given.push(value.expression as Node);
    } else if (node.type === 'ObjectProperty') {
      if (!node.computed && STYLE_NAME.test(nameOf(node.key) ?? '')) given.push(node.value as Node);
    } else if (node.type === 'CallExpression') {
      const [target, ...rest] = node.arguments as Node[];
      if (nameOf(node.callee) === 'assign' && nameOf(target) === 'style') given.push(...rest);
    } else if (node.type === 'ObjectExpression') {
      const keys = (node.properties as Node[]).map((one) => (one.computed ? '' : nameOf(one.key)));
      if (keys.some((key) => key && ONLY_STYLE.test(scriptName(key)))) found.add(node);
    }
  });

  const entries = (node: Node): Node[] => node.properties as Node[];
  const seen = new Set<Node>();
  for (let next = given.pop(); next; next = given.pop()) {
    const node = unwrapped(next);
    if (seen.has(node)) continue;
    seen.add(node);
    if (node.type === 'ObjectExpression') {
      found.add(node);
      for (const entry of entries(node)) {
        if (entry.type === 'SpreadElement') given.push(entry.argument as Node);
        // styles gathered by name: `{ card: { … }, title: { … } }`
        else if ((entry.value as Node | undefined)?.type === 'ObjectExpression')
          given.push(entry.value as Node);
      }
    } else if (node.type === 'Identifier') given.push(...(declared.get(node.name as string) ?? []));
    else if (/^(Optional)?MemberExpression$/.test(node.type)) {
      const name = nameOf(node);
      for (const init of declared.get(nameOf(node.object) ?? '') ?? []) {
        const object = unwrapped(init);
        if (object.type !== 'ObjectExpression') continue;
        for (const entry of entries(object))
          if (entry.value && (name === undefined || nameOf(entry.key) === name))
            given.push(entry.value as Node);
      }
    } else if (node.type === 'ConditionalExpression')
      given.push(node.consequent as Node, node.alternate as Node);
    else if (node.type === 'LogicalExpression') given.push(node.left as Node, node.right as Node);
    else if (node.type === 'ArrayExpression')
      given.push(...(node.elements as (Node | null)[]).filter((one) => one !== null));
  }
  return found;
}

function namesStyleType(type: Node): boolean {
  let names = false;
  walk(type, (node) => {
    if (node.type === 'Identifier' && node.name === 'CSSProperties') names = true;
  });
  return names;
}
