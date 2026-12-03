// Headless Chrome play-through of the real site: wins, loses, share text, clipboard, fallback, color-blind, stats/streaks.
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../js/logic.js');
const D = require('../js/data.js');
const here = path.dirname(new URL(import.meta.url).pathname);
const siteDir = path.join(here, '..');
const outDir = path.join(here, 'results'); fs.mkdirSync(outDir, { recursive: true });

// Tiny static server so tests run offline and from a secure context (127.0.0.1).
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(siteDir, p);
  if (!f.startsWith(siteDir) || !fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port;

const results = []; let failed = 0;
function check(name, cond, detail) { results.push({ name, ok: !!cond, detail: cond ? undefined : String(detail) }); if (!cond) { failed++; console.log('FAIL', name, detail ?? ''); } else console.log('ok  ', name); }

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const origin = BASE;
const external = [], consoleErrors = [];
async function newPage(ctx, { noClipboard } = {}) {
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith('data:')) external.push(u); });
  page.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); });
  page.on('pageerror', e => consoleErrors.push(String(e)));
  if (noClipboard) await page.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
  return page;
}
const puzzleFor = date => L.pickPuzzle(D, date);
const wrongWords = (answer, n) => ['house', 'plant', 'crane', 'mouse', 'stone', 'light', 'spill', 'bleed'].filter(w => w !== answer).slice(0, n);
const rowStates = (page, r) => page.$$eval(`#board .row:nth-child(${r + 1}) .tile`, ts => ts.map(t => t.dataset.state || ''));
const tileText = page => page.$$eval('#board .tile', ts => ts.map(t => t.textContent).join(''));
const typeWord = async (page, w) => { await page.keyboard.type(w); await page.keyboard.press('Enter'); };
const toast = page => page.$eval('#toast', e => e.textContent);
const live = page => page.$eval('#live', e => e.textContent);
const waitStats = page => page.waitForSelector('#dlg-stats[open]', { timeout: 5000 });
const closeDialogs = page => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
const dismissHelp = page => page.evaluate(() => { const d = document.getElementById('dlg-help'); if (d && d.open) d.close(); });
const afterContent = (page, sel) => page.$$eval(sel, ts => ts.map(t => {
  const c = getComputedStyle(t, '::after').content || '';
  return c.replace(/^['"]|['"]$/g, '');
}));
const lsGet = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Context H: How to Play overlay (first visit, ? button, marks) ----------
const ctxH = await browser.createBrowserContext();
let page = await newPage(ctxH);
await page.goto(`${BASE}/?date=2026-12-03`, { waitUntil: 'networkidle0' });
check('How to Play overlay opens on the first visit', await page.$eval('#dlg-help', d => d.open));
const helpText = await page.$eval('#dlg-help', d => (d.innerText || d.textContent).replace(/\s+/g, ' '));
check('overlay says each row is one guess at the hidden word', /each row is one guess at the hidden/i.test(helpText), helpText);
const maxGuesses = await page.evaluate(() => window.QTLogic.MAX_GUESSES);
check('guess count in the overlay matches the game constant', new RegExp('\\b' + maxGuesses + '\\s+guesses', 'i').test(helpText) && maxGuesses === L.MAX_GUESSES, helpText + ' / MAX_GUESSES=' + maxGuesses);
check('overlay mentions the theme as a hint', /theme/i.test(helpText) && /hint/i.test(helpText), helpText);
const exStates = await page.$$eval('#dlg-help .ex-row .tile', ts => ts.map(t => t.dataset.state));
check('example row shows one tile of each state', JSON.stringify(exStates) === JSON.stringify(['correct', 'present', 'absent']), JSON.stringify(exStates));
check('help button is labelled How to play', (await page.$eval('#btn-help', b => b.getAttribute('aria-label'))) === 'How to play');
await page.setViewport({ width: 360, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
check('no horizontal overflow at 360px with the overlay open', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await page.evaluate(() => document.documentElement.scrollWidth + ' > ' + window.innerWidth));
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
// Typing while the overlay is open must not start a guess
await page.keyboard.type('house');
check('overlay does not accept letters as a guess', (await tileText(page)) === '', await tileText(page));
await page.keyboard.press('Escape');
await sleep(80);
check('Escape closes the overlay', await page.$eval('#dlg-help', d => !d.open));
check('closing the overlay still leaves the board empty', (await tileText(page)) === '', await tileText(page));
await page.reload({ waitUntil: 'networkidle0' });
check('overlay does not auto-open on a second visit', await page.$eval('#dlg-help', d => !d.open));
await page.click('#btn-help');
check('? button reopens the overlay', await page.$eval('#dlg-help', d => d.open));
// Focus returns to the ? button when the overlay closes
await page.keyboard.press('Escape');
await sleep(80);
check('closing the overlay returns focus to the How to play button', await page.evaluate(() => document.activeElement && document.activeElement.id === 'btn-help'));
// Backdrop click closes
await page.click('#btn-help');
await page.evaluate(() => {
  const d = document.getElementById('dlg-help');
  d.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await sleep(80);
check('backdrop click closes the overlay', await page.$eval('#dlg-help', d => !d.open));
// Scored tiles and keys carry non-color marks and text labels
const pH = puzzleFor('2026-12-03');
const wH = wrongWords(pH.word, 1)[0];
await typeWord(page, wH);
await sleep(150);
const marksH = await afterContent(page, '#board .row:nth-child(1) .tile');
const expH = L.evaluate(wH, pH.word);
const iconFor = { correct: '✓', present: '↔', absent: '✗' };
check('scored tiles show non-color marks for every state', marksH.every((c, i) => c.includes(iconFor[expH[i]])), JSON.stringify({ marksH, expH }));
const tileAria = await page.$$eval('#board .row:nth-child(1) .tile', ts => ts.map(t => t.getAttribute('aria-label') || ''));
check('scored tiles have a text label for the state', tileAria.every((a, i) => {
  const want = expH[i] === 'correct' ? 'correct spot' : expH[i] === 'present' ? 'in the word, wrong spot' : 'not in the word';
  return a.startsWith(wH[i]) && a.includes(want);
}), JSON.stringify(tileAria));
const keyMarks = await afterContent(page, `#keyboard .key[data-key="${wH[0]}"]`);
const keyWant = iconFor[L.keyStates([wH], pH.word)[wH[0]]];
check('colored keyboard keys show the same non-color mark', keyMarks[0] && keyMarks[0].includes(keyWant), JSON.stringify({ keyMarks, keyWant }));
const ariaBadH = await page.evaluate(() => [...document.querySelectorAll('.tile')].filter(t => t.hasAttribute('aria-label') && t.getAttribute('aria-hidden') !== 'true' && t.getAttribute('role') !== 'img').map(t => ({ tag: t.tagName, className: t.className, role: t.getAttribute('role'), label: t.getAttribute('aria-label') })));
check('scored tiles with aria-label use role=img (QT-002)', ariaBadH.length === 0, JSON.stringify(ariaBadH));
check('board tiles use role=img and keep state text', (await page.$$eval('#board .row:nth-child(1) .tile', ts => ts.every(t => t.getAttribute('role') === 'img' && /correct spot|in the word, wrong spot|not in the word/.test(t.getAttribute('aria-label') || '')))));
await page.close();

// ---------- Context QT: QT-001 short viewport + QT-002 example-tile roles ----------
const ctxQT = await browser.createBrowserContext();
page = await newPage(ctxQT);
await page.setViewport({ width: 320, height: 568, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.goto(`${BASE}/?date=2026-12-03`, { waitUntil: 'networkidle0' });
await sleep(150);
check('How to Play overlay opens on first visit at 320x568', await page.$eval('#dlg-help', d => d.open));
const overlayVis = () => page.evaluate(() => {
  const dlg = document.getElementById('dlg-help');
  const title = document.getElementById('help-h');
  const first = [...dlg.querySelectorAll('p')].find(el => /each row is one guess/i.test(el.textContent || ''));
  const inView = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const d = dlg.getBoundingClientRect();
    const topBound = Math.max(0, d.top);
    const botBound = Math.min(window.innerHeight, d.bottom);
    return r.height > 0 && r.top >= topBound - 1 && r.bottom <= botBound + 1 && r.bottom > topBound && r.top < botBound;
  };
  return {
    open: dlg.open,
    scrollTop: dlg.scrollTop,
    titleVisible: inView(title),
    firstLineVisible: inView(first),
    focusId: document.activeElement && document.activeElement.id,
    focusText: document.activeElement && (document.activeElement.textContent || '').trim(),
    titleTop: title ? +title.getBoundingClientRect().top.toFixed(1) : null,
    firstTop: first ? +first.getBoundingClientRect().top.toFixed(1) : null,
    dlgTop: +dlg.getBoundingClientRect().top.toFixed(1),
    innerHeight: window.innerHeight
  };
});
let vis = await overlayVis();
check('at 320x568 the How to play title stays visible (QT-001)', vis.titleVisible, JSON.stringify(vis));
check('at 320x568 the each-row-is-one-guess line stays visible (QT-001)', vis.firstLineVisible, JSON.stringify(vis));
check('help dialog is not scrolled down on first open (QT-001)', vis.scrollTop === 0, vis.scrollTop);
check('first-visit focus is the heading, not Got it (QT-001)', vis.focusId === 'help-h' && vis.focusText !== 'Got it', JSON.stringify(vis));
check('no horizontal overflow at 320x568 with the overlay open', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await page.evaluate(() => document.documentElement.scrollWidth + ' > ' + window.innerWidth));
const exampleAria = await page.$$eval('#dlg-help .ex-row .tile', ts => ts.map(t => ({ role: t.getAttribute('role'), label: t.getAttribute('aria-label'), state: t.dataset.state })));
check('example-row tiles use role=img and state text (QT-002)', exampleAria.length === 3 && exampleAria.every(t => t.role === 'img' && t.label) && exampleAria[0].label.includes('correct spot') && exampleAria[1].label.includes('wrong spot') && exampleAria[2].label.includes('not in the word'), JSON.stringify(exampleAria));
const ariaBadQT = await page.evaluate(() => [...document.querySelectorAll('.tile')].filter(t => t.hasAttribute('aria-label') && t.getAttribute('aria-hidden') !== 'true' && t.getAttribute('role') !== 'img').map(t => ({ tag: t.tagName, className: t.className, role: t.getAttribute('role'), label: t.getAttribute('aria-label') })));
check('no labelled tile is a generic element while the overlay is open (QT-002)', ariaBadQT.length === 0, JSON.stringify(ariaBadQT));
await page.click('#dlg-help .primary');
await sleep(80);
check('Got it still closes the overlay at 320x568', await page.$eval('#dlg-help', d => !d.open));
await page.click('#btn-help');
await sleep(150);
vis = await overlayVis();
check('reopened overlay title stays visible at 320x568', vis.titleVisible && vis.firstLineVisible && vis.scrollTop === 0, JSON.stringify(vis));
await page.keyboard.press('Escape');
await sleep(80);
check('Escape at 320x568 returns focus to the How to play button', await page.evaluate(() => document.activeElement && document.activeElement.id === 'btn-help'));
await page.close();

// ---------- Context A: grant clipboard; win #3, win #4, lose #5 ----------
const ctxA = await browser.createBrowserContext();
await ctxA.overridePermissions(origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
page = await newPage(ctxA);

// --- WIN on puzzle #3 ---
const d3 = '2026-12-03', p3 = puzzleFor(d3);
await page.goto(`${BASE}/?date=${d3}`, { waitUntil: 'networkidle0' });
await dismissHelp(page);
check('title is set and has no trademarked words', /^Quintheme/.test(await page.title()) && !/wordle|nyt|times/i.test(await page.title()), await page.title());
check('theme chip shows today\'s theme and puzzle number', (await page.$eval('#theme', e => e.textContent)).includes(p3.theme) && (await page.$eval('#puzzle-num', e => e.textContent)) === '#3', await page.$eval('#theme', e => e.textContent));
check('board has 6 rows x 5 tiles and an on-screen keyboard', (await page.$$('#board .tile')).length === 30 && (await page.$$('.key')).length === 28);
check('no horizontal overflow on a 390px phone', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'overflow');
await page.screenshot({ path: path.join(outDir, 'mobile_start.png') });

// short + invalid words are rejected without using a guess
await page.keyboard.type('hou'); await page.keyboard.press('Enter');
check('too-short guess is rejected with a message', (await toast(page)) === 'Not enough letters', await toast(page));
for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
check('backspace clears the typed letters', (await tileText(page)) === '', await tileText(page));
await typeWord(page, 'zzzzz');
check('non-word guess is rejected with a message', (await toast(page)) === 'Not in the word list', await toast(page));
check('rejected guess does not consume a try', (await rowStates(page, 1)).every(s => s === '') && (await rowStates(page, 0)).every(s => s === ''), 'row state changed');
for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');

// first guess via on-screen keys
const w1 = wrongWords(p3.word, 1)[0];
for (const ch of w1) await page.click(`.key[data-key="${ch}"]`);
await page.click('.key[data-key="Enter"]');
await sleep(120);
const exp1 = L.evaluate(w1, p3.word);
check('on-screen keyboard guess is scored like the logic module', JSON.stringify(await rowStates(page, 0)) === JSON.stringify(exp1), JSON.stringify(await rowStates(page, 0)));
check('aria-live announces the scored guess', /Guess 1 of 6/.test(await live(page)) && new RegExp(w1[0] + ' (correct|elsewhere|absent)').test(await live(page)), await live(page));
const keyState = await page.$eval(`.key[data-key="${w1[0]}"]`, b => b.dataset.state);
check('on-screen key is colored from the best known state', keyState === L.keyStates([w1], p3.word)[w1[0]], keyState);
check('tiles carry accessible labels', (await page.$eval('#board .row:nth-child(1) .tile', t => t.getAttribute('aria-label'))).startsWith(w1[0]), 'aria-label');

// win with physical keyboard
await typeWord(page, p3.word);
check('winning row is all correct', (await rowStates(page, 1)).every(s => s === 'correct'), JSON.stringify(await rowStates(page, 1)));
await waitStats(page);
const expShare3 = L.shareText({ number: 3, theme: p3.theme, icon: p3.icon, guesses: [w1, p3.word], answer: p3.word, won: true, url: 'https://fecklesspleb.github.io/quintheme/' });
const shown3 = await page.$eval('#share-preview', e => e.textContent);
check('stats dialog opens and shows the share text (win, 2/6)', shown3 === expShare3 && /^Quintheme #3 .+ 2\/6\n/.test(shown3), shown3);
check('share text contains puzzle number and site URL, not the answer', shown3.includes('#3') && shown3.includes('https://fecklesspleb.github.io/quintheme/') && !shown3.toLowerCase().includes(p3.word), shown3);
await page.click('#btn-share');
await sleep(150);
const clip3 = await page.evaluate(() => navigator.clipboard.readText());
check('one click copies the share text via navigator.clipboard', clip3 === expShare3, JSON.stringify(clip3));
check('button confirms the copy', (await page.$eval('#btn-share', e => e.textContent)) === 'Copied!', await page.$eval('#btn-share', e => e.textContent));
let st = await lsGet(page, 'quintheme.v1.stats');
check('stats saved to localStorage after a win', st.played === 1 && st.wins === 1 && st.streak === 1 && st.dist[1] === 1, JSON.stringify(st));
check('next-puzzle countdown is shown', /Next puzzle in \d\d:\d\d:\d\d/.test(await page.$eval('#next-in', e => e.textContent)));
await page.screenshot({ path: path.join(outDir, 'mobile_win_stats.png') });
await closeDialogs(page);
await page.keyboard.type('house');
check('finished puzzle accepts no more input', (await tileText(page)).replace(/[^a-z]/g, '') === w1 + p3.word, await tileText(page));
await page.reload({ waitUntil: 'networkidle0' });
check('reload restores the finished board (state in localStorage)', (await rowStates(page, 1)).every(s => s === 'correct') && (await tileText(page)).includes(p3.word.toUpperCase().toLowerCase()) , await tileText(page));
check('no cookies are set', (await page.evaluate(() => document.cookie)) === '' && (await page.cookies()).length === 0);

// --- WIN on puzzle #4 (next day) -> streak 2 ---
const d4 = '2026-12-04', p4 = puzzleFor(d4);
await page.goto(`${BASE}/?date=${d4}`, { waitUntil: 'networkidle0' });
check('new date starts a fresh board with its own theme', (await tileText(page)) === '' && (await page.$eval('#puzzle-num', e => e.textContent)) === '#4');
await typeWord(page, p4.word); await waitStats(page);
st = await lsGet(page, 'quintheme.v1.stats');
check('consecutive win extends the streak to 2 (1/6 win)', st.streak === 2 && st.maxStreak === 2 && st.dist[0] === 1 && st.played === 2, JSON.stringify(st));
await closeDialogs(page);

// --- LOSE on puzzle #5 ---
const d5 = '2026-12-05', p5 = puzzleFor(d5);
await page.goto(`${BASE}/?date=${d5}`, { waitUntil: 'networkidle0' });
const wrong5 = wrongWords(p5.word, 6);
for (const w of wrong5) await typeWord(page, w);
await waitStats(page);
check('losing reveals the answer', (await toast(page)).toUpperCase() === 'THE WORD WAS ' + p5.word.toUpperCase(), await toast(page));
const expShare5 = L.shareText({ number: 5, theme: p5.theme, icon: p5.icon, guesses: wrong5, answer: p5.word, won: false, url: 'https://fecklesspleb.github.io/quintheme/' });
const shown5 = await page.$eval('#share-preview', e => e.textContent);
check('loss share text shows X/6 with six rows', shown5 === expShare5 && /^Quintheme #5 .+ X\/6\n/.test(shown5) && shown5.split('\n').filter(l => /^[🟩🟨⬛]{5}$/u.test(l)).length === 6, shown5);
await page.click('#btn-share'); await sleep(150);
check('loss share text is copied to the clipboard', (await page.evaluate(() => navigator.clipboard.readText())) === expShare5);
st = await lsGet(page, 'quintheme.v1.stats');
check('loss resets the streak and keeps the best streak', st.streak === 0 && st.maxStreak === 2 && st.played === 3 && st.wins === 2, JSON.stringify(st));
check('7th guess is not possible after a loss (6 rows only)', (await page.$$('#board .row')).length === 6);
await page.screenshot({ path: path.join(outDir, 'mobile_loss_stats.png') });
await closeDialogs(page);

// --- color-blind mode ---
await page.goto(`${BASE}/?date=2026-12-06`, { waitUntil: 'networkidle0' });
const p6 = puzzleFor('2026-12-06');
await page.click('#btn-settings'); await page.click('#opt-cb'); await page.keyboard.press('Escape'); await sleep(100);
check('Escape closes the settings dialog', (await page.$$('dialog[open]')).length === 0);
check('color-blind mode sets the class and persists in localStorage', (await page.$eval('html', h => h.classList.contains('cb'))) && (await lsGet(page, 'quintheme.v1.settings')).colorblind === true);
const w6 = wrongWords(p6.word, 1)[0];
await typeWord(page, w6);
const after = await afterContent(page, '#board .row:nth-child(1) .tile');
const exp6 = L.evaluate(w6, p6.word);
const iconFor6 = { correct: '✓', present: '↔', absent: '✗' };
check('color-blind tiles keep the same non-color marks', after.every((c, i) => c.includes(iconFor6[exp6[i]])), JSON.stringify({ after, exp6 }));
await page.screenshot({ path: path.join(outDir, 'mobile_colorblind.png') });
await typeWord(page, p6.word); await waitStats(page);
const shown6 = await page.$eval('#share-preview', e => e.textContent);
check('color-blind share uses blue/orange squares', /🟦/u.test(shown6) && !/🟩|🟨/u.test(shown6), shown6);
await closeDialogs(page);
await page.reload({ waitUntil: 'networkidle0' });
check('color-blind setting survives reload', await page.$eval('html', h => h.classList.contains('cb')));
await page.close();

// ---------- Context B: no Clipboard API -> execCommand fallback ----------
const ctxB = await browser.createBrowserContext();
page = await newPage(ctxB, { noClipboard: true });
const d7 = '2026-12-07', p7 = puzzleFor(d7);
await page.goto(`${BASE}/?date=${d7}`, { waitUntil: 'networkidle0' });
await dismissHelp(page);
await page.evaluate(() => { window.__copied = null; document.execCommand = (cmd) => { if (cmd !== 'copy') return false; const ta = document.activeElement; window.__copied = ta && ta.value; return true; }; });
await typeWord(page, p7.word); await waitStats(page);
check('navigator.clipboard is absent in this context', (await page.evaluate(() => typeof navigator.clipboard)) === 'undefined');
await page.click('#btn-share'); await sleep(100);
const expShare7 = L.shareText({ number: 7, theme: p7.theme, icon: p7.icon, guesses: [p7.word], answer: p7.word, won: true, url: 'https://fecklesspleb.github.io/quintheme/' });
check('fallback (execCommand) copies the exact share text', (await page.evaluate(() => window.__copied)) === expShare7, await page.evaluate(() => window.__copied));
check('share text for a 1/6 win starts correctly', expShare7.split('\n')[0].endsWith('1/6'));
// everything blocked -> visible selectable text box
await page.evaluate(() => { document.execCommand = () => false; });
await page.click('#btn-share'); await sleep(100);
check('when all copy methods fail, a selectable text box with the share text appears', (await page.$eval('#share-fallback-wrap', e => !e.hidden)) && (await page.$eval('#share-fallback', e => e.value)) === expShare7);
await page.close();

// ---------- Context C: a different viewer time zone gets the same puzzle (NY date) ----------
const ctxC = await browser.createBrowserContext();
page = await newPage(ctxC);
await page.emulateTimezone('Pacific/Auckland');
await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
await dismissHelp(page);
const expectedNow = L.pickPuzzle(D, L.nyDateString(new Date()));
check('live (no ?date) puzzle follows the New York date even in another time zone', (await page.$eval('#puzzle-num', e => e.textContent)) === '#' + expectedNow.number && (await page.$eval('#theme-name', e => e.textContent)) === expectedNow.theme, await page.$eval('#puzzle-num', e => e.textContent));
await page.close();

check('only same-origin requests (no third-party calls, no trackers)', external.length === 0, external.join(','));
check('no console errors or uncaught exceptions', consoleErrors.length === 0, consoleErrors.join(' | '));

await browser.close(); server.close();
fs.writeFileSync(path.join(outDir, 'e2e_results.json'), JSON.stringify({ ran: new Date().toISOString(), chrome: 'headless /usr/bin/google-chrome', failed, results }, null, 1));
console.log(`\n${results.length - failed}/${results.length} browser checks passed`);
process.exit(failed ? 1 : 0);
