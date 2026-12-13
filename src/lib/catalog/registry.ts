/* registry.ts: everything the catalogue shows, registered in the catalogue's order: the browser build's modules (the UI
   and drawing systems with their topics, the layout runtime, the templates; src/lib/browser.ts, which also puts UI and
   Layout on window), the layout catalogue topics, and the three role registries of src/tokens/tokens.ts in the order
   ui, drawing, layout (nothing reads them while the modules load). src/pages/Catalog.tsx imports it, and
   scripts/export-catalog.ts bundles it to write catalog.json, markup.json and components.json. */
import { UI } from '../ui/ui';
import { drawing, layout, ui } from '../../tokens/tokens';
import '../browser';
import './layout';

UI.tokens(ui);
UI.tokens(drawing);
UI.tokens(layout);
