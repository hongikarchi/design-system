// A long check in parts, for a run over several machines (`PARTS` in plan.ts): `--part 2/3` does the second of three
// parts of what the check does without it. A part leaves out by place alone, so together the parts do all of it once.
const at = process.argv.indexOf('--part');
const [, part, of] = /^(\d+)\/(\d+)$/.exec(at < 0 ? '1/1' : (process.argv[at + 1] ?? '')) ?? [];
const [i, n] = [Number(part), Number(of)];
if (!(i >= 1 && i <= n)) throw new Error('--part: which one of how many, as in 2/3');

/** Those of the list that are this part's. The list has to be the same in every part: none that `mine` has cut. */
export const mine = <T>(list: readonly T[]): T[] => list.filter((_, k) => k % n === i - 1);
/** What is done once and is in no list is the last part's: the first has the most of every list. */
export const lastPart = i === n;
/** Whether the piece with this number, from 1 on, is this part's. */
export const piece = (k: number): boolean => (k - 1) % n === i - 1;
