// The page: every item of the UI system as plain markup (with its behaviours), and every React sample its tests draw.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const ids = fs.readdirSync('src/components').filter((d) => !d.startsWith('layout-'));
const entry = `
import './src/pages/catalog.css';
import { UI } from './src/lib/catalog/registry.ui';
import { mountReact } from 'rec';
${ids.map((id) => `import 'mark:${id}';\n${fs.readdirSync('src/components/' + id).filter((f) => f.endsWith('.test.tsx')).map((f) => `import './src/components/${id}/${f}';`).join('')}`).join('\n')}
window.UI = UI; window.mountReact = mountReact; window.ready = true;
`;
export async function pageOf() {
  const out = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'tsx' },
    bundle: true, format: 'esm', write: false, outdir: ROOT, jsx: 'automatic', logLevel: 'error',
    external: ['/fonts/*', '/images/*'], loader: { '.png': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.BASE_URL': '"/"', 'import.meta.env': '{}' },
    plugins: [{ name: 'x', setup(b) {
      b.onResolve({ filter: /registry\.ui$/ }, () => ({ path: 'reg', namespace: 'v' }));
      b.onLoad({ filter: /^reg$/, namespace: 'v' }, () => ({ resolveDir: ROOT, contents: `import './src/lib/ui/topics'; export { UI } from './src/lib/ui/ui';` }));
      b.onLoad({ filter: /\.test\.tsx$/ }, (a) => ({ loader: 'tsx', contents: fs.readFileSync(a.path, 'utf8').replace(/import\.meta\.glob(<string>)?/g, '(() => ({}))') }));
      b.onResolve({ filter: /^mark:/ }, (a) => ({ path: a.path.slice(5), namespace: 'mark' }));
      b.onLoad({ filter: /.*/, namespace: 'mark' }, (a) => ({ resolveDir: ROOT, contents: `import { mark } from 'rec'; mark(${JSON.stringify(a.path)});` }));
      b.onResolve({ filter: /^vitest$/ }, () => ({ path: 'vt', namespace: 'v' }));
      b.onLoad({ filter: /^vt$/, namespace: 'v' }, () => ({ contents: `
        const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : any, apply: () => any });
        export const expect = any, vi = any, beforeEach = () => {}, afterEach = () => {}, beforeAll = () => {}, afterAll = () => {};
        export const test = (n, f) => { try { const r = f(); r?.catch?.(() => {}); } catch (e) { (window.testErrors ??= []).push(n + ': ' + e.message); } };
        test.each = (cs) => (n, f) => cs.forEach((c) => test(n, () => f(...[].concat(c))));
        export const it = test, describe = (n, f) => f();` }));
      b.onResolve({ filter: /^react-dom\/server$/ }, (a) => a.namespace === 'v' ? undefined : ({ path: 'srv', namespace: 'v' }));
      b.onLoad({ filter: /^srv$/, namespace: 'v' }, () => ({ resolveDir: ROOT, contents: `
        import { renderToStaticMarkup as r } from './node_modules/react-dom/server.browser.js'; import { rec } from 'rec';
        export const renderToStaticMarkup = (el) => { const h = r(el); rec(el, h); return h; }; export const renderToString = renderToStaticMarkup;` }));
      b.onResolve({ filter: /^rec$/ }, () => ({ path: 'rec', namespace: 'v' }));
      b.onLoad({ filter: /^rec$/, namespace: 'v' }, () => ({ resolveDir: ROOT, loader: 'tsx', contents: `
        import { createRoot } from 'react-dom/client'; import { flushSync } from 'react-dom'; import { cloneElement, useState, isValidElement } from 'react';
        let id = ''; const seen = new Set(); window.REACT = {};
        export const mark = (x) => { id = x; REACT[id] = []; };
        export const rec = (el, h) => { if (h && isValidElement(el) && !seen.has(id + h)) { seen.add(id + h); REACT[id].push(el); } };
        // a screen that takes a close, as a product does
        function Live({ el }) { const [open, setOpen] = useState(el.props.open);
          return typeof el.type === 'string' || el.props.open === undefined ? el : cloneElement(el, { open, onClose: () => setOpen(false) }); }
        let root;
        export const mountReact = (app, id, i) => { root?.unmount(); root = createRoot(app); flushSync(() => root.render(<Live el={REACT[id][i]} />)); };
        window.unmountReact = () => { root?.unmount(); root = undefined; };` }));
      b.onResolve({ filter: /\?raw$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.slice(0, -4)), namespace: 'raw' }));
      b.onLoad({ filter: /.*/, namespace: 'raw' }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8'), loader: 'text' }));
    } }],
  });
  const get = (e) => out.outputFiles.find((f) => f.path.endsWith(e)).text;
  return { js: get('.js'), css: get('.css') };
}
