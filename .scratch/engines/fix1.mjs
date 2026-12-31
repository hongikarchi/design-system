import fs from 'node:fs'; const f = 'src/lib/ui/topics/navigation.css'; let s = fs.readFileSync(f, 'utf8');
const r = (a, b) => { if (s.split(a).length !== 2) throw new Error(a); s = s.replace(a, b); };
r('   a browser without calc-size() keeps it as wide as the row at most. */', '   a browser without calc-size() (Firefox) keeps it whole, and one longer than 10rem leaves room for a button beside it. */');
r(`.ui-back-navigation[data-type='arrow-label'] {
  padding: 0 var(--space-3) 0 var(--space-2);
}
@supports (min-width: calc-size(min-content, size)) {
  .ui-back-navigation[data-type='arrow-label'] {
    flex-shrink: 1;
    min-width: calc-size(min-content, min(size, 10rem));
  }`, `.ui-back-navigation[data-type='arrow-label'] {
  max-width: min(100%, max(10rem, 100% - 4.5rem));
  padding: 0 var(--space-3) 0 var(--space-2);
}
/* fit-content: of min-content and max-content Safari takes the whole name, not 10rem of it */
@supports (min-width: calc-size(fit-content, size)) {
  .ui-back-navigation[data-type='arrow-label'] {
    flex-shrink: 1;
    min-width: calc-size(fit-content, min(size, 10rem));
    max-width: 100%;
  }`);
fs.writeFileSync(f, s);
