# Credits and data sources

## Valid-guess word list
- **ENABLE** (Enhanced North American Benchmark Lexicon), compiled by Alan Beale and M. Leo Cooper. Released into the **public domain** by its authors; credit is a courtesy, not a license condition. Only its 5-letter words (8,624 after the filter below) are used for checking guesses.
- File used: `enable1.txt`, fetched from https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt (a mirror of the original list).
- Public-domain status: see the ENABLE readme (`README-enable2k.txt`) at https://github.com/BartMassey/wordlists and the write-up at https://pangramist.com/guides/our-word-list-what-enable-is-and-what-it-is-not
- A small hand-written blocklist of crude words is removed from the guess list (`tools/build_data.mjs`). It is not exhaustive.

## Daily answer lists
- The themed answer words (13 themes, 474 words) were written by hand for this project and are original selections. Every answer was checked to be a valid ENABLE word. No third-party puzzle's answer list, schedule or ordering was copied or consulted.
- The daily order is a seeded shuffle (mulberry32, seed 20261201), generated once by `tools/build_data.mjs` and stored in `js/data.js`.

## Design, code and art
- All code, CSS, icons and the social image were written for this project and are MIT-licensed (see LICENSE).
- Fonts: system fonts only, nothing is downloaded. The social image (`og.png`) was drawn with Pillow using DejaVu Sans Bold (Bitstream Vera / DejaVu license, free to use).
- Emoji in the share grid and theme chips are Unicode characters rendered by the viewer's own system.

## Development-only tools
- `puppeteer-core` (Apache-2.0) drives headless Chrome in the test suite. It is not shipped to visitors.

## Names
- "Quintheme" is a made-up name. This project is not affiliated with, endorsed by, or derived from any other game or publisher.
