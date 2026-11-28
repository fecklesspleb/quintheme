/* Quintheme game logic: pure functions, no DOM. Works in the browser (global QTLogic) and Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QTLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var WORD_LEN = 5, MAX_GUESSES = 6, TZ = 'America/New_York';
  var SITE_URL = 'https://fecklesspleb.github.io/quintheme/';

  /* Score a guess against the answer. Two passes so repeated letters are handled
     correctly: exact matches claim their letter first, then each remaining answer
     letter can mark at most one "present" tile. */
  function evaluate(guess, answer) {
    guess = String(guess).toLowerCase(); answer = String(answer).toLowerCase();
    var n = answer.length, res = new Array(n), left = {}, i;
    for (i = 0; i < n; i++) res[i] = 'absent';
    for (i = 0; i < n; i++) {
      if (guess[i] === answer[i]) res[i] = 'correct';
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (i = 0; i < n; i++) {
      if (res[i] === 'correct') continue;
      var c = guess[i];
      if (left[c] > 0) { res[i] = 'present'; left[c]--; }
    }
    return res;
  }

  /* Best known state per letter across guesses: correct > present > absent. */
  var RANK = { absent: 1, present: 2, correct: 3 };
  function keyStates(guesses, answer) {
    var st = {};
    guesses.forEach(function (g) {
      var r = evaluate(g, answer);
      for (var i = 0; i < g.length; i++) {
        var c = g[i];
        if (!st[c] || RANK[r[i]] > RANK[st[c]]) st[c] = r[i];
      }
    });
    return st;
  }

  /* Calendar date (YYYY-MM-DD) in America/New_York for an instant. */
  function nyDateString(date) {
    date = date || new Date();
    var parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
    return o.year + '-' + o.month + '-' + o.day;
  }
  function dayIndexUTC(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!m) throw new Error('bad date ' + dateStr);
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
  }
  /* Puzzle number: epoch day is #1. Everyone on the same New York date gets the same number. */
  function puzzleNumber(dateStr, epoch) { return dayIndexUTC(dateStr) - dayIndexUTC(epoch) + 1; }

  /* Deterministic lookup into the precomputed schedule. Before launch, show #1.
     After the schedule is exhausted it repeats from the start. */
  function pickPuzzle(data, dateStr) {
    var num = Math.max(1, puzzleNumber(dateStr, data.epoch));
    var entry = data.schedule[(num - 1) % data.schedule.length];
    var theme = data.themes[entry[1]];
    return { number: num, word: entry[0], themeIndex: entry[1], theme: theme.name, icon: theme.icon };
  }

  function secondsUntilNYMidnight(date) {
    date = date || new Date();
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    var o = {}; parts.forEach(function (p) { o[p.type] = +p.value; });
    return 86400 - (o.hour * 3600 + o.minute * 60 + o.second);
  }

  var EMOJI = { normal: { correct: '🟩', present: '🟨', absent: '⬛' }, contrast: { correct: '🟦', present: '🟧', absent: '⬛' } };
  /* Share text: header, one emoji row per guess, site URL. Includes puzzle number and URL. */
  function shareText(o) {
    var set = EMOJI[o.colorblind ? 'contrast' : 'normal'];
    var score = o.won ? o.guesses.length + '/' + MAX_GUESSES : 'X/' + MAX_GUESSES;
    var rows = o.guesses.map(function (g) { return evaluate(g, o.answer).map(function (s) { return set[s]; }).join(''); });
    return 'Quintheme #' + o.number + ' ' + (o.icon ? o.icon + ' ' : '') + o.theme + ' ' + score + '\n\n' + rows.join('\n') + '\n\n' + (o.url || SITE_URL);
  }

  function newStats() { return { played: 0, wins: 0, streak: 0, maxStreak: 0, dist: [0, 0, 0, 0, 0, 0], lastPlayed: 0, lastWon: 0 }; }
  /* Record a finished puzzle once. Streak = consecutive puzzle numbers won. */
  function recordResult(stats, number, won, guessCount) {
    var s = JSON.parse(JSON.stringify(stats || newStats()));
    if (s.lastPlayed === number) return s;
    s.played++; s.lastPlayed = number;
    if (won) {
      s.wins++; s.dist[guessCount - 1]++;
      s.streak = (s.lastWon === number - 1) ? s.streak + 1 : 1;
      s.lastWon = number;
      if (s.streak > s.maxStreak) s.maxStreak = s.streak;
    } else { s.streak = 0; }
    return s;
  }
  /* Streak shown to the player: a missed day breaks it even before a new loss is recorded. */
  function currentStreak(stats, todayNumber) {
    return stats.lastWon >= todayNumber - 1 && stats.lastWon > 0 ? stats.streak : 0;
  }

  return { WORD_LEN: WORD_LEN, MAX_GUESSES: MAX_GUESSES, TZ: TZ, SITE_URL: SITE_URL, evaluate: evaluate, keyStates: keyStates, nyDateString: nyDateString, puzzleNumber: puzzleNumber, pickPuzzle: pickPuzzle, secondsUntilNYMidnight: secondsUntilNYMidnight, shareText: shareText, newStats: newStats, recordResult: recordResult, currentStreak: currentStreak };
});
