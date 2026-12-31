import fs from 'node:fs'; const f = 'src/lib/ui/topics/list-views.css'; let s = fs.readFileSync(f, 'utf8');
const a = '    min-height: max-content; /* down to its last card, where the row is shorter */', b = '    min-height: max-content;\n';
if (s.split(a).length !== 2 || s.split(b).length !== 2) throw 1;
s = s.replace(a, '    /* down to its last card, where the row is shorter: Firefox takes min-height: max-content for the row\'s height */\n    height: max-content;\n    min-height: 100%;').replace(b, '    height: max-content;\n    min-height: 100%;\n'); fs.writeFileSync(f, s);
