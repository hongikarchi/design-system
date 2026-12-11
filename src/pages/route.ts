/** Which page an address shows: /templates is the template viewer, every other path the catalogue. */
export type PageName = 'catalog' | 'templates';

export function pageFor(pathname: string): PageName {
  return /\/templates(\.html)?\/?$/.test(pathname) ? 'templates' : 'catalog';
}
