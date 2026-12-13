/** Which page an address shows: /templates is the template viewer, /wireframes the program's wireframes, /app the
    program's screens (docs/SPEC.md, "Screens"), /sitemap the map of those screens, every other path the catalogue. */
export type PageName = 'catalog' | 'templates' | 'wireframes' | 'app' | 'sitemap';

export function pageFor(pathname: string): PageName {
  if (/\/templates(\.html)?\/?$/.test(pathname)) return 'templates';
  if (/\/wireframes\/?$/.test(pathname)) return 'wireframes';
  if (/\/app(\/.*)?$/.test(pathname)) return 'app';
  if (/\/sitemap\/?$/.test(pathname)) return 'sitemap';
  return 'catalog';
}
