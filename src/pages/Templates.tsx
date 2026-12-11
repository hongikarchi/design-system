/* The template viewer: a thin shell over src/pages/template-viewer.ts. Its stylesheets are listed in templates.css. */
import { useEffect } from 'react';
import './templates.css';
import { startViewer } from './template-viewer';

document.documentElement.dataset.theme = 'document';
document.title = '템플릿';

export default function Templates() {
  useEffect(() => {
    startViewer();
  }, []);
  return (
    <>
      <main className="tv" id="tv"></main>
      <div className="tv-open" id="open" hidden></div>
    </>
  );
}
