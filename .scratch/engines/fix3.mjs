import fs from 'node:fs'; const ed = (f, a, b) => { let s = fs.readFileSync(f, 'utf8'); if (s.split(a).length !== 2) throw new Error(a); fs.writeFileSync(f, s.replace(a, b)); };
ed('src/lib/ui/topics/indicators.css', 'stroke-dasharray: calc(var(--_at) * 1.0004) 100;', 'stroke-dasharray: calc(var(--_at) * 1.0004px) 100; /* px: Firefox takes no calc() of a bare number here */');
const f = 'src/lib/ui/above-keyboard.ts';
ed(f, "  const end = () => {\n    view.removeEventListener('resize', moved);", `  /* by Tab: Safari brings only the line in a field into sight, and Firefox nothing of one that is seen in part. Chrome has
     done it already */
  const reached = (e: KeyboardEvent) => {
    if (e.key === 'Tab') document.activeElement?.scrollIntoView({ block: 'nearest' });
  };
  const end = () => {
    view.removeEventListener('resize', moved);`);
ed(f, "    box.removeEventListener('input', grown);", "    box.removeEventListener('input', grown);\n    box.removeEventListener('keyup', reached);");
ed(f, "  box.addEventListener('input', grown);", "  box.addEventListener('input', grown);\n  box.addEventListener('keyup', reached);");
