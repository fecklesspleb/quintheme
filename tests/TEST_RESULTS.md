# Test results (VERIFIED)

Run on 2026-12-03 09:38 EST on the build box. Node v24.22.1, Google Chrome 156.0.8078.47 (headless), puppeteer-core 24.x. Command: `tests/run_tests.sh`; this file is written by `tests/make_results.py` from the real output. Raw logs: `tests/results/unit.log`, `tests/results/e2e.log`, `tests/results/e2e_results.json`. Screenshots: `tests/results/mobile_*.png`.

## Summary
- Unit tests: **24/24 passed, 0 failed** (`node --test tests/unit.test.mjs`).
- Headless Chrome play-through: **71/71 checks passed, 0 failed** (`node tests/e2e.mjs`, the real `index.html` from a local static server, 390x844 mobile viewport).

## Unit tests (daily selection, feedback logic, duplicates, share text, stats)
- PASS evaluate: all correct / all absent
- PASS evaluate: duplicate letter in guess, one in answer (SPEED vs ABIDE)
- PASS evaluate: duplicate in both, mixed exact + misplaced (LLAMA vs ALLEY)
- PASS evaluate: exact match claims the letter before a misplaced copy (EERIE vs THERE)
- PASS evaluate: extra copies of a letter are absent once answer count is used (GEESE vs ELDER)
- PASS evaluate: repeated M and A in guess against single M and A in answer (MAMMA vs AMBER)
- PASS evaluate: matches an independent count-based reference on 20000 random pairs
- PASS keyStates: best state wins (correct > present > absent) across guesses with duplicates
- PASS puzzle number: epoch day is #1 and increments daily
- PASS America/New_York day boundary: midnight ET (EST, UTC-5) flips the puzzle
- PASS America/New_York day boundary around DST (EDT, UTC-4) in 2027
- PASS same instant, different viewer time zones: same NY date (uses fixed zone, not local)
- PASS secondsUntilNYMidnight: 1 second before midnight ET
- PASS schedule: at least 365 days precomputed, all unique, valid 5-letter words in the guess list
- PASS schedule: no same theme on consecutive days for the first 365 days
- PASS pickPuzzle: deterministic, covers 365 consecutive days with 365 distinct words
- PASS pickPuzzle: before launch shows #1; after the schedule ends it wraps
- PASS valid-guess list: only a-z 5-letter words, and contains common words
- PASS shareText: puzzle number, theme, score, rows, URL; no answer letters leaked
- PASS shareText: loss shows X/6; color-blind uses blue/orange squares
- PASS stats: wins, distribution, streak across consecutive days, reset on a missed day or loss
- PASS site files: no trademarked names, no trackers/network calls, no personal identifiers
- PASS How to Play copy and always-on tile marks match the game constants
- PASS HTML tiles with aria-label are not generic elements (QT-002)

## Headless Chrome play-through
Scenarios: first-visit How to Play overlay (auto-open, guess-count text, ?, Esc, backdrop, non-color tile/key marks), 320x568 title visibility (QT-001), tile role=img ARIA (QT-002), win on puzzle #3 (one on-screen-keyboard guess, then a physical-keyboard win), win on #4 (streak 2), lose on #5 (six wrong guesses), color-blind mode on #6, a context with no Clipboard API on #7, and a viewer in Pacific/Auckland. Dates are loaded with the `?date=` testing parameter, except the last check, which uses the live date.

- PASS How to Play overlay opens on the first visit
- PASS overlay says each row is one guess at the hidden word
- PASS guess count in the overlay matches the game constant
- PASS overlay mentions the theme as a hint
- PASS example row shows one tile of each state
- PASS help button is labelled How to play
- PASS no horizontal overflow at 360px with the overlay open
- PASS overlay does not accept letters as a guess
- PASS Escape closes the overlay
- PASS closing the overlay still leaves the board empty
- PASS overlay does not auto-open on a second visit
- PASS ? button reopens the overlay
- PASS closing the overlay returns focus to the How to play button
- PASS backdrop click closes the overlay
- PASS scored tiles show non-color marks for every state
- PASS scored tiles have a text label for the state
- PASS colored keyboard keys show the same non-color mark
- PASS scored tiles with aria-label use role=img (QT-002)
- PASS board tiles use role=img and keep state text
- PASS How to Play overlay opens on first visit at 320x568
- PASS at 320x568 the How to play title stays visible (QT-001)
- PASS at 320x568 the each-row-is-one-guess line stays visible (QT-001)
- PASS help dialog is not scrolled down on first open (QT-001)
- PASS first-visit focus is the heading, not Got it (QT-001)
- PASS no horizontal overflow at 320x568 with the overlay open
- PASS example-row tiles use role=img and state text (QT-002)
- PASS no labelled tile is a generic element while the overlay is open (QT-002)
- PASS Got it still closes the overlay at 320x568
- PASS reopened overlay title stays visible at 320x568
- PASS Escape at 320x568 returns focus to the How to play button
- PASS title is set and has no trademarked words
- PASS theme chip shows today's theme and puzzle number
- PASS board has 6 rows x 5 tiles and an on-screen keyboard
- PASS no horizontal overflow on a 390px phone
- PASS too-short guess is rejected with a message
- PASS backspace clears the typed letters
- PASS non-word guess is rejected with a message
- PASS rejected guess does not consume a try
- PASS on-screen keyboard guess is scored like the logic module
- PASS aria-live announces the scored guess
- PASS on-screen key is colored from the best known state
- PASS tiles carry accessible labels
- PASS winning row is all correct
- PASS stats dialog opens and shows the share text (win, 2/6)
- PASS share text contains puzzle number and site URL, not the answer
- PASS one click copies the share text via navigator.clipboard
- PASS button confirms the copy
- PASS stats saved to localStorage after a win
- PASS next-puzzle countdown is shown
- PASS finished puzzle accepts no more input
- PASS reload restores the finished board (state in localStorage)
- PASS no cookies are set
- PASS new date starts a fresh board with its own theme
- PASS consecutive win extends the streak to 2 (1/6 win)
- PASS losing reveals the answer
- PASS loss share text shows X/6 with six rows
- PASS loss share text is copied to the clipboard
- PASS loss resets the streak and keeps the best streak
- PASS 7th guess is not possible after a loss (6 rows only)
- PASS Escape closes the settings dialog
- PASS color-blind mode sets the class and persists in localStorage
- PASS color-blind tiles keep the same non-color marks
- PASS color-blind share uses blue/orange squares
- PASS color-blind setting survives reload
- PASS navigator.clipboard is absent in this context
- PASS fallback (execCommand) copies the exact share text
- PASS share text for a 1/6 win starts correctly
- PASS when all copy methods fail, a selectable text box with the share text appears
- PASS live (no ?date) puzzle follows the New York date even in another time zone
- PASS only same-origin requests (no third-party calls, no trackers)
- PASS no console errors or uncaught exceptions

## What these results do NOT cover
- Only desktop Chrome (headless, mobile viewport) was run. Safari, Firefox and a real phone were not tested. `navigator.clipboard` can be restricted on iOS Safari and in some in-app browsers; the execCommand and selectable-text fallbacks were tested only in Chrome.
- Screen-reader behavior was checked only through the DOM (aria-live text, aria-labels), not with a real screen reader.
- Nothing is published, so the live URL, the Open Graph preview and the canonical link have not been checked by a link-preview tool.
- Theme and answer quality (is each word a fair fit for its theme) was reviewed by hand once, not by playtesters.
