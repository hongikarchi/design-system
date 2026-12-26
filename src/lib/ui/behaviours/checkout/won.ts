/* won.ts: a price as the shop's parts write it: 12,000원 */
export const won = (n: unknown): string => Number(n).toLocaleString('ko-KR') + '원';
