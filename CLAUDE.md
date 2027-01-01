# HA*NZI - project guide for Claude Code

An all-in-one **Edexcel A-level Chinese (9CN0)** revision site for one student (Connor, Oxbridge applicant). Built as **one self-contained `dist/index.html`**, deployed by GitHub upload to **Cloudflare Pages**. Simplified characters only for now. **Dark mode only** (no light mode yet, by request). Accounts (Forever Accounts, run by 8cd.org) and sync are optional; guests keep everything in the browser.

## Product rules (decided by the user - do not change without asking)
1. **All navigation and main content is English.** Only the learning content is Chinese (reading texts, speaking key vocabulary, Chinese examples). Never put Chinese in menus, headings, buttons or explanations. One exception: large faint decorative glyphs behind page headers (`.deco`, `aria-hidden`).
2. **Small first load, with a one-file build.** The deployed site is `index.html` plus `packs/` (article text, search text, listening clips), fetched when needed, for weak signal. `build.py --single` must keep producing `dist/single.html` with everything inline (used for the Claude app preview and `file://`).
3. **Look and feel (Forever's Blood Orange, see "Blood Orange" in docs/DECISIONS.md):** background `#0b0807` with drifting Blood Orange waves (`scripts/make_waves.py`; nothing follows the pointer, no straight lines) and grain, four surface levels, liquid glass. Red `#C92A1E` (`--red`) for fills, borders and seal badges, always under white text; orange `#FF8A5C` (`--rt`) for coloured text and links; amber `#FFA82E` (`--gold`) for stars, HSK tags, markers and the A* on the home page. Every fire border uses the one gradient `--fire`. Four theme colours from scarlet to pale apricot (`COL` in `src/content.js`). No purple, pink, mint or yellow-green; green only means a correct answer. No isometric grid. Fonts: Nunito (Latin and pinyin) and Noto Sans SC (Chinese, which Nunito does not have). Top pill: logo, search, home icon, hamburger (Speaking, Set Works, Articles, Practice; Reference lives inside Practice), profile icon; mobile bar: home, menu, search, profile (at the bottom, except on the unscrolled home page, where it starts at the top and glides down on scroll). "Stories" is called Articles in the UI. Titles use title case (`tcPass` in app.js). Home has three square cards (Speaking, Listening, Reading), **no progress bars** (the Account dashboard may have them).
4. **Copyright:** never embed text from any copyrighted book or film script. One exception: the story text and English translation in `content/pigeon-text.json` (shown only on the Pigeon page, always with its credit line, never abridged or altered). Do not add text from 《十七岁的单车》 or any other work. Own-words notes and a "paste your own copy" box (stored in the browser only) are fine. Stories in `content/stories` are the user's own or original, except the teacher's resources (`typeEn` "A-Level Example", `source` "teacher"): the user's teacher made them and allowed their use on the site without credit (told to us by the user, December 2026). Copy them word for word, keep that tag ONLY for articles from the teacher's PDFs and booklets, and keep them inside the app (never on the static search pages). Pieces in those booklets that look like someone else's published work are not covered.
5. Be honest in the UI: fictional people/data are labelled as fictional in the story text; no invented statistics presented as real.

## Commands
```
pip install -r requirements.txt     # jieba, pypinyin (build only)
npm install && npx playwright install chromium   # tests only
npm run dict         # rebuild dict/ shards from CC-CEDICT (data/cedict_raw, git-ignored)
npm run validate     # content checks (schema, glossary coverage, resources)   <- run first
npm run build        # content/ + src/ -> index.html + packs/, static search pages (prerender.js), dist/single.html
npm test             # smoke test + API test + tests/features.test.js (two-device sync, menu, swap, flashcards)
npm run all          # all three
npm run serve        # http://localhost:8080
```
`dist/index.html` is committed on purpose, and `build.py` also writes the same file to the repo-root `index.html` because learnhanzi.uk (Cloudflare Pages) serves the repo root. Rebuild and commit them, with `packs/` and the static pages (`speaking/`, `articles/`, `set-works/`, `practice/`, `about/`, sitemap and Cloudflare files), on every content or code change. Public static pages must never include the novel text or its quotations (docs/SEO.md). The old root `app.js`, `data.js` and `style.css` were deleted; do not recreate them.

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
content/listenings.json (478 clips), translations.json (490 items)  Listening and Translation pages; level 4 = the teacher's A-Level Passages
audio/                    33 recordings for level 4 clips (24 kbps mono), copied to dist/audio, fetched only when played
content/grammar.json, idioms.json, answer-structures.json   Reference and Speaking data (docs/GRAMMAR_NOTES.md)
assets/brand/             logo pack, cut by scripts/make_brand.py (pillow, numpy)
content/swaps.txt         "word|easier;alternatives|note" for the Swap button
content/resources.json    Resources page data (NOT yet wired into the app - see ROADMAP)
dict/ (+ dist/dict/)      64 CC-CEDICT shards, fetched lazily by the popup
functions/api/            Cloudflare Pages Functions (Forever sign-in, sync) on D1
migrations/               D1 schema; how accounts fit together in docs/SETUP_ACCOUNTS.md
content/planned/          story backlog (briefs, not yet written)
assets/                   logo data URIs (.b64) and the brand pack PNG
scripts/build.py          the whole build; scripts/validate.py content checks
tests/smoke.js            Playwright smoke test
docs/                     ARCHITECTURE, CONTENT_GUIDE, ROADMAP, DEPLOY, STORY_BACKLOG, DECISIONS, ANKI, SETUP_ACCOUNTS
```

## How things work (read docs/ARCHITECTURE.md for detail)
- Build injects all data as one JSON blob (`<script id="data">`), then `src/content.js` + `src/app.js` run in a single `<script>`. Router is hash-based (`#speaking/1/1.1a`).
- State is one object `S`, saved to `localStorage['hanzi3']` (vocab bank, notes, marks, passages, read, time, settings). Signing in with a Forever Account syncs it to D1 via `functions/api` (newest change per key wins; see "Forever Accounts" in docs/DECISIONS.md).
- **Dictionary rule that matters:** the popup segments Chinese greedily using only dictionary keys. A non-HSK word is a key only if it has an English gloss (story `glossary` or speaking gloss). Un-glossed compounds are deliberately left out so they split into known parts. `scripts/build.py:seg` must mirror `seg()` in `app.js`.
- Selection popup (Translate / Swap for easier / Add to bank / Save passage) listens to `selectionchange` with a 500 ms debounce so it works with touch selection. Chips (`.chip`) open the same popup on tap.
- Anki export: no BOM, **no header row**, comma separated, quote only where needed, `english,chinese,pinyin` or `chinese,pinyin,english`.

## Gotchas that already bit us
- Windows: the npm scripts use `python`, not `python3`.
- `git push origin main` deploys the live site (Cloudflare Pages). Pushing is allowed via `.claude/settings.local.json`.
- `'use strict'` is on: declare every `routes.x`/variable (`const routes={}` etc.).
- Ids contain dots (`q-1.1a`): use `getElementById` or `[id="q-1.1a"]`, never `#q-1.1a`.
- Never call `feed.i++` inside a `.find()` predicate (it ran once per element and skipped stories).
- Pinyin spacing before punctuation is cleaned by regexes in `build.py:py()`; keep full-width and ASCII marks both covered.
- Mobile: grids need `minmax(0,1fr)` or the square cards overflow; check `scrollWidth <= innerWidth` at 390 px.
- Google Fonts are blocked in the cloud sandbox/tests; the CSS must still look fine with fallbacks.
- In the Claude app preview, downloads, `localStorage` and speech may be blocked - there is a Copy CSV button for that reason. Wrap all storage in try/catch.

## Definition of done for any change
Small style or wording changes: build, screenshot and the relevant test only (`npm test -- features`); run everything before bigger pushes.
1. `npm run all` passes. 2. Looked at screenshots at desktop (1280) and mobile (390, touch) for any UI change. 3. No Chinese in navigation/main English UI. 4. New content passes `npm run validate` with no ERROR and no new glossary WARN. 5. `dist/index.html` rebuilt. 6. Update `docs/` if behaviour or schema changed.

## Working style the user wants
Short answers, finished work, minimal questions. Make the sensible call and say what you chose. UI text in British English. Ask before: changing the colour scheme, adding light mode, adding any third-party service or cost, or embedding copyrighted text.
