// Throwaway (#783): the checks of behaviour, started once with another engine. Only on GitHub's machines.
import fs from 'node:fs';
const f = 'scripts/check/edge.ts';
let s = fs.readFileSync(f, 'utf8');
s = s.replace("import { chromium, errors,", "import { firefox, webkit, errors,");
const at = s.indexOf('async function installed(');
const end = s.indexOf('/** With DESIGN_SYSTEM_SLOW');
s = s.slice(0, at) + `async function installed(timeout: number, _a: string[], _b: string[]): Promise<Browser> {
  const ff = process.env.ENGINE === 'firefox';
  const browser = await (ff ? firefox : webkit).launch({ timeout });
  const fit = (o: any) => { if (ff && o) { o = { ...o }; delete o.isMobile; } return o; };
  const np = browser.newPage.bind(browser), nc = browser.newContext.bind(browser);
  browser.newPage = (o?: any) => np(fit(o));
  browser.newContext = (o?: any) => nc(fit(o));
  return browser;
}

` + s.slice(end);
fs.writeFileSync(f, s);
const w = 'scripts/check/wait.ts';
fs.writeFileSync(w, fs.readFileSync(w, 'utf8').replace('LONGEST = 10_000', 'LONGEST = 3_000'));
