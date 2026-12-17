# HA*NZI: overhaul brief for Claude Code

Read `docs/ROADMAP.md`, `docs/CONTENT_GUIDE.md` and the handoff doc first. Then work through the phases below in order. Commit after each phase. Make decisions yourself and note them in `docs/DECISIONS.md`. Only stop to ask if something truly blocks you (for example a credential only Connor can create).

Four goals, in priority order: **(1) coherent organisation, (2) a look that is distinctive and readable, (3) dictionary-backed Swap, (4) accounts and missing features.**

## Phase 0: Audit (do this first, don't skip)

Compare the current site to the 52-item feature list in `docs/ORIGINAL_FEATURES.md` (created from the bundle). Write `docs/FEATURE_AUDIT.md`: one row per item, status Done / Partial / Missing, and a one-line note. Then implement everything marked Missing or Partial that is realistic in this brief, starting with the easy ones. Likely quick wins to check:

- Global search across vocab, stories, questions and notes (#46)
- Bookmarks and favourite passages (#25), personal notes on questions, stories and vocab (#51)
- Reading progress and time tracking, comprehension questions after every story (#22, #23; stories already have 3 English Q&As each)
- HSK difficulty plus Edexcel relevance on vocab and stories (#20, #30)
- Vocab import/export, categorisation by theme, topic, grammar function and difficulty (#33, #35)
- Settings: pinyin visibility, English visibility, theme (#50). Simplified only for now, so don't build a traditional toggle.
- Grammar exercises (gap fills, sentence transformations) from the existing grammar content (#40)
- Idioms, 成语 and linking phrases organised by purpose (#39)
- Dashboard with real progress data (#45)
- The Anki export (#52), spec below

Defer, but leave a clean "coming soon" slot only where it won't look broken: AI story generator (needs an API key and a cost decision), timed Paper 1 listening (needs audio), and anything that is really content work (more stories, model essays). Say which are deferred in the audit.

## Phase 1: Information architecture

The nav is currently inconsistent. Restructure to this and apply it everywhere (desktop top bar, mobile bottom bar):

- **Home** (dashboard summary and a "continue where you left off" card)
- **Speaking** (four theme pages by Edexcel sub-theme, plus IRP)
- **Set works** (《一只叫凤的鸽子》, 《十七岁的单车》; leave the extra Issue 5 works for later)
- **Stories**
- **Practice** (grammar exercises, translation both ways, reading, Paper 1)
- **Reference** (grammar reference, sentence structures, idioms and linking phrases)
- **Search** (icon)
- **Account** (avatar icon, top right on desktop; fifth item on the mobile bottom bar)

Keep the mobile bottom bar short, rounded and icon-led as it is now. Use one consistent page template: title, sub-theme or breadcrumb, content, same spacing everywhere. Remove duplicate or orphaned pages and dead links. Keep the site as one `dist/index.html` for the app shell and content. The dictionary (Phase 3) is the one allowed exception, as lazy-loaded static files.

## Phase 2: Visual overhaul

Goal: vibrant, minimal, readable, and clearly *not* a default AI-generated look. It currently reads flat.

**Keep:** background `#202020`, royal red `#AB2330`, gold `#DAA520` used sparingly for special highlights only, the HA*NZI logo pack, and the WikiNova-style UI elements as a loose reference.

**Direction: ink, lacquer and seal.** Dark lacquered surfaces with real depth. Use 3 to 4 distinct surface levels (page, card, raised, overlay) with subtle borders and soft layered shadows. Red works as 印章-style seal blocks (solid, slightly rotated badges, section markers). Gold appears as hairlines and tiny accents. Add a faint grain or paper texture to the background. Use large low-opacity 汉字 as typographic decoration on page headers, not stock illustrations.

**Colour:** give each of the four themes its own accent (red, orange, purple, yellow, with the yellow clearly distinct from the gold) and use it consistently on that theme's page header, cards, tags and progress bars. This is where the vibrancy should come from.

**Type:** thick, minimal, very readable. Pick one characterful heavy-ish grotesque for Latin text (not Inter, Roboto or Poppins), used at 600 to 700 for headings and 500 for body, and Noto Sans SC at 500 to 700 for Chinese, with `font-display: swap` and system fallbacks. Chinese body text at least 18px with generous line height. Pinyin visibly lighter and smaller than the characters. Keep the font payload sensible and check mobile load.

**Avoid (these read as generated):** purple-to-blue gradients, gradient headline text, emoji as icons, identical rounded cards with the same shadow everywhere, glassmorphism on everything, centered hero with two buttons, excessive pill badges. Use one real icon set as inline SVG (Lucide is fine), consistently sized.

**Accessibility:** `#AB2330` on `#202020` is only about 2.3:1 contrast, so never use it for text. Use it for fills, borders and seals, and use a lighter red tint for any red text. Check all text hits at least 4.5:1. Visible focus states. Add `prefers-reduced-motion` support. Motion should be restrained: short, purposeful transitions only.

Test at 390px and 1280px widths, and take screenshots to check before committing.

## Phase 3: Dictionary-backed Swap

Replace the dependency on the hand-written swap table with a real dictionary, keeping the existing 174 curated swaps as top-priority suggestions.

- Use CC-CEDICT. Build a script that converts it to compact, chunked JSON in `dist/dict/` (for example sharded by first character), loaded lazily on first use and cached in IndexedDB. Convert CEDICT's numbered pinyin to tone marks.
- **Segmentation:** longest-match forward matching over the selected text so multi-character words are handled properly. Context-aware Translate (explaining the phrase and its meaning in the sentence) keeps working and uses the dictionary for the per-word breakdown.
- **Swap candidates:** CEDICT has no synonym data, so generate candidates by finding words with overlapping English glosses (build a reverse English-gloss index), then filter and rank by: same or lower HSK level first, similar part of speech, similar length, and Edexcel relevance. Show each candidate with its pinyin and gloss so Connor can judge it. Always show the HSK level. Be honest in the UI that these are suggestions; never claim a swap is guaranteed to fit the grammar.
- Handle words with no good candidate gracefully ("no simpler alternative found").
- Add the CC-CEDICT attribution (licence is CC BY-SA 4.0) on an About or Credits page and in `docs/LICENCES.md`. Flag that HSK data licensing is still unchecked.

## Phase 4: Accounts and sync

Constraint from the handoff: provider and budget were undecided. Decision for this brief: **Cloudflare Pages Functions + D1**, since the site is already on Cloudflare and the free tier covers this. Sign-in is **Google Identity Services**, with the ID token verified server-side, then an HttpOnly session cookie.

- **Guest mode stays fully working.** Everything is local-first (localStorage or IndexedDB). Signing in syncs and merges local data by per-item `updated_at`, so nothing is lost.
- **Profile:** unique username (3 to 20 chars, letters, numbers, underscore; case-insensitive uniqueness enforced by a `UNIQUE COLLATE NOCASE` index in D1, validated server-side, with a reserved-word and basic profanity block, and live availability check on the client). Profile picture: crop and resize client-side to a small WebP, stored in D1 (cap about 60 KB), with an initials fallback. "Edited daily" means username and picture can each be changed at most once per 24 hours, enforced server-side with a timestamp, and the UI shows when the next change is allowed.
- **Account page** (the avatar icon in the menu bar) is the single home for all personal features: profile, **vocab bank** (including import, export and the Anki button), **progress and dashboard**, reading history, bookmarks, notes, and settings. Remove these from the main nav. Exception: the highlight popup (Translate / Swap / Add to Bank) still works on every page, and its confirmation toast links to the bank.
- Sync scope: vocab bank, progress, bookmarks, notes, settings.
- Create `docs/SETUP_ACCOUNTS.md` with exact steps for the parts only Connor can do: create the Google OAuth client ID, create the D1 database, add the bindings and environment variables in the Cloudflare dashboard, and apply the SQL migration. Write the migration file. Until configured, the Account page should show a clear "sign-in not configured" state, not errors.

## Anki export spec (exact)

Button in the vocab bank: exports the **selected** entries (or all if none selected) as a CSV download.

- **No header row.** The first line is the first card.
- UTF-8, no BOM, comma separated, RFC 4180 quoting for any field containing commas, quotes or newlines.
- Two modes with a toggle next to the button: **English → Chinese** gives `english, chinese, pinyin`; **Chinese → English** gives `chinese, pinyin, english`.
- Filename like `hanzi-vocab-en-zh.csv`.

## Definition of done

- `docs/FEATURE_AUDIT.md` updated with final statuses.
- No console errors; works signed-out and offline for everything except sign-in and sync.
- Existing content (158 speaking questions, 35 stories, swaps, vocab) renders unchanged and no data is lost on migration.
- Screenshots at mobile and desktop widths of: Home, a Speaking theme page, a story with the highlight popup open, the Swap popup, and the Account page.
- A short summary at the end listing what is done, what is deferred, and the exact manual steps Connor still needs to do.
