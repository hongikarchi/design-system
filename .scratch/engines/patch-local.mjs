// Throwaway (#783): the checks of behaviour, started once with another engine. Only on GitHub's machines.
import fs from 'node:fs';
const f = '.scratch/check/edge.ts';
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
const w = '.scratch/check/wait.ts';
fs.writeFileSync(w, fs.readFileSync(w, 'utf8').replace('LONGEST = 10_000', 'LONGEST = 3_000'));
const g = '.scratch/check/edge.ts';
fs.writeFileSync(g, fs.readFileSync(g, 'utf8').replace('  return browser;\n}\n\n', `  const ease = (page: any) => {
    page.addStyleTag = ({ content }: any) => page.evaluate((c: string) => { document.head.append(Object.assign(document.createElement('style'), { textContent: c })); }, content);
    const c = page.context(); c.newCDPSession = async () => ({ send: async () => ({}), on() {}, detach: async () => {} });
    return page;
  };
  const p1 = browser.newPage, c1 = browser.newContext;
  browser.newPage = async (o?: any) => ease(await p1(o));
  browser.newContext = async (o?: any) => { const c = await c1(o); const n = c.newPage.bind(c); c.newPage = async () => ease(await n()); return c; };
  return browser;
}

`));
