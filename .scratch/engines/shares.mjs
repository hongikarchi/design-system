import fs from 'node:fs';
const p = '.github/workflows/engines.yml';
let s = fs.readFileSync(p, 'utf8').replace(/concurrency:\n[\s\S]*?\njobs/, 'jobs');
const a = s.indexOf('        share:\n'), b = s.indexOf('    runs-on');
const g = `overlays.ts open-lists.ts
overlays-touch.ts lanes-radios.ts found-and-waiting.ts figures.ts
overlays-keyboard.ts
banner-list.ts
dense-tables.ts long-words.ts file-upload.ts asked-once.ts
plain-page.ts
in-place.ts panels.ts edges-look.ts phone-wide.ts
panels-unasked.ts bento.ts device-parts.ts device-screens.ts
touch-targets.ts touch-fields.ts touch-look.ts
app-drive.ts frame-sticky.ts single-column-height.ts
check.ts:--app:--topic:sys:ui:--size:1920x1080 forced-colors.ts`.split('\n');
s = s.slice(0, a) + '        share:\n' + g.map((x) => `          - ${x}\n`).join('') + s.slice(b);
fs.writeFileSync(p, s);
