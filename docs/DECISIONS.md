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
