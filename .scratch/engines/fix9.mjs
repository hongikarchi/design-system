import fs from 'node:fs'; const f = '.github/workflows/engines.yml'; let s = fs.readFileSync(f, 'utf8'); s = s.slice(0, s.indexOf('  probe:\n')); fs.writeFileSync(f, s);
