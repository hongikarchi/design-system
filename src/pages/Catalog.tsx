/* The catalogue and the program on it (ADR-008): a thin shell. It renders the regions and hands them to
   src/lib/catalog/catalog.ts, which fills and wires them from the registry (src/lib/catalog/registry.ts), and shows
   the change dialog the catalogue asks for when a project is open. Its stylesheets are listed in catalog.css, imported
   last: the dialog's components import some of the same files, and the catalogue's order has to win. */
import { useEffect, useState } from 'react';
import CatalogChange from './CatalogChange';
import './catalog.css';
import '../lib/catalog/registry';
import { startCatalog } from '../lib/catalog/catalog';
import type { ChangeRequest } from '../lib/catalog/project-view';
import { setBrandDir } from '../lib/catalog/layout/sample';

document.documentElement.dataset.theme = 'default';
document.title = 'UI 시스템';

export default function Catalog() {
  const [asked, ask] = useState<{
    request: ChangeRequest;
    answer: (write: boolean) => void;
  } | null>(null);
  useEffect(() => {
    /* the office's mark, served from public/images/brand/ */
    setBrandDir(import.meta.env.BASE_URL + 'images/brand/');
    startCatalog({
      change: (request) => new Promise((answer) => ask({ request, answer })),
    });
  }, []);
  /* views on the left, the canvas in the middle, the selected element's properties and the values on the right */
  return (
    <>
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
      {asked && (
        <CatalogChange
          request={asked.request}
          onAnswer={(write) => {
            ask(null);
            asked.answer(write);
          }}
        />
      )}
    </>
  );
}
