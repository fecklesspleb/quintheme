// Generates js/data.js: valid-guess list (ENABLE, public domain, 5-letter words)
// and a precomputed, seeded, no-repeat daily schedule built from themes.json.
// Usage: node tools/build_data.mjs   (run from the repo root)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); // repo root (the folder holding index.html)
const enable = fs.readFileSync(path.join(root, 'tools/enable1.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const themesRaw = JSON.parse(fs.readFileSync(path.join(root, 'tools/themes.json'), 'utf8'));
const EXCLUDE_ANSWERS = new Set(['cough','tight','sweat','slips','thong','bases','light','power','sport','kicks','throw','catch','pitch','mince','spam','batch','macro','array','cache','data','app','input','print','click','files','byte','codec']);
// Words removed from the guess list so the game stays family friendly (not exhaustive).
const BLOCK_GUESSES = new Set(['bitch','whore','slut','slutty','cunts','dykes','fagot','fagots','nigga','paki','pussy','shits','titty','tosser','twats','wanks','whore','porno','pornos','rapes','raped','rapist']);
const ICONS = { 'Animals':'🐾','Food & Drink':'🍽️','Nature & Weather':'🌿','Space & Science':'🔭','Home & Objects':'🏠','Clothes & Fashion':'🧥','Music & Arts':'🎵','Sports & Games':'🏅','Places & Travel':'🧭','Body & Health':'🩺','Jobs & People':'💼','Colors & Gems':'💎','Tech & Money':'💡' };

const valid = [...new Set(enable.filter(w => /^[a-z]{5}$/.test(w) && !BLOCK_GUESSES.has(w)))].sort();
const validSet = new Set(valid);

// mulberry32 seeded PRNG: deterministic across machines
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(20261201);
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const themeNames = Object.keys(themesRaw);
const seen = new Set();
const pools = themeNames.map(name => {
  const words = [];
  for (const w of themesRaw[name].split(/\s+/).filter(Boolean)) {
    if (w.length !== 5 || !validSet.has(w) || EXCLUDE_ANSWERS.has(w) || seen.has(w)) continue;
    seen.add(w); words.push(w);
  }
  return shuffle(words);
});
const schedule = []; let last = -1;
while (pools.some(p => p.length)) {
  let order = shuffle(pools.map((p, i) => i).filter(i => pools[i].length));
  if (order.length > 1 && order[0] === last) { const k = 1 + Math.floor(rand() * (order.length - 1)); [order[0], order[k]] = [order[k], order[0]]; }
  for (const i of order) { schedule.push([pools[i].shift(), i]); last = i; }
}
const data = { epoch: '2026-12-01', themes: themeNames.map(n => ({ name: n, icon: ICONS[n] })), schedule, valid: valid.join(' ') };
const out = 'var QT_DATA = ' + JSON.stringify(data) + ';\nif (typeof module === "object" && module.exports) module.exports = QT_DATA;\n';
fs.writeFileSync(path.join(root, 'js/data.js'), out);
console.log('valid guesses:', valid.length, 'schedule days:', schedule.length, 'sha256', crypto.createHash('sha256').update(out).digest('hex').slice(0, 16));
console.log(themeNames.map((n, i) => n + ':' + schedule.filter(s => s[1] === i).length).join(', '));
