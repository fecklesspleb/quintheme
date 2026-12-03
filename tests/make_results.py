#!/usr/bin/env python3
"""Runs the suite and writes TEST_RESULTS.md from the real output (run from anywhere)."""
import re, subprocess, os
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here); os.makedirs('results', exist_ok=True)
u = subprocess.run(['node', '--test', 'unit.test.mjs'], capture_output=True, text=True); open('results/unit.log', 'w').write(u.stdout + u.stderr)
e = subprocess.run(['node', 'e2e.mjs'], capture_output=True, text=True); open('results/e2e.log', 'w').write(e.stdout + e.stderr)
unit, e2e = u.stdout, e.stdout
ul = [re.sub(r' \([\d.]+ms\)$', '', l[2:]) for l in unit.splitlines() if l.startswith('✔')]
el = [l[5:] for l in e2e.splitlines() if l.startswith('ok   ')]
fails = [l for l in e2e.splitlines() if l.startswith('FAIL')]
s = re.search(r'ℹ tests (\d+)[\s\S]*?ℹ pass (\d+)\nℹ fail (\d+)', unit)
sh = lambda *a: subprocess.run(a, capture_output=True, text=True).stdout.strip()
md = f"""# Test results (VERIFIED)

Run on {sh('date', '+%Y-%m-%d %H:%M %Z')} on the build box. Node {sh('node', '-v')}, {sh('google-chrome', '--version')} (headless), puppeteer-core 24.x. Command: `tests/run_tests.sh`; this file is written by `tests/make_results.py` from the real output. Raw logs: `tests/results/unit.log`, `tests/results/e2e.log`, `tests/results/e2e_results.json`. Screenshots: `tests/results/mobile_*.png`.

## Summary
- Unit tests: **{s.group(2)}/{s.group(1)} passed, {s.group(3)} failed** (`node --test tests/unit.test.mjs`).
- Headless Chrome play-through: **{len(el)}/{len(el) + len(fails)} checks passed, {len(fails)} failed** (`node tests/e2e.mjs`, the real `index.html` from a local static server, 390x844 mobile viewport).

## Unit tests (daily selection, feedback logic, duplicates, share text, stats)
""" + "\n".join(f"- PASS {x}" for x in ul) + """

## Headless Chrome play-through
Scenarios: first-visit How to Play overlay (auto-open, guess-count text, ?, Esc, backdrop, non-color tile/key marks), 320x568 title visibility (QT-001), tile role=img ARIA (QT-002), win on puzzle #3 (one on-screen-keyboard guess, then a physical-keyboard win), win on #4 (streak 2), lose on #5 (six wrong guesses), color-blind mode on #6, a context with no Clipboard API on #7, and a viewer in Pacific/Auckland. Dates are loaded with the `?date=` testing parameter, except the last check, which uses the live date.

""" + "\n".join(f"- PASS {x}" for x in el) + "\n" + "".join(f"- FAIL {x}\n" for x in fails) + """
## What these results do NOT cover
- Only desktop Chrome (headless, mobile viewport) was run. Safari, Firefox and a real phone were not tested. `navigator.clipboard` can be restricted on iOS Safari and in some in-app browsers; the execCommand and selectable-text fallbacks were tested only in Chrome.
- Screen-reader behavior was checked only through the DOM (aria-live text, aria-labels), not with a real screen reader.
- Nothing is published, so the live URL, the Open Graph preview and the canonical link have not been checked by a link-preview tool.
- Theme and answer quality (is each word a fair fit for its theme) was reviewed by hand once, not by playtesters.
"""
open('TEST_RESULTS.md', 'w').write(md)
print(md.split('## Unit tests')[0])
raise SystemExit(0 if (not fails and u.returncode == 0 and e.returncode == 0) else 1)
