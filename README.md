# HA*NZI

Edexcel A-level Chinese (9CN0) revision site: 158 speaking questions with pinyin and answer structures, graded reading with highlight-to-translate / swap / add-to-bank, set-work study pages, grammar, phrases, vocabulary bank with Anki export.

The site is one static page (`index.html`) plus small files in `packs/` that load when needed. `python scripts/build.py --single` puts everything in `dist/single.html`. A desktop browser extension is in [extension/](extension/README.md).

## Quick start
```
pip install -r requirements.txt
npm install && npx playwright install chromium
npm run all          # validate, build, test
npm run serve        # open http://localhost:8080
```
Or run `python scripts/build.py --single` and open `dist/single.html` in a browser.

## Deploy (Cloudflare Pages via GitHub)
1. Push this repo to GitHub (keep `index.html`, `dist/index.html` and `packs/` committed).
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git > pick the repo.
3. Build command: *(leave empty)*. Build output directory: `dist`.
4. Every push redeploys. Details and the optional auto-build setup are in `docs/DEPLOY.md`.

## Where to start
`CLAUDE.md` (rules and commands) -> `docs/ROADMAP.md` (what to build next, with acceptance criteria) -> `docs/CONTENT_GUIDE.md` (how to write stories).
