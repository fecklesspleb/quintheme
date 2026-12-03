/* Quintheme UI. Plain JS, no dependencies, no network calls, no cookies. */
(function () {
  'use strict';
  var L = window.QTLogic, D = window.QT_DATA;
  var LEN = L.WORD_LEN, MAX = L.MAX_GUESSES;
  var K_STATE = 'quintheme.v1.state', K_STATS = 'quintheme.v1.stats', K_SET = 'quintheme.v1.settings', K_HELP = 'quintheme.v1.helpSeen';

  function $(id) { return document.getElementById(id); }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: play on without saving */ } }
  };

  // Date: America/New_York. ?date=YYYY-MM-DD lets testers load another day's puzzle.
  var q = /[?&]date=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  var today = q ? q[1] : L.nyDateString(new Date());
  var puzzle = L.pickPuzzle(D, today);
  var validSet = new Set(D.valid.split(' '));

  var settings = store.get(K_SET, { colorblind: false });
  var saved = store.get(K_STATE, null);
  var state = (saved && saved.number === puzzle.number && saved.date === today) ? saved : { number: puzzle.number, date: today, guesses: [], status: 'playing' };
  var stats = store.get(K_STATS, null) || L.newStats();
  var current = '';
  var busy = false;

  var board = $('board'), toast = $('toast'), live = $('live');
  var rows = [];

  function announce(msg) { live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 30); }
  var toastTimer;
  function say(msg, sticky) {
    toast.textContent = msg; announce(msg);
    clearTimeout(toastTimer);
    if (!sticky) toastTimer = setTimeout(function () { toast.textContent = ''; }, 2200);
  }

  function applySettings() { document.documentElement.classList.toggle('cb', !!settings.colorblind); $('opt-cb').checked = !!settings.colorblind; }

  function statePhrase(s) {
    return s === 'correct' ? 'correct spot' : s === 'present' ? 'in the word, wrong spot' : 'not in the word';
  }

  // Build board
  function buildBoard() {
    board.innerHTML = '';
    for (var r = 0; r < MAX; r++) {
      var row = document.createElement('div'); row.className = 'row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Guess ' + (r + 1));
      var tiles = [];
      for (var c = 0; c < LEN; c++) {
        var t = document.createElement('div'); t.className = 'tile'; t.setAttribute('role', 'img'); t.style.setProperty('--i', c);
        t.setAttribute('aria-label', 'empty'); row.appendChild(t); tiles.push(t);
      }
      board.appendChild(row); rows.push({ el: row, tiles: tiles });
    }
  }
  function paintRow(r, word, results, animate) {
    var row = rows[r];
    for (var c = 0; c < LEN; c++) {
      var t = row.tiles[c], ch = word[c] || '';
      t.textContent = ch; t.dataset.filled = ch ? 'true' : 'false';
      if (results) { t.dataset.state = results[c]; t.setAttribute('aria-label', ch + ', ' + statePhrase(results[c])); }
      else { t.removeAttribute('data-state'); t.setAttribute('aria-label', ch ? ch : 'empty'); }
    }
    if (results && animate) { row.el.classList.add('reveal'); }
  }
  function paintCurrent() { paintRow(state.guesses.length, current, null, false); }

  // Keyboard
  var LAYOUT = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
  function buildKeyboard() {
    var kb = $('keyboard'); kb.innerHTML = '';
    LAYOUT.forEach(function (rowStr) {
      var r = document.createElement('div'); r.className = 'krow';
      rowStr.split('').forEach(function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'key';
        if (k === '+') { b.textContent = 'Enter'; b.dataset.key = 'Enter'; b.classList.add('wide'); b.setAttribute('aria-label', 'Enter'); }
        else if (k === '-') { b.textContent = '\u232B'; b.dataset.key = 'Backspace'; b.classList.add('wide'); b.setAttribute('aria-label', 'Backspace'); }
        else { b.textContent = k; b.dataset.key = k; }
        r.appendChild(b);
      });
      kb.appendChild(r);
    });
  }
  function paintKeys() {
    var st = L.keyStates(state.guesses, puzzle.word);
    document.querySelectorAll('.key').forEach(function (b) {
      var k = b.dataset.key;
      if (st[k]) { b.dataset.state = st[k]; b.setAttribute('aria-label', k + ', ' + statePhrase(st[k])); } else { b.removeAttribute('data-state'); if (k.length === 1) b.removeAttribute('aria-label'); }
    });
  }

  function resultSummary(word, res) {
    return word.split('').map(function (ch, i) { return ch + ' ' + (res[i] === 'correct' ? 'correct' : res[i] === 'present' ? 'elsewhere' : 'absent'); }).join(', ');
  }

  function typeLetter(ch) { if (state.status !== 'playing' || busy) return; if (current.length < LEN) { current += ch; paintCurrent(); } }
  function backspace() { if (state.status !== 'playing' || busy) return; current = current.slice(0, -1); paintCurrent(); }
  function shake() { var r = rows[state.guesses.length]; if (!r) return; r.el.classList.remove('shake'); void r.el.offsetWidth; r.el.classList.add('shake'); }

  function submit() {
    if (state.status !== 'playing' || busy) return;
    if (current.length < LEN) { say('Not enough letters'); shake(); return; }
    if (!validSet.has(current)) { say('Not in the word list'); shake(); return; }
    var word = current, r = state.guesses.length;
    var res = L.evaluate(word, puzzle.word);
    state.guesses.push(word); current = '';
    var won = word === puzzle.word, lost = !won && state.guesses.length >= MAX;
    if (won) state.status = 'won'; else if (lost) state.status = 'lost';
    paintRow(r, word, res, true); paintKeys();
    store.set(K_STATE, state);
    var msg = 'Guess ' + (r + 1) + ' of ' + MAX + ': ' + resultSummary(word, res) + '.';
    if (won) { msg += ' Solved in ' + state.guesses.length + '.'; }
    else if (lost) { msg += ' Out of guesses. The word was ' + puzzle.word + '.'; }
    announce(msg);
    if (won) toast.textContent = ['Genius!', 'Superb!', 'Great!', 'Nice!', 'Phew!', 'Just in time!'][state.guesses.length - 1];
    else if (lost) toast.textContent = 'The word was ' + puzzle.word.toUpperCase();
    else toast.textContent = '';
    if (won || lost) { finish(won); }
  }

  function finish(won) {
    stats = L.recordResult(stats, puzzle.number, won, state.guesses.length);
    store.set(K_STATS, stats);
    setTimeout(function () { openStats(); }, 700);
  }

  // Stats dialog
  function shareString() {
    return L.shareText({ number: puzzle.number, theme: puzzle.theme, icon: puzzle.icon, guesses: state.guesses, answer: puzzle.word, won: state.status === 'won', colorblind: !!settings.colorblind, url: L.SITE_URL });
  }
  function renderStats() {
    var streak = L.currentStreak(stats, puzzle.number);
    var pct = stats.played ? Math.round(100 * stats.wins / stats.played) : 0;
    $('stat-grid').innerHTML = [[stats.played, 'Played'], [pct, 'Win %'], [streak, 'Streak'], [stats.maxStreak, 'Best']].map(function (x) { return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('');
    var max = Math.max.apply(null, stats.dist.concat([1]));
    var last = state.status === 'won' ? state.guesses.length : 0;
    $('dist').innerHTML = stats.dist.map(function (n, i) {
      return '<div class="bar"><span>' + (i + 1) + '</span><div class="fill' + (last === i + 1 ? ' hit' : '') + '" style="width:' + Math.max(8, Math.round(100 * n / max)) + '%">' + n + '</div></div>';
    }).join('');
    var done = state.status !== 'playing';
    $('end-block').hidden = !done;
    if (done) {
      $('end-msg').textContent = state.status === 'won' ? 'Solved in ' + state.guesses.length + ' of ' + MAX + '!' : 'The word was ' + puzzle.word.toUpperCase() + '. Back tomorrow!';
      $('share-preview').textContent = shareString();
      tickCountdown();
    }
  }
  var cdTimer;
  function tickCountdown() {
    clearInterval(cdTimer);
    function f() {
      var s = L.secondsUntilNYMidnight(new Date());
      var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
      $('next-in').textContent = 'Next puzzle in ' + [h, m, sec].map(function (n) { return String(n).padStart(2, '0'); }).join(':') + ' (midnight New York time)';
      if (!q && L.nyDateString(new Date()) !== today) { clearInterval(cdTimer); $('next-in').textContent = 'A new puzzle is ready. Reload the page.'; }
    }
    f(); cdTimer = setInterval(f, 1000);
  }
  function openStats() { renderStats(); var d = $('dlg-stats'); if (!d.open) d.showModal(); }

  // Copy: Clipboard API first, execCommand fallback, then a selectable text box.
  function copyText(text) {
    function legacy() {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
        (document.querySelector('dialog[open]') || document.body).appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && window.isSecureContext && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
    }
    return Promise.resolve(legacy());
  }
  function onShare() {
    var text = shareString();
    copyText(text).then(function (ok) {
      if (ok) { $('share-fallback-wrap').hidden = true; $('btn-share').textContent = 'Copied!'; say('Results copied to clipboard'); setTimeout(function () { $('btn-share').textContent = 'Copy results'; }, 2000); }
      else { var ta = $('share-fallback'); ta.value = text; $('share-fallback-wrap').hidden = false; ta.focus(); ta.select(); say('Copy was blocked. Select the text and copy it manually.', true); }
    });
  }

  // Input
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, onHeaderBtn = t && t.closest && t.closest('.actions');
    // A header button keeps Enter/Space (so keyboard users can open dialogs) unless a guess is in progress.
    if (onHeaderBtn && (e.key === ' ' || (e.key === 'Enter' && !current))) return;
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    else if (e.key === 'Backspace') { e.preventDefault(); backspace(); }
    else if (/^[a-zA-Z]$/.test(e.key)) { if (onHeaderBtn) t.blur(); typeLetter(e.key.toLowerCase()); }
  });
  $('keyboard').addEventListener('click', function (e) {
    var b = e.target.closest('.key'); if (!b) return;
    var k = b.dataset.key;
    if (k === 'Enter') submit(); else if (k === 'Backspace') backspace(); else typeLetter(k);
  });
  function pinHelpToTop() {
    var d = $('dlg-help'), h = $('help-h');
    if (!d || !d.open) return;
    d.scrollTop = 0;
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
    d.scrollTop = 0;
  }
  function openHelp() {
    var d = $('dlg-help');
    if (!d.open) d.showModal();
    pinHelpToTop();
    requestAnimationFrame(function () { pinHelpToTop(); requestAnimationFrame(pinHelpToTop); });
  }
  $('btn-help').addEventListener('click', openHelp);
  $('btn-stats').addEventListener('click', openStats);
  $('btn-settings').addEventListener('click', function () { $('dlg-settings').showModal(); });
  $('btn-share').addEventListener('click', onShare);
  $('opt-cb').addEventListener('change', function (e) { settings.colorblind = e.target.checked; store.set(K_SET, settings); applySettings(); if (state.status !== 'playing') $('share-preview').textContent = shareString(); });
  document.querySelectorAll('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });

  // Init
  $('theme-icon').textContent = puzzle.icon; $('theme-name').textContent = puzzle.theme; $('puzzle-num').textContent = '#' + puzzle.number;
  $('help-len').textContent = String(LEN); $('help-max').textContent = String(MAX);
  applySettings(); buildBoard(); buildKeyboard();
  state.guesses.forEach(function (g, i) { paintRow(i, g, L.evaluate(g, puzzle.word), false); });
  paintKeys();
  if (state.status === 'won') toast.textContent = 'Solved in ' + state.guesses.length + '. Come back tomorrow!';
  if (state.status === 'lost') toast.textContent = 'The word was ' + puzzle.word.toUpperCase();
  announce('Quintheme number ' + puzzle.number + '. Theme: ' + puzzle.theme + '. ' + MAX + ' guesses.');
  // First visit: show How to Play. Mark it seen immediately so a reload does not open it again.
  // Opening or closing the overlay does not change guesses, status, or stats.
  if (!store.get(K_HELP, false)) {
    store.set(K_HELP, true);
    openHelp();
  }
})();
