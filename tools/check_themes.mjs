import fs from 'node:fs';
const enable = new Set(fs.readFileSync('enable1.txt','utf8').split(/\r?\n/).filter(Boolean));
const themes = JSON.parse(fs.readFileSync('themes.json','utf8'));
const seen = new Map(); let total=0;
for (const [t,s] of Object.entries(themes)) {
  const ok=[], bad=[];
  for (const w of [...new Set(s.split(/\s+/).filter(Boolean))]) {
    if (w.length!==5) continue;
    if (!enable.has(w)) { bad.push(w); continue; }
    if (seen.has(w)) { bad.push(w+'(dup of '+seen.get(w)+')'); continue; }
    seen.set(w,t); ok.push(w);
  }
  total+=ok.length;
  console.log(t, ok.length, 'rejected:', bad.join(' '));
}
console.log('TOTAL', total);
