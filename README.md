# Quintheme

A free daily 5-letter word puzzle with a twist: **you are told the theme first** (animals, food and drink, nature and weather, space and science, home, clothes, music and arts, sports, travel, the body, jobs, colors and gems, tech and money). One puzzle a day for everyone, six guesses, colored tile feedback, and a one-tap result grid you can paste anywhere.

Live site (once published): https://fecklesspleb.github.io/quintheme/

## What it is
- Static HTML/CSS/JS. No backend, no build step, no analytics, no trackers, no cookies, no ads.
- Stats and streaks live in your browser's `localStorage` (keys `quintheme.v1.*`).
- One puzzle per day, switching at midnight **America/New_York**, for everyone. Puzzle #1 is 2026-12-01.
- 474 puzzles are precomputed (seeded shuffle, no repeats, never the same theme two days in a row for the first 365 days). After that the list starts over.
- Mobile-first. Keyboard play (letters, Enter, Backspace), on-screen keyboard, `aria-live` announcements for every guess, labelled tiles, visible focus, reduced-motion support, and a color-blind mode (blue and orange tiles with symbols, and blue/orange squares in the share grid).
- Share text example:

```
Quintheme #12 🐾 Animals 4/6

⬛🟨⬛⬛🟨
🟨⬛🟩⬛🟩
🟩🟩🟩⬛🟩
🟩🟩🟩🟩🟩

https://fecklesspleb.github.io/quintheme/
```

## Files
```
index.html        page, Open Graph/Twitter tags, dialogs
css/style.css     styles (own palette, light/dark via prefers-color-scheme)
js/logic.js       pure game logic (scoring with duplicate letters, date to puzzle, share text, stats)
js/data.js        generated: valid guesses (ENABLE, public domain) + precomputed daily schedule + themes
js/app.js         UI, input, localStorage, copy-to-clipboard with fallbacks
favicon.svg, favicon-32.png, apple-touch-icon.png, og.png
LICENSE (MIT), CREDITS.md, SHA256SUMS, .nojekyll
tools/            build_data.mjs (regenerates js/data.js), themes.json (answer words by theme), enable1.txt (public-domain list)
tests/            unit.test.mjs, e2e.mjs, run_tests.sh, TEST_RESULTS.md
```

## Run locally
```
python3 -m http.server 8000
# open http://127.0.0.1:8000/
```
Testing aid: `?date=YYYY-MM-DD` loads that New York date's puzzle (the answers are in the page source anyway, so this is not a secret).

## Publish (not done yet)
Create a repo named `quintheme`, push the contents of this folder to its root, and enable GitHub Pages (branch `main`, folder `/`). The site URL is then `https://fecklesspleb.github.io/quintheme/`, which is already hard-coded in the share text and meta tags. Check files with `sha256sum -c SHA256SUMS`.

## Tests (`tests/`, run with `tests/run_tests.sh`; needs Node 20+ and Google Chrome)
- `tests/unit.test.mjs`: scoring with duplicate letters (including a 20,000-pair check against an independent reference), daily selection and New York time boundaries (including DST), schedule properties, share text, stats and streaks, and a scan that the shipped files contain no trademarked names, trackers or network calls.
- `tests/e2e.mjs`: headless Chrome plays the real page: win, lose, on-screen and physical keyboard, share text, clipboard copy, execCommand fallback, color-blind mode, reload persistence, streaks across days.
- `tools/build_data.mjs` regenerates `js/data.js` from the ENABLE list and `tools/themes.json`.

## Known limits
- Answers are visible to anyone who reads `js/data.js`. That is the trade-off for a server-free site.
- The valid-guess list is a Scrabble-style dictionary, so a few rare words are accepted.
- "Midnight New York time" is computed from the browser's clock; a wrong device clock shifts the day for that player.

MIT licensed. See CREDITS.md for data sources.
