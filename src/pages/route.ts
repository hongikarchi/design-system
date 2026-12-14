/** Which page an address shows: /templates is the template viewer, /sitemap the map of the program's screens and
    /wireframes their wireframes (docs/SPEC.md, "Screens"), every other path the catalogue, which the program is on. */
export type PageName = 'catalog' | 'templates' | 'wireframes' | 'sitemap';

export function pageFor(pathname: string): PageName {
  if (/\/templates(\.html)?\/?$/.test(pathname)) return 'templates';
  if (/\/wireframes\/?$/.test(pathname)) return 'wireframes';
  if (/\/sitemap\/?$/.test(pathname)) return 'sitemap';
  return 'catalog';
}
