// lab.mjs: a page with all parts in one engine, for trying by hand.  const { page, put, end } = await lab('firefox', { width })
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, firefox, webkit } from 'playwright'; import { pageOf } from './page.mjs';
let made; export async function lab(engine, { width = 1440, height = 844, touch = false, look = '', scale = 1 } = {}) {
  const { js, css } = (made ??= await pageOf());
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0];
    if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><html lang="ko" data-theme="${look}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/a.css"><body><div id="app" style="padding:16px"></div><script type="module" src="/a.js"></script>`);
    if (u === '/a.js') return r.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }).end(js);
    if (u === '/a.css') return r.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }).end(css);
    const f = path.join('public', u); fs.existsSync(f) ? r.writeHead(200).end(fs.readFileSync(f)) : r.writeHead(404).end(); });
  await new Promise((d) => srv.listen(0, '127.0.0.1', d));
  const b = await { chrome: chromium, firefox, webkit }[engine].launch();
  const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, deviceScaleFactor: scale, ...(engine === 'firefox' ? {} : { isMobile: touch }) });
  const page = await c.newPage(); page.on('pageerror', (e) => console.log(engine, 'ERROR', e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/`); await page.waitForFunction('window.ready', null, { timeout: 15000 });
  const put = (id, changed = {}, react) => page.evaluate(([id, ch, r]) => { const app = document.querySelector('#app'); unmountReact(); app.innerHTML = ''; if (r !== undefined && r !== null) mountReact(app, id, r); else { const it = UI.items.get(id); app.innerHTML = it.render({ ...UI.defaults(it), ...ch }); UI.init(app); } return document.fonts.ready.then(() => app.innerHTML.length); }, [id, changed, react]);
  return { page, put, end: async () => { await b.close(); srv.close(); } };
}
