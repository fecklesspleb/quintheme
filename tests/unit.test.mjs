import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const here = path.dirname(new URL(import.meta.url).pathname);
const siteDir = path.join(here, '..');
const L = require('../js/logic.js');
const D = require('../js/data.js');
const C = 'correct', P = 'present', A = 'absent';

test('evaluate: all correct / all absent', () => {
  assert.deepEqual(L.evaluate('tiger', 'tiger'), [C, C, C, C, C]);
  assert.deepEqual(L.evaluate('crumb', 'tiger'), [A, P, A, A, A]); // only R is in TIGER
});
test('evaluate: duplicate letter in guess, one in answer (SPEED vs ABIDE)', () => {
  assert.deepEqual(L.evaluate('speed', 'abide'), [A, A, P, A, P]);
});
test('evaluate: duplicate in both, mixed exact + misplaced (LLAMA vs ALLEY)', () => {
  assert.deepEqual(L.evaluate('llama', 'alley'), [P, C, P, A, A]);
});
test('evaluate: exact match claims the letter before a misplaced copy (EERIE vs THERE)', () => {
  // answer THERE has two E. E4 is exact and claims one; E0 takes the second; E1 gets none.
  assert.deepEqual(L.evaluate('eerie', 'there'), [P, A, P, A, C]);
});
test('evaluate: extra copies of a letter are absent once answer count is used (GEESE vs ELDER)', () => {
  // answer e l d e r has 2 e. guess g e e s e: e1 present, e2 present, e4 absent
  assert.deepEqual(L.evaluate('geese', 'elder'), [A, P, P, A, A]);
});
test('evaluate: repeated M and A in guess against single M and A in answer (MAMMA vs AMBER)', () => {
  assert.deepEqual(L.evaluate('mamma', 'amber'), [P, P, A, A, A]);
});
test('evaluate: matches an independent count-based reference on 20000 random pairs', () => {
  const words = D.schedule.map(s => s[0]);
  const valid = D.valid.split(' ');
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  function ref(g, a) {
    const out = Array(5).fill(A);
    for (const ch of new Set(g)) {
      const idxG = [...g].map((c, i) => c === ch ? i : -1).filter(i => i >= 0);
      const greens = idxG.filter(i => a[i] === ch);
      greens.forEach(i => out[i] = C);
      const ansTotal = [...a].filter(c => c === ch).length;
      let yellowsAllowed = ansTotal - greens.length;
      for (const i of idxG.filter(i => a[i] !== ch)) { if (yellowsAllowed > 0) { out[i] = P; yellowsAllowed--; } }
    }
    return out;
  }
  for (let n = 0; n < 20000; n++) {
    const a = words[Math.floor(rnd() * words.length)], g = valid[Math.floor(rnd() * valid.length)];
    assert.deepEqual(L.evaluate(g, a), ref(g, a), g + ' vs ' + a);
  }
});
test('keyStates: best state wins (correct > present > absent) across guesses with duplicates', () => {
  const st = L.keyStates(['speed', 'abide'], 'abide');
  assert.equal(st.e, C); assert.equal(st.d, C); assert.equal(st.s, A); assert.equal(st.a, C);
  const st2 = L.keyStates(['eerie'], 'there'); // e: present at 0, absent at 1, correct at 4
  assert.equal(st2.e, C);
});

test('puzzle number: epoch day is #1 and increments daily', () => {
  assert.equal(L.puzzleNumber('2026-12-01', D.epoch), 1);
  assert.equal(L.puzzleNumber('2026-12-02', D.epoch), 2);
  assert.equal(L.puzzleNumber('2027-12-01', D.epoch), 366);
});
test('America/New_York day boundary: midnight ET (EST, UTC-5) flips the puzzle', () => {
  assert.equal(L.nyDateString(new Date('2026-12-02T04:59:59Z')), '2026-12-01');
  assert.equal(L.nyDateString(new Date('2026-12-02T05:00:00Z')), '2026-12-02');
  assert.equal(L.pickPuzzle(D, L.nyDateString(new Date('2026-12-02T04:59:59Z'))).number, 1);
  assert.equal(L.pickPuzzle(D, L.nyDateString(new Date('2026-12-02T05:00:00Z'))).number, 2);
});
test('America/New_York day boundary around DST (EDT, UTC-4) in 2027', () => {
  // DST starts 2027-03-14 02:00 local. Summer: midnight ET = 04:00Z.
  assert.equal(L.nyDateString(new Date('2027-07-01T03:59:59Z')), '2027-06-30');
  assert.equal(L.nyDateString(new Date('2027-07-01T04:00:00Z')), '2027-07-01');
  assert.equal(L.nyDateString(new Date('2027-03-14T04:59:59Z')), '2027-03-13');
  assert.equal(L.nyDateString(new Date('2027-03-14T05:00:00Z')), '2027-03-14');
  // puzzle numbers stay consecutive across the change
  const nums = ['2027-03-13', '2027-03-14', '2027-03-15'].map(d => L.puzzleNumber(d, D.epoch));
  assert.deepEqual(nums, [nums[0], nums[0] + 1, nums[0] + 2]);
});
test('same instant, different viewer time zones: same NY date (uses fixed zone, not local)', () => {
  const orig = process.env.TZ;
  for (const tz of ['Asia/Tokyo', 'Pacific/Honolulu', 'UTC']) {
    process.env.TZ = tz;
    assert.equal(L.nyDateString(new Date('2026-12-05T12:00:00Z')), '2026-12-05');
  }
  process.env.TZ = orig;
});
test('secondsUntilNYMidnight: 1 second before midnight ET', () => {
  assert.equal(L.secondsUntilNYMidnight(new Date('2026-12-02T04:59:59Z')), 1);
  assert.equal(L.secondsUntilNYMidnight(new Date('2026-12-02T05:00:00Z')), 86400);
});

test('schedule: at least 365 days precomputed, all unique, valid 5-letter words in the guess list', () => {
  assert.ok(D.schedule.length >= 365, 'length ' + D.schedule.length);
  const valid = new Set(D.valid.split(' '));
  const words = D.schedule.map(s => s[0]);
  assert.equal(new Set(words).size, words.length, 'duplicate answers in schedule');
  for (const w of words) { assert.match(w, /^[a-z]{5}$/); assert.ok(valid.has(w), w + ' not in valid list'); }
  for (const s of D.schedule) assert.ok(D.themes[s[1]], 'theme index');
});
test('schedule: no same theme on consecutive days for the first 365 days', () => {
  for (let i = 1; i < 365; i++) assert.notEqual(D.schedule[i][1], D.schedule[i - 1][1], 'day ' + (i + 1));
});
test('pickPuzzle: deterministic, covers 365 consecutive days with 365 distinct words', () => {
  const seen = new Set();
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
    const a = L.pickPuzzle(D, date), b = L.pickPuzzle(D, date);
    assert.deepEqual(a, b); assert.equal(a.number, i + 1); seen.add(a.word);
  }
  assert.equal(seen.size, 365);
});
test('pickPuzzle: before launch shows #1; after the schedule ends it wraps', () => {
  assert.equal(L.pickPuzzle(D, '2026-11-28').number, 1);
  const n = D.schedule.length;
  const d = new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
  const p = L.pickPuzzle(D, d);
  assert.equal(p.number, n + 1); assert.equal(p.word, D.schedule[0][0]);
});
test('valid-guess list: only a-z 5-letter words, and contains common words', () => {
  const v = D.valid.split(' ');
  assert.ok(v.length > 8000);
  for (const w of v) assert.match(w, /^[a-z]{5}$/);
  for (const w of ['tiger', 'bread', 'house', 'speed', 'llama']) assert.ok(v.includes(w), w);
});

test('shareText: puzzle number, theme, score, rows, URL; no answer letters leaked', () => {
  const t = L.shareText({ number: 12, theme: 'Animals', icon: '🐾', guesses: ['llama', 'alley'], answer: 'alley', won: true });
  const lines = t.split('\n');
  assert.equal(lines[0], 'Quintheme #12 🐾 Animals 2/6');
  assert.equal(lines[2], '🟨🟩🟨⬛⬛');
  assert.equal(lines[3], '🟩🟩🟩🟩🟩');
  assert.equal(lines[lines.length - 1], 'https://fecklesspleb.github.io/quintheme/');
  assert.ok(!/alley/i.test(t));
});
test('shareText: loss shows X/6; color-blind uses blue/orange squares', () => {
  const g = ['crumb', 'crumb', 'crumb', 'crumb', 'crumb', 'crumb'];
  const t = L.shareText({ number: 3, theme: 'Food & Drink', icon: '🍽️', guesses: g, answer: 'bread', won: false, colorblind: true });
  assert.match(t.split('\n')[0], /X\/6$/);
  assert.equal(t.split('\n').filter(l => /^[🟦🟧⬛]{5}$/u.test(l)).length, 6);
  assert.ok(!t.includes('🟩') && !t.includes('🟨'));
});

test('stats: wins, distribution, streak across consecutive days, reset on a missed day or loss', () => {
  let s = L.newStats();
  s = L.recordResult(s, 1, true, 3); s = L.recordResult(s, 2, true, 4);
  assert.equal(s.streak, 2); assert.equal(s.maxStreak, 2); assert.deepEqual(s.dist, [0, 0, 1, 1, 0, 0]);
  const again = L.recordResult(s, 2, true, 4); assert.deepEqual(again, s, 'recording the same puzzle twice is a no-op');
  s = L.recordResult(s, 4, true, 2); // skipped #3
  assert.equal(s.streak, 1); assert.equal(s.maxStreak, 2);
  s = L.recordResult(s, 5, false, 6);
  assert.equal(s.streak, 0); assert.equal(s.played, 4); assert.equal(s.wins, 3);
  assert.equal(L.currentStreak({ ...s, streak: 2, lastWon: 5 }, 6), 2);
  assert.equal(L.currentStreak({ ...s, streak: 2, lastWon: 5 }, 8), 0, 'missed days break the displayed streak');
});

test('site files: no trademarked names, no trackers/network calls, no personal identifiers', () => {
  const files = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { if (['tests', 'tools', 'node_modules', '.git'].includes(f)) continue; const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(p); } })(siteDir);
  const text = files.filter(f => /\.(html|css|js|svg|md|txt)$/.test(f) && !f.endsWith('data.js'));
  assert.ok(text.length >= 4);
  for (const f of text) {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!/wordle|new york times|\bnyt\b|nytimes/i.test(s), 'trademark term in ' + f);
    assert.ok(!/@[a-z0-9-]+\.[a-z]{2,}/i.test(s), 'email-like text in ' + f);
    assert.ok(!/scott|williams/i.test(s), 'personal name in ' + f);
    assert.ok(!/google-analytics|googletagmanager|gtag\(|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|adsbygoogle/.test(s), 'tracker/network/cookie in ' + f);
  }
  const data = fs.readFileSync(path.join(siteDir, 'js/data.js'), 'utf8');
  assert.ok(!/wordle/i.test(data));
  const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
  assert.ok(!/<script[^>]+src="https?:/.test(html) && !/<link[^>]+href="https?:\/\/(?!fecklesspleb)/.test(html.replace(/rel="canonical"[^>]*/, '')));
  for (const tag of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card', 'rel="icon"', 'name="description"', '<title>']) assert.ok(html.includes(tag), tag);
});

test('How to Play copy and always-on tile marks match the game constants', () => {
  const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(siteDir, 'css/style.css'), 'utf8');
  const app = fs.readFileSync(path.join(siteDir, 'js/app.js'), 'utf8');
  assert.ok(html.includes('aria-label="How to play"'), 'help button label');
  assert.ok(/Each row is one guess at the hidden/.test(html), 'plain-language row explanation');
  assert.match(html, /id="help-max"/);
  assert.match(app, /help-max'\)\.textContent = String\(MAX\)/);
  assert.equal(L.MAX_GUESSES, 6);
  assert.equal(L.WORD_LEN, 5);
  // Icons are always applied by data-state, not gated on html.cb
  assert.match(css, /\.tile\[data-state="correct"\]::after[^{]*\{[^}]*content:\s*"\\2713"/);
  assert.match(css, /\.tile\[data-state="present"\]::after[^{]*\{[^}]*content:\s*"\\2194"/);
  assert.match(css, /\.tile\[data-state="absent"\]::after[^{]*\{[^}]*content:\s*"\\2717"/);
  assert.doesNotMatch(css, /html\.cb \.tile\[data-state="correct"\]::after/);
  assert.match(css, /\.key\[data-state="correct"\]::after/);
  assert.match(app, /quintheme\.v1\.helpSeen/);
  // QT-001: do not autofocus Got it (it scrolls the title off a short viewport)
  assert.doesNotMatch(html, /autofocus/i);
  assert.match(html, /id="help-h"[^>]*tabindex="-1"/);
  assert.match(app, /pinHelpToTop/);
  assert.match(app, /preventScroll:\s*true/);
  // QT-002: example tiles with aria-label have role="img"
  assert.match(html, /<span class="tile" role="img" data-state="correct" aria-label="B, correct spot">/);
  assert.match(app, /setAttribute\('role', 'img'\)/);
});

test('HTML tiles with aria-label are not generic elements (QT-002)', () => {
  const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(siteDir, 'js/app.js'), 'utf8');
  const tiles = [...html.matchAll(/<(?:div|span)\b[^>]*class="[^"]*\btile\b[^"]*"[^>]*>/g)].map(m => m[0]);
  assert.ok(tiles.length >= 3, 'expected example tiles, got ' + tiles.length);
  for (const tag of tiles) {
    const hasLabel = /\baria-label=/.test(tag);
    const hidden = /\baria-hidden="true"/.test(tag);
    if (hasLabel && !hidden) {
      assert.match(tag, /\brole="img"/, 'aria-label on a generic tile: ' + tag);
    }
  }
  assert.match(app, /t\.setAttribute\('role', 'img'\)/);
});
