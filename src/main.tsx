import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { tellDrawn } from './lib/program/shell';
import { sayUnsaved } from './lib/program/unsaved';
import { pageFor } from './pages/route';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

/* each page is loaded on its own, so only its stylesheets apply */
const pages = {
  catalog: () => import('./pages/Catalog'),
  templates: () => import('./pages/Templates'),
  wireframes: () => import('./pages/Wireframes'),
  sitemap: () => import('./pages/Sitemap'),
  screens: () => import('./pages/Screens'),
};
/* after the page, so that its effects have run */
function Told() {
  useEffect(() => {
    sayUnsaved();
    tellDrawn();
  }, []);
  return null;
}
const load = pages[pageFor(location.pathname)]();
void load.then(({ default: Page }) => {
  createRoot(root).render(
    <StrictMode>
      <Page />
      <Told />
    </StrictMode>,
  );
});
