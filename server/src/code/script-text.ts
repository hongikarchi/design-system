import { HOLE } from './literals.ts';
import { unwrapped, type Node } from './script.ts';

/* What an expression of a script writes, as far as its text says. */

/** The expressions one may come to: each side of a condition, else itself. */
export function outcomes(given: Node): Node[] {
  const node = unwrapped(given);
  if (node.type === 'ConditionalExpression')
    return [...outcomes(node.consequent as Node), ...outcomes(node.alternate as Node)];
  if (node.type === 'LogicalExpression')
    return [...outcomes(node.left as Node), ...outcomes(node.right as Node)];
  return [node];
}

/** The number a literal is, or null. */
export function numberOf(node: Node): number | null {
  if (node.type === 'NumericLiteral') return node.value as number;
  if (node.type !== 'UnaryExpression' || node.operator !== '-') return null;
  const of = numberOf(node.argument as Node);
  return of === null ? null : -of;
}

/** The text a string, a template or a sum of them writes, with holes for what only the running code knows and every
    character at its place in the file; null for anything else. */
export function textOf(
  whole: Node,
  source: string,
): { text: string; at: number; pieces: Node[]; holes: Node[] } | null {
  const parts: [from: number, to: number][] = [];
  const pieces: Node[] = [];
  const holes: Node[] = [];
  const left = [whole];
  for (let node = left.pop(); node; node = left.pop()) {
    node = unwrapped(node);
    if (node.type === 'StringLiteral') parts.push([node.start + 1, node.end - 1]);
    else if (node.type === 'TemplateLiteral') {
      parts.push(...(node.quasis as Node[]).map((q): [number, number] => [q.start, q.end]));
      holes.push(...(node.expressions as Node[]));
    } else if (node.type === 'BinaryExpression' && node.operator === '+')
      left.push(node.right as Node, node.left as Node);
    else {
      holes.push(node);
      continue;
    }
    pieces.push(node);
  }
  if (!parts.length) return null;
  const begin = whole.start;
  let at = begin;
  let text = '';
  const between = (to: number): void => {
    const code = source.slice(at, to);
    // two strings side by side have nothing between them; anything else there is a value
    const nothing = /^\s*(["'`]\s*\+\s*)?["'`]?\s*$/.test(code);
    text += code.replace(/[^\r\n]/g, nothing ? ' ' : HOLE);
  };
  for (const [from, to] of parts) {
    between(from);
    text += source
      .slice(from, to)
      .replace(/\\[^\r\n]/g, (escape) => (/["'`/]/.test(escape) ? ` ${escape[1]}` : '  '))
      .replace(/\\(?=[\r\n])/g, ' ');
    at = to;
  }
  between(whole.end);
  return { text, at: begin, pieces, holes };
}
