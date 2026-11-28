#!/usr/bin/env bash
# Runs unit tests and the headless Chrome play-through. Needs Node 20+, Google Chrome at /usr/bin/google-chrome,
# and `npm install` once in this folder (puppeteer-core only; it does not download a browser).
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-audit --no-fund
node --test unit.test.mjs
node e2e.mjs
# python3 make_results.py   # re-runs everything and rewrites TEST_RESULTS.md
