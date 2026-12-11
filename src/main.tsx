import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { pageFor } from './pages/route';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

/* each page is loaded on its own, so only its stylesheets apply */
const load =
  pageFor(location.pathname) === 'templates'
    ? import('./pages/Templates')
    : import('./pages/Catalog');
void load.then(({ default: Page }) => {
  createRoot(root).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
});
