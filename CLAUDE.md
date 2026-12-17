# HA*NZI - project guide for Claude Code

An all-in-one **Edexcel A-level Chinese (9CN0)** revision site for one student (Connor, Oxbridge applicant). Built as **one self-contained `dist/index.html`**, deployed by GitHub upload to **Cloudflare Pages**. Simplified characters only for now. **Dark mode only** (no light mode yet, by request).

## Product rules (decided by the user - do not change without asking)
1. **All navigation and main content is English.** Only the learning content is Chinese (reading texts, speaking key vocabulary, Chinese examples). Never put Chinese in menus, headings, buttons or explanations.
2. **One file.** The site must keep working as a single HTML file (it is previewed inside the Claude app). Only split data out if the file passes about 3 MB and performance suffers - and then keep a `--single` build.
3. **Look and feel:** liquid-glass (backdrop-filter), minimal and modern, background `#202020`, royal red `#AB2330` main accent, royal gold `#DAA520` ONLY for special highlights (the A* in the logo), matching orange / purple / yellow for colour coding the four themes (`COL` in `src/content.js`). Fonts Gloock, Schibsted Grotesk, Noto Serif SC. Top bar is a short rounded glass pill (logo, search, hamburger with Speaking / Reading / Writing); on mobile it becomes a short rounded bottom bar with round icons. Home page has three square cards (Speaking, Listening, Reading), **no progress bars**.
4. **Copyright:** never embed text from the set works 《一只叫凤的鸽子》 / 《十七岁的单车》 (or any other copyrighted book/film script). Own-words notes and a "paste your own copy" box (stored in the browser only) are fine. Stories in `content/stories` are the user's own or original.
5. Be honest in the UI: fictional people/data are labelled as fictional in the story text; no invented statistics presented as real.

## Commands
```
pip install -r requirements.txt     # jieba, pypinyin (build only)
npm install && npx playwright install chromium   # tests only
npm run validate     # content checks (schema, glossary coverage, resources)   <- run first
npm run build        # content/ + src/ -> dist/index.html  (+ syntax check)
npm test             # headless smoke test of dist/index.html (desktop + 390px mobile)
npm run all          # all three
npm run serve        # http://localhost:8080
```
`dist/index.html` is committed on purpose, and `build.py` also writes the same file to the repo-root `index.html` because learnhanzi.uk (Cloudflare Pages) serves the repo root. Rebuild and commit both with every content or code change. The old root `app.js`, `data.js` and `style.css` were deleted; do not recreate them.

## Layout
```
src/index.template.html   page shell with {{placeholders}}
src/style.css             all CSS (tokens at top)
src/content.js            static English study content: themes, grammar, phrases, set-work notes, essays, IRP
src/app.js                state, router, renderers, popup, search (vanilla JS, no framework)
content/stories/NNN.json  one reading text per file (schema in docs/CONTENT_GUIDE.md)
content/speaking.json     158 speaking questions, topics, glossary (pinyin + English)
content/hsk_base.json     word -> [pinyin, english, hskLevel] (level 7 = HSK 7-9, 0 = not in HSK)
content/dict_extra.json   extra glossed non-HSK words
content/swaps.txt         "word|easier;alternatives|note" for the Swap button
content/resources.json    Resources page data (NOT yet wired into the app - see ROADMAP)
content/planned/          story backlog (briefs, not yet written)
assets/                   logo data URIs (.b64) and the brand pack PNG
scripts/build.py          the whole build; scripts/validate.py content checks
tests/smoke.js            Playwright smoke test
docs/                     ARCHITECTURE, CONTENT_GUIDE, ROADMAP, DEPLOY, STORY_BACKLOG
```

## How things work (read docs/ARCHITECTURE.md for detail)
- Build injects all data as one JSON blob (`<script id="data">`), then `src/content.js` + `src/app.js` run in a single `<script>`. Router is hash-based (`#speaking/1/1.1a`).
- State is one object `S`, saved to `localStorage['hanzi3']` (vocab bank, notes, marks, passages, read, time, settings). No backend yet: **no accounts or cloud sync**.
- **Dictionary rule that matters:** the popup segments Chinese greedily using only dictionary keys. A non-HSK word is a key only if it has an English gloss (story `glossary` or speaking gloss). Un-glossed compounds are deliberately left out so they split into known parts. `scripts/build.py:seg` must mirror `seg()` in `app.js`.
- Selection popup (Translate / Swap for easier / Add to bank / Save passage) listens to `selectionchange` with a 500 ms debounce so it works with touch selection. Chips (`.chip`) open the same popup on tap.
- Anki export: UTF-8 with BOM, every field quoted, **no header row**, `english,"chinese pinyin"` or reversed.

## Gotchas that already bit us
- `'use strict'` is on: declare every `routes.x`/variable (`const routes={}` etc.).
- Ids contain dots (`q-1.1a`): use `getElementById` or `[id="q-1.1a"]`, never `#q-1.1a`.
- Never call `feed.i++` inside a `.find()` predicate (it ran once per element and skipped stories).
- Pinyin spacing before punctuation is cleaned by regexes in `build.py:py()`; keep full-width and ASCII marks both covered.
- Mobile: grids need `minmax(0,1fr)` or the square cards overflow; check `scrollWidth <= innerWidth` at 390 px.
- Google Fonts are blocked in the cloud sandbox/tests; the CSS must still look fine with fallbacks.
- In the Claude app preview, downloads, `localStorage` and speech may be blocked - there is a Copy CSV button for that reason. Wrap all storage in try/catch.

## Definition of done for any change
1. `npm run all` passes. 2. Looked at screenshots at desktop (1280) and mobile (390, touch) for any UI change. 3. No Chinese in navigation/main English UI. 4. New content passes `npm run validate` with no ERROR and no new glossary WARN. 5. `dist/index.html` rebuilt. 6. Update `docs/` if behaviour or schema changed.

## Working style the user wants
Short answers, finished work, minimal questions. Make the sensible call and say what you chose. UI text in British English. Ask before: changing the colour scheme, adding light mode, adding any third-party service or cost, or embedding copyrighted text.
