import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { pageFor } from './pages/route';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

/* each page is loaded on its own, so only its stylesheets apply */
const pages = {
  catalog: () => import('./pages/Catalog'),
  templates: () => import('./pages/Templates'),
  wireframes: () => import('./pages/Wireframes'),
  app: () => import('./pages/App'),
  sitemap: () => import('./pages/Sitemap'),
};
const load = pages[pageFor(location.pathname)]();
void load.then(({ default: Page }) => {
  createRoot(root).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
});
