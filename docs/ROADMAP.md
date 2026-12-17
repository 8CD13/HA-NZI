# Roadmap

Work top to bottom. Each item has acceptance criteria so it can be pasted into Claude Code as a task. Everything must respect CLAUDE.md (English UI, one file, dark glass look, copyright).

## 0. Day-one checks
- `npm run all` passes on a fresh clone.
- Read `docs/ARCHITECTURE.md`; open `dist/index.html`; click every top-level page at 1280 px and 390 px.

## 1. Wire up the new content (small, do first)
**1.1 Resources page from `content/resources.json`.** Replace the hard-coded `RESOURCES` array in `src/content.js`. Sections as glass cards, each item: title (link, opens new tab, `rel="noopener"`), one-line description, small status badge (verified / listed / unverified), tag chips; filter by section. Add the data to the JSON blob in `build.py`. *Accept:* no hard-coded links left; all 33 items render; mobile ok.
**1.2 Story library filters.** Library (`#articles`) gets filter chips: Edexcel theme (1-4 using `edx`), sub-theme (`sub`, English labels from the table in CONTENT_GUIDE), text type (`typeEn`), level; plus "unread only" and sort by length. Show sub-theme tag and `mins` on cards. *Accept:* 35 stories load; filters combine; counts update; state of filters survives navigation.
**1.3 Infinite reading mode** should prefer unread stories, then least recently read, and let the user pick a theme to focus. *Accept:* no repeats until all are read.
**1.4 Reading-time labels.** Stories 1-19 say "10-12 min" but are ~6-8 min of reading. Compute `mins` in `build.py` from hanzi/90 for every story, or ask the user to keep their labels.
**1.5 Attribution page** (footer link "About and credits"): HSK data from complete-hsk-vocabulary, CC-CEDICT definitions (CC BY-SA 4.0 - verify the licences of both before launch and follow their terms), fonts, Pearson materials are linked not copied. *Accept:* page exists, licence text correct after you check the upstream repos.

## 2. Content (can run in parallel; mostly writing)
**2.1 Write the backlog.** 38 briefs in `content/planned/backlog.json` (4B, 2B, 1B first). Follow CONTENT_GUIDE. Target 100 stories, then 150-200 using the same method. Batches of 10, validate each.
**2.2 Story 20.** The user's file ended mid-sentence at story 20 (`如果居民能够`). Ask for the full text and add it as `020.json` (set `source: "user-supplied"`).
**2.3 Model answers.** For each of the 158 speaking questions write a full model answer (150-250 characters) following the existing `logic` steps, with pinyin on demand. Start with the 20 most likely questions per theme. Never reuse text from Pearson papers.
**2.4 Paper 1 mini-set in the 2026 format.** From summer 2026 listening and reading questions are in English (see Pearson amendment). Build 6 practice sets (listening script + reading text + English questions + mark scheme) from original texts. Current `paper1` page predates this.
**2.5 Set works.** Current notes cover 《一只叫凤的鸽子》 and 《十七岁的单车》. Pearson Issue 5 adds *Folding Beijing* (郝景芳) and *Not One Less* (张艺谋 film); the Paper 2 choice rises to 8 works and each has two questions. First assessment is stated as summer 2026 in one place and 2027 in another on Pearson's site. **Ask the user which works their school teaches** before writing notes, own words only.
**2.6 Grammar exercises** from the specification's grammar list (Appendix): 10 items per pattern, with feedback.

## 3. Features needing a backend (Cloudflare Pages Functions)
**3.1 Context-aware translation.** `POST /api/explain {sentence, selection, level}` -> `{pinyin, meaning_in_context, literal, usage_note}`. Use an LLM with a short system prompt; cache in KV by hash; rate-limit per IP; secret key in env. Frontend: in the popup, a "Explain in context" button; local dictionary result still shown first; graceful failure. *Accept:* works offline-degraded; no key in client; cost cap.
**3.2 Accounts and sync.** Options: Cloudflare Access + D1, or email magic link. Sync `S` as one JSON document with last-write-wins per key and a conflict-safe merge for `vocab`. Keep full local-only mode. Ask the user to choose the provider (cost, privacy) before building.
**3.3 AI story generator.** `POST /api/story {theme, sub, level, type}` using the CONTENT_GUIDE as the system prompt; output must pass the same schema checks; show a "generated, not checked" label; allow saving to the reader.

## 4. Polish and quality
- PWA (manifest + service worker) for offline use; icons already in `assets/brand` (see `scripts/make_brand.py`).
- Light mode only if the user asks. Traditional characters toggle (later).
- Accessibility pass: focus order, aria labels, contrast of gold on dark, `prefers-reduced-motion`.
- Performance: if `dist/index.html` passes ~3 MB, add `--split` build that lazy-loads stories, keep `--single` default.
- Test the real touch selection flow on a phone; test the Claude app preview (downloads / storage / speech may be blocked).
- Replace `tests/smoke.js` string checks with fuller flow tests (add-to-bank, import/export, Anki).

## Suggested first prompts for Claude Code
1. "Read CLAUDE.md and docs/ARCHITECTURE.md, run `npm run all`, tell me what you find in three lines."
2. "Do ROADMAP 1.1 and 1.2, then show me desktop and mobile screenshots."
3. "Write the next 10 stories from content/planned/backlog.json (1B and 2B first) following docs/CONTENT_GUIDE.md. Validate, build, test."
4. "Design 3.1 (context translation) as a Pages Function with KV caching; show me the plan and cost before writing code."
