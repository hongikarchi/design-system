/* mention.ts: naming someone after an `@` in a text, for the comment box of the registry and of React. No DOM. */
import type { ReactNode } from 'react';

/** One who can be named. */
export interface CommentName {
  /** Told apart by this when two have one name. */
  id?: string;
  name: string;
  /** Beside the name, quiet: what they do. */
  note?: ReactNode;
  /** The face's content; by default the name's first letter. */
  avatar?: ReactNode;
}

const ASKED = /(?:^|[\s(])@([^\s@]*)$/;

/** What is typed after the `@` the caret stands behind, '' just after it; null when no name is being asked for. An
    `@` inside a word (a mail address) asks for nobody. */
export function askedName(text: string, caret: number): string | null {
  return ASKED.exec(text.slice(0, caret))?.[1] ?? null;
}

/** Those whose name holds what was typed, the ones that begin with it first. */
export function matching<T extends { name: string }>(names: T[], typed: string): T[] {
  const q = typed.toLowerCase();
  const held = names.filter((n) => n.name.toLowerCase().includes(q));
  const begins = (n: T) => n.name.toLowerCase().startsWith(q);
  return [...held.filter(begins), ...held.filter((n) => !begins(n))];
}

/* the letters of a syllable, as they are typed one after another: 과 is ㄱㅗㅏ, 값 is ㄱㅏㅂㅅ */
const FIRST = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWEL = 'ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ'.split(
  ' ',
);
const LAST =
  ' ㄱ ㄲ ㄱㅅ ㄴ ㄴㅈ ㄴㅎ ㄷ ㄹ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅁ ㅂ ㅂㅅ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(
    ' ',
  );
const letters = (text: string) =>
  text.toLowerCase().replace(/[가-힣]/g, (c) => {
    const n = c.charCodeAt(0) - 0xac00;
    return FIRST[Math.floor(n / 588)]! + VOWEL[Math.floor((n % 588) / 28)]! + LAST[n % 28]!;
  });

/** Whether what was typed after the `@` names nobody, and typing on will not change it. Not while a syllable is half
    made (`기` on the way to `김`), nor after a whole name, where the sentence goes on (`@김설계님`, and `@김설곈` on
    the way to it). */
export function nobody(names: { name: string }[], typed: string): boolean {
  const q = letters(typed);
  return !names.some((n) => {
    const name = letters(n.name);
    return (
      name.includes(q) ||
      typed.toLowerCase().startsWith(n.name.toLowerCase()) ||
      (q.startsWith(name) && q.length === name.length + 1)
    );
  });
}

/** The text with the name put where it was asked for, and where the caret then stands: after the name and a space. */
export function putName(
  text: string,
  caret: number,
  name: string,
): { text: string; caret: number } {
  const from = caret - (askedName(text, caret)?.length ?? 0);
  const after = text.slice(caret).replace(/^ /, '');
  return { text: `${text.slice(0, from)}${name} ${after}`, caret: from + name.length + 1 };
}
