/* The catalogue: a thin shell. It renders the regions and hands them to src/lib/catalog/catalog.ts, which fills and
   wires them from the registry (src/lib/catalog/registry.ts). Its stylesheets are listed in catalog.css. */
import { useEffect } from 'react';
import './catalog.css';
import '../lib/catalog/registry';
import { startCatalog } from '../lib/catalog/catalog';
import { setBrandDir } from '../lib/catalog/layout/sample';

document.documentElement.dataset.theme = 'default';
document.title = 'UI 시스템';

export default function Catalog() {
  useEffect(() => {
    /* the office's mark, served from public/images/brand/ */
    setBrandDir(import.meta.env.BASE_URL + 'images/brand/');
    startCatalog();
  }, []);
  /* views on the left, the canvas in the middle, the selected element's properties and the values on the right */
  return (
    <div className="app" id="app">
      <nav className="rail" id="rail" aria-label="보기"></nav>
      <aside className="side" id="side" aria-label="탐색"></aside>
      <header className="bar" id="bar"></header>
      <main className="canvas" id="canvas">
        <div className="sheet" id="sheet"></div>
        <div className="dict" id="dict" hidden></div>
      </main>
      <aside className="insp" id="insp" aria-label="속성" data-tour="inspector"></aside>
    </div>
  );
}
