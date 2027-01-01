# Decisions log

## Phase 1: information architecture
- Nav is Home, Speaking, Set works, Stories, Practice, Reference, Search, Account, on the desktop pill and the mobile bottom bar (eight round icons at 2.6rem; fits 390 px).
- Removed the `reading` and `writing` hub pages and the hamburger menu. `order` and gap fill were merged into `#exercises`; translation moved to `#translate`; `#practice` is now a hub.
- Home keeps the three square cards (Speaking, Listening, Reading) with no progress bars. Added "Continue where you left off" (last story or question opened, stored in `S.last`) and a text-only progress summary.
- Every sub-page gets a breadcrumb back to its parent (`PARENT` map in `app.js`), so titles and spacing are consistent.
- `#account` is a hub for now (bank, flashcards, bookmarks, settings, resources). Phase 4 turns it into the full account page.
- The smoke test now crawls every route for dead internal links.
- Pushing: `git push origin main` is on the user's deny list, so commits stay local until the user pushes or changes that rule.

## Phase 2: visual overhaul
- Fonts: Bricolage Grotesque (500 body, 700/800 headings) for Latin, Noto Sans SC (500/700) for Chinese, both `display=swap` with system fallbacks. Gloock, Schibsted Grotesk and Noto Serif SC are gone.
- Four surface levels (`--s0` to `--s3`), layered shadows, a faint SVG grain over the page. Blur is kept only on the top bar, mobile bar and popup.
- Red is used for fills, borders and seals only (white text on `#AB2330` is about 7:1). Red text uses `--rt` (`#f08790`). Theme accents: `#ef7480`, `#f29a4e`, `#b697f2`, and a lime-lemon `#dfe85c` that stays clearly apart from the gold hairlines.
- Seal badges (question ids, step numbers) are solid red, rotated 3 degrees. Gold is limited to hairlines under page titles, stars, HSK tags and Chinese chips.
- Large faint Chinese glyphs sit behind page headers as decoration (`.deco`, `aria-hidden`, not selectable). This follows the overhaul brief and is an exception to the CLAUDE.md rule against Chinese in headings: it is decorative and carries no meaning.
- `prefers-reduced-motion` turns off all transitions. Focus rings are gold.
- Screenshot helper: `node tests/shot.js <dir>`.

## Phase 3: dictionary-backed Swap
- `scripts/build_cedict.py` converts CC-CEDICT to 64 shards (`dict/NN.json`, mirrored in `dist/dict/`), keyed by first character's codepoint mod 64. Pinyin gets tone marks; `see X` entries borrow X's first sense. About 8 MB in total, but a popup only loads the shards for the characters selected (about 120 KB each).
- The page fetches shards on first use and caches them in IndexedDB. From a `file://` page, or offline with no cache, fetch fails and the popup says it is using the built-in word list only.
- Segmentation is longest match (up to 10 characters) over the built-in dictionary plus CEDICT. The built-in dictionary wins for the gloss and HSK level.
- Swap candidates: curated swaps first, then words from the HSK 1-6 list whose English senses match. Ranking uses the same or lower HSK level (hard filter), sense and token overlap, Edexcel theme words, verb/non-verb match and length. The UI says these are suggestions only. Words with no candidate say "No simpler alternative found."
- Edexcel relevance is a tag for words in the speaking glossary or core theme vocabulary ("Edexcel theme word"). Everything else is general.
- Not done: antonyms and collocations (CEDICT has none), and an LLM "explain in context" (needs a key and cost decision).

## Phase 4: accounts, Account page, Anki
- Account (`#account/<tab>`) is the single home for the vocabulary bank, flashcards, bookmarks and difficult passages, notes, reading history, progress dashboard and settings. The old `#vocab`, `#cards`, `#saved`, `#settings` routes are gone. The highlight popup still works everywhere, and its "added" toast links to the bank.
- The dashboard progress bars use the four theme colours. The Home page still has no bars (product rule).
- Sync model: every synced thing has a key (`v:` vocab, `n:` note, `m:` bookmark, `p:` passage, `r:` read, `t:` time, `s:` setting). The client keeps `S.ts[key]` (last change) and `S.del[key]` (deletion time). The server stores one row per key and the newest `updated_at` wins, with tombstones for deletions. Reading time merges by taking the larger value. Guests are unaffected: sync only runs when signed in.
- Backend: Pages Functions in `functions/api`, D1 schema in `migrations/0001_init.sql`. Google ID tokens are verified in the function (RS256 signature against Google's keys, audience, issuer, expiry), then a random session token is stored hashed in D1 and set as an HttpOnly cookie. POSTs also check the Origin header. Only the Google id and display name are stored, not the email.
- Username: 3 to 20 of letters, digits and underscore, `UNIQUE COLLATE NOCASE` index, reserved words and a short profanity list, live availability check. Username and picture can each change once per 24 hours; the first set is free. Pictures are cropped and resized to 128 px WebP in the browser (at most about 55 KB, server limit 60 KB).
- Anki export follows the spec: no header, no BOM, comma separated, quoting only where needed, `hanzi-vocab-en-zh.csv` or `hanzi-vocab-zh-en.csv`, selected words or the whole bank if none are ticked. Fields are `english, chinese, pinyin` or `chinese, pinyin, english`; rows end in `\n`.
- Added CSV import (both Anki orders, header and duplicates skipped), a note field on bank entries, and bank filters by search, theme, HSK level and tag.
- Settings keeps pinyin and English toggles. Theme is dark only and the character style is simplified only, stated in the UI, no toggle built.
- `npm test` now also runs `tests/api.test.mjs`, which exercises the API against in-memory SQLite with a fake Google key (token checks, username rules, cooldowns, sync merging, logout).

## Phase 5: UI round (17 Dec 2026)
- Top bar now has the logo, search, a Home icon, a hamburger and the profile icon. The hamburger opens a dropdown (Speaking, Set Works, Articles, Practice, Reference) that closes on outside click, Esc and link click. On mobile the bottom bar is Home, Menu, Search, Profile and the dropdown opens above it.
- "Stories" is now "Articles" in all visible text. The route is now `#articles` (old `#stories` links redirect); `content/stories` is unchanged.
- Title case is applied by `tcPass()` in `app.js` after every render (headings, buttons, tags, card titles, option labels, bold section labels, label-style summaries). It skips Chinese, body copy and questions. Small words (a, an, the, and, but, or, of, in, on, to, for, with, at, by) stay lowercase unless first or last, or after a colon.
- Answer structures live in `content/answer-structures.json` (n, zh_title, en_title, zh, py, en, use) and render as a collapsed table on the Speaking page; add rows to the file and rebuild.
- Essay plans moved onto Set Works, grouped under each set work. The work pages no longer repeat them. `#essays` redirects to `#setworks`.
- Article sort: newest, oldest, theme, easiest, hardest, shortest, longest, title, unread. Works with the theme filter. Difficulty is the first HSK number in `level`; length is `mins`.
- Swap for easier now rewrites the text in the article, in gold. A swap is stored as `[offset in original paragraph, original word, replacement]` in `S.swaps["<id>:<paragraph>"]`, so the original is always recoverable; clicking the gold word undoes it. Swaps persist in localStorage and sync.
- Flashcards: built in. SM-2 style (Again 10 min, Hard x1.2, Good, Easy), 20 new cards a day, state in `S.srs[word]`, synced. Keys: space, 1-4.
- Anki: AnkiConnect push, see `docs/ANKI.md`.
- Background: an SVG isometric grid (52x30 tile) on `body:after`, masked by a radial gradient centred on the big `.deco` character (`placeGlow()` sets `--dx --dy --dr`).
- Profile icon: custom uploaded picture if set, else the Google picture (stored from the sign-in token as setting `s:gpic`, so other devices get it), else first letter of the name; generic icon when signed out or if the picture fails to load.
- Username lock: a lock icon (tooltip with the unlock time) replaces Save while the 24 hour limit applies.
- Sync keys: v vocab, n notes, m bookmarks, p passages, r read, t time, s settings (py, en, ankiMode, gpic), plus new `w` (swaps) and `c` (flashcard schedule). `functions/api/sync.js` accepts `[vnmprtscw]`, so deploy the functions together with the site. Not synced on purpose: the pasted copy of the set work (browser only, copyright), list filters and the "continue" pointer (removed).
- `tests/features.test.js` runs two browser contexts against a fake in-memory API to check a second device receives the data.

## Phase 6: logo pack, reference, practice (17 Dec 2026)
- Logo pack (`assets/brand/logopack.jpeg`, a JPEG on cream) is cut by `scripts/make_brand.py` (needs pillow and numpy, not needed to build the site). Outputs: wordmark, icon, lockup (A | HANZI) as transparent PNGs in dark and light-ink (`*-light.png`, ink swapped to off-white for the dark site) variants; pill; black, red and gold tiles; favicons 16/32/48/192/512, ICO, Apple touch icon (opaque), maskable 512 and a 1200x630 OG image. Chosen: lockup-light for the header, the A icon for the mobile Home button, the red tile for all favicons. The cream tile was dropped (it is nearly invisible on its background). The pack is only 1248 px wide, so the 512 px icons are upscaled and soft; supply a higher resolution original for crisper ones.
- Small copies (`embed-lockup.png`, `embed-icon.png`, `favicon-32.png`) are base64-embedded so the single file still shows the logo; apple-touch, manifest and OG files are linked from `assets/brand/` (also copied to `dist/assets/brand`). `manifest.webmanifest` is written by `build.py`.
- Infinite Reading: one article at a time, order shuffled once per visit (`INF` in app.js), completed articles never shown, a new shuffle only after all have been shown. The Next Article button has a conic-gradient liquid border (`@property --ang`), static under reduced motion.
- Background: extra red radial spots (low opacity, at the page edges) on top of the existing top-left glow; fewer and smaller on mobile.
- Red text uses #e8737e: plain #AB2330 on #202020 is only about 2.3:1, #e8737e is about 6:1 on the page and above 4.5:1 over the red glows. Gold is only the A*.
- Reference is now inside Practice: Reading Comprehension and Reference first, then In Development (muted, dashed cards with a tag). `#reference` and `#words` redirect to `#practice`. Theme Vocabulary was removed from the UI; `CORE` data stays because it drives the Edexcel theme-word tags in the dictionary popup.
- Grammar and Idioms pages read `content/grammar.json` and `content/idioms.json` (see `docs/GRAMMAR_NOTES.md`). Level colours: HSK 1 mint, 2 sky, 3 apricot, 4 orchid (kept apart from the four theme colours and gold).
- Listening: Normal (speech rate .85, as before) and Slow (.64, 0.75x of normal) toggle on every task; stored as setting `s:slow` and synced. Audio is device text-to-speech, so pitch is natural.

## Phase 7: exercises, gold favicon, slow listening (17 Dec 2026)
- `content/exercises.json` (60 gap-fill sets x 5, 100 reorderings) is injected as `D.ex`. Practice has Gap Fill and Sentence Ordering cards; `#exercises[/gap|order][/t1|1A|mixed]` lists sets with theme, sub-theme and difficulty filters, Random Mix (10) and Retry Mistakes; `#exercise/<kind>/<setId|mix|retry>` runs a set. The old built-in grammar exercises (`GAPS`, `ORDER`) were removed.
- Reorderings have no sets or difficulty in the source, so they are grouped into sets of 6 per sub-theme, sorted by sentence length; difficulty 1-3 is the length tercile.
- Gap fill compares NFKC-normalised, whitespace-stripped text against `accepted[]`. Ordering compares the joined chunks against each joined `accepted[]` array. Chunks work by tap everywhere; drag and drop also works on desktop.
- Grammar tags link to `#grammar/<id>` by fuzzy matching against the Grammar Patterns card patterns (about 60% match; unmatched tags are shown as plain text). Story pages and Speaking theme pages link to "Practise This Theme / Sub-Theme".
- Sync: set results are `x:<setId>` and mistakes `y:<questionId>` records (server key regex now `[vnmprtscwxy]`). Signed-out users keep them in localStorage.
- Header shows the A icon only (links home); favicons, Apple icon and manifest icons are cut from the gold tile.
- Slow listening: Chrome's network Chinese voices ignore `rate`, so say() now prefers an on-device zh voice, uses rate 0.5 (against 0.85), and speaks Slow clause by clause.

## Geometry v2 (19 Dec 2026)
Colour and liquid glass unchanged. Shape follows role: capsule only for the nav bar and avatar; radius tokens `--r-xs/sm/md/lg/full` (4/8/12/16/999), control height 40px. Filters are one component, `FilterMenu` in `src/app.js` (`fmHTML`): trigger plus checkbox menu, nothing ticked means no filter, Escape closes. Used on Articles (Theme, Level, Type), the Speaking theme page (Show, Jump to Topic) and the vocab bank. Articles are single-column rows with hairlines and one muted metadata line. Not yet moved over: the Exercises, Listening and Translation pill rows, and Resources (not wired into the app yet). Brief: `Downloads/design-geometry-v2.md`.

## Toolbar, History and bank matching (19 Dec 2026)
- Selection box: no Translate button (the translation is the default content; "Swap for easier" toggles back to it). Touch devices (`pointer:coarse`) never auto-open it: it opens on a tap of a Chinese word or of the current selection (remembered at pointerdown), and closes on a tap elsewhere. Desktop still opens on highlight. The box is `position:fixed`, placed below the selection (above if there is no room, never over it), draggable by its grip (pointer events, `touch-action:none`, selection untouched), clamped on scroll/resize/rotation. After a drag it keeps its position, and extending the selection refreshes its content.
- History: sync key `h:<page>` (server regex updated). Recorded only for routes in `HIST_PAGES` (speaking theme pages, article pages, Infinite Reading articles, set work pages, IRP, grammar, idioms, translation, listening, Paper 1). Max 15, newest first, revisits move the entry up, pages seen within 60 s are not re-stamped. Signed-out users get a local-only history that starts syncing on sign-in. The old "Reading history" tab is now "Reading time".
- Bank matching (`bankMatches`): same characters; one contains the other (shorter 2+ characters); same pinyin with different characters (4+ letters). Single adds prompt (Replace keeps date added, notes and flashcard progress; Keep existing cancels). Batch adds (Add all, import, theme decks) skip only exact duplicates so they never raise dozens of prompts.
- Update (touch): native text selection is switched off in the reading text on `pointer:coarse` devices; a tap marks the phrase with a gold box and the toolbar's `+` button extends it by the next word. On Speaking question headings, clicking the Chinese (touch or mouse) opens the toolbar and does not expand the question; the pinyin, English and the area below still do.

## HANZI handoff bundle (19 Dec 2026)
Source: `Downloads/HANZI_handoff_bundle` (teacher-made notes plus exam-board material). Kept to the A-level set works the user cares about (A Pigeon Called Feng, Beijing Bicycle); material for other set works was skipped.
- `content/studynotes.json` (hand-structured from the teacher documents; pinyin is added at build time): Useful Phrases page now has connectives by purpose, 45 essay phrases, conversation phrases and answer frames; new `#topicnotes` (education and family pros/cons, topic map, model answers, practice questions) and `#setnotes` (essay method, literature and film vocabulary, Pigeon question bank and high-mark sample, Beijing Bicycle essay points). IRP page gets starter research topics. All reachable from Practice > Reference, Set Work pages and (for Phrases) existing links; none are in the hamburger menu or on the home page.
- `content/grammar-practice.json`: 28 gap-fill sets (166 sentences) parsed from the teacher grammar booklet, shown under the Exercises Topic menu as "Edexcel Grammar List". Only the booklet answer is accepted and the word choices are printed after each sentence.
- Not used: Pearson papers and mark schemes, HSK textbook and exam pages, published film reviews, the NYT interview, the Y12 literature booklet and other set works. They are copyright material or outside scope. Notes on Beijing Bicycle and Pigeon are in my own words.
- Topic Notes (update): Education and family are grouped under "Topic Explanations", every bullet has pinyin and an English translation, topic-map boxes open the selection toolbar with the gold box, the practice questions are removed, and Topic Notes is linked from the Speaking hub and Practice. Essay Toolkit sections fold (`details.sec`, open by default; the jump menu re-opens a folded target).

## Pigeon page: story, exam questions, quotation bank
- `content/pigeon-text.json`: the full story (Chinese in 7 numbered sections, English by sentence pair), embedded as `D.pigeon`. Never abridge or alter it; it is only split into sentences for display. The credit line and translation notice always show on the page. Sentences were paired automatically (length and name matching), so a few pairs in fast dialogue may sit a line off.
- `content/pigeon-questions.json`: past Section B Question 2 titles (2021 to 2025, from the published papers; the 2019 and 2020 series were not available), 10 predicted titles, and a bank of 25 quotations (stored as story line numbers, so the Chinese and the published English are read from the story text). Each question lists five quotations, reused across questions. English renderings of the question titles are our own.
- UI: "Exam Questions" and "Read the Story" fold away. Clicking a sentence or quotation marks it in the gold box style and shows the English.

## Retheme: warm splashes and liquid glass (requested)
- Three blurred red/orange splashes (`.sky`) sit behind the page, drift on their own and ease toward the pointer (about half a second to catch up). Reduced motion freezes them. The isometric grid and the big top-right character stay.
- Cards, sections, bars and popups are translucent "liquid glass" (soft gradient, blur and saturation, light top edge). Long question lists use the gradient without blur for speed.
- Home has four squares (Speaking, Listening, Reading, Writing; Writing uses the theme 4 yellow-green and links to Set Works). Each has a rotating liquid border in its theme colour plus its corner colour wash.

## Bank folders
- New words land in "Unsorted" (no bank). Custom banks (`S.banks`, sync key `k:<id>`) are made from the bank page or the selection bar. A word can sit in several banks (`v.bk` is a list of ids, synced with the word). Deleting a bank never deletes words.
- Ticking words shows a glass selection bar at the bottom: count, Delete All (asks first), Add to Bank (tick banks, or create one), Export CSV, Study (flashcards limited to the ticked words, `CARD.set`). Viewing one bank also offers Study This Bank, Rename and Delete Bank.
- Adding a theme deck creates (or reuses) a bank named after the deck; words already in the bank are added to it without touching their review progress.
- `functions/api/sync.js` now accepts the `k` key type.

## Practice filters
- Translation (topic, level), Listening (theme, level), Grammar and Idioms (level) and Infinite Reading (theme) use the shared FilterMenu checkboxes instead of rows of pills. Results refresh in place so the menu can stay open. Two-option choices (translation direction, playback speed) stay as small segmented toggles.

## Bank colours, footer, username
- Banks carry an optional colour (`col`); empty means auto, a shade of the bank's theme colour (`th` for deck banks, else the commonest theme among its words). Unsorted and All stay glass. The colour picker (swatches plus Auto) is under Colour when a bank is open; Autocolour All resets every bank.
- The footer shows "Got suggestions? Contact help@learnhanzi.uk".
- Account: the username box is hidden behind a Change Username button; the 24-hour lock still disables it and shows the lock icon.

## Home phrase, email link, scroll
- "Phrase to try" picks one of 100 sentences in `content/phrases100.json` per page load (random, never the same as the last visit; last index kept in this browser). The set is our own exam-style sentences across the four themes, argument phrases and set-work phrases.
- The footer email is a larger tap target and tapping it also copies the address (mail apps are blocked in some previews).
- Re-rendering the page you are on keeps your scroll position; exercises and Infinite Reading still start at the top.

## Mobile bar position (Dec 2026)
The mobile bar stays at the bottom everywhere except the home page. There it sits at the top while unscrolled and glides to the bottom once scrolled (more than 8px). `html.home` is set by `route()` and `html.scrolled` by `barPos()` in `src/app.js`; the menu and search box follow the bar.

## Blood Orange (31 Dec 2026, requested)
Replaces every colour above; shapes, glass, fonts, grain, glyphs and fire borders are unchanged.
- HA*NZI now uses Forever's Blood Orange scheme (ForeverHub, `brand/brand-guide.md`). Tokens are at the top of `src/style.css`: `--red` `#C92A1E` (white text on it is 5.5:1), `--rt` `#FF8A5C` for text, `--gold` `#FFA82E`, `--blood` (the brand gradient, for the line under titles) and `--fire` (the turning border).
- Themes 1 to 4 are scarlet `#FF6B57`, orange `#FF9152`, amber `#FFB13B` and apricot `#FFD6A3`, told apart by lightness as well as hue. All are above 5:1 on the glass. HSK 1 to 4 use the same four, light to deep.
- The four home tiles share one fire border; only the icon, title and corner wash differ.
- Background: `#0b0807` with Blood Orange waves across the whole page (glow, ribbons and fine lines), drawn as SVG by `scripts/make_waves.py`. The isometric grid, `placeGlow()` and the pointer-following code are gone. The waves drift slowly in CSS, on the static pages too, and stand still under reduced motion.
- The A* on the home page is a moving Blood Orange gradient.
- Nunito, Forever's font, replaces Bricolage Grotesque everywhere. Both files are self-hosted: `nunito-latin-ext` holds the pinyin tone marks. Chinese stays in Noto Sans SC.
- Kept: green for correct answers, the teal, blue, pink and grey bank swatches (people choose those as labels), and the logo.
- Page colour changes must also go in ForeverHub's `public/tree.js` (`bg`), then run `node arrive/make.mjs` there, so that the opening animation from 8cd.org still matches.

## Forever Accounts (31 December 2026)
- Replaces the site's own Google sign-in, usernames and pictures (Phase 4, and the username lock and Google picture notes above). They are managed on Forever Hub, 8cd.org. How it works: docs/SETUP_ACCOUNTS.md.
- Items moved to `hanzi_items` in the shared accounts database. The sync model is unchanged. A new sign-in fetches the whole account once; only changes never sent before are pushed, so changing account on a shared device does not copy one person's work to the other.
- The profile icon is the Forever Account's picture, else its fruit. `FACES` in `src/app.js` must match the Hub's list.
- Old accounts are carried over at first sign-in, and the old copy is kept.
