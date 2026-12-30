# Content guide - writing stories and other learning content

## Edexcel themes and sub-themes (from the Pearson specification, Issue 5)
| Code | Theme | Sub-theme | Covers |
|---|---|---|---|
| 1A | 1 Changes in contemporary Chinese-speaking society | Family | family structure, generation gap, family planning, population ageing |
| 1B | 1 | Education and work | school life, job opportunities, work-life balance |
| 2A | 2 Chinese culture | Traditions | festivals (Spring Festival, Dragon Boat, Mid-Autumn, Qingming) and customs |
| 2B | 2 | Cultural activities | film, TV, music, reading |
| 3A | 3 Chinese-speaking society in transition | Communication and technology | internet, social media |
| 3B | 3 | Economy and environment | economic development, environmental protection |
| 4A | 4 Impact of the 1978 reform and opening up | Change | wealth gap, megacities, urban migration |
| 4B | 4 | China-UK relations | trade, cultural and educational exchange |
Every story gets `edx` (1-4) and `sub` (e.g. "2A"). Check coverage with the table in `docs/STORY_BACKLOG.md`. Current gaps: 1B, 2B, 4B (and Dragon Boat / Qingming under 2A).

## Story spec
- **Length:** 600-1000 Chinese characters (hanzi, not counting punctuation). `mins` = hanzi / 90, rounded (`validate.py` warns when the label is off by 3+ minutes).
- **Level:** `HSK 3-4` or `HSK 4-5`. Mostly known words; 3-6% new words per text, each glossed. Use Edexcel grammar patterns naturally (虽然...但是, 不但...而且, 把, 被, 越来越, 只有...才, 随着, 一边...一边...).
- **Text types** (vary them, Edexcel Paper 1 uses many): short story, diary, blog, news report, radio script, interview, dialogue, opinion piece, editorial, survey report, explainer, profile, letter, speech.
- **Voice:** natural contemporary Mandarin, simplified characters, full-width punctuation, Chinese quotation marks "" for speech. No pinyin or English inside `body`.
- **Structure:** a headline (`"h"` paragraph, `# ` prefix in drafts) only for blogs, diaries, reports; otherwise plain `"p"` paragraphs of 2-4 sentences. Dialogues: one line per paragraph, `Name：line`.
- **Fiction and data:** people in interviews/stories are fictional - say so in a first line `（说明：……是虚构的，仅供阅读练习。）` for interviews and survey reports. Never present invented numbers as real statistics; use only widely known facts (dates, policies) and phrase figures loosely. If unsure about a fact, rewrite it vaguer or check with a search.
- **Sensitivity:** factual, balanced treatment of hukou, migration, work pressure. No politics beyond what Edexcel themes need.
- **Q&A:** exactly 3 English pairs: (1) gist, (2) a detail, (3) inference or opinion. Answers are one sentence.
- **Glossary:** every word not in the HSK data, every name and place, plus compounds that are hard to guess. Format `[word, english]` or `[word, english, "pinyin"]`. Run `npm run validate` until no "no English meaning" warnings remain.
- **Swaps:** add 3-8 per story to `content/swaps.txt` for words at HSK 5+ that have a true drop-in easier alternative (same grammar). If swapping changes the nuance, say so in the note. Do not add weak swaps.
- **Copyright:** no text from books, films, textbooks, past papers or news sites. Original writing only.
- **IDs:** next free integer. `20` is reserved for the user's truncated story 20 (they will resend it).

## Checklist for a new story
1. Brief from `content/planned/backlog.json` (set `status` to `written` and fill `id`).
2. Write `content/stories/NNN.json` (copy a neighbour as a template).
3. `npm run validate` (fix ERRORs, clear glossary WARNs) -> `npm run build` -> read the story in the built page and tap two words.
4. Add swaps. 5. Reading-time label right. 6. Commit with `dist/index.html`.

## Speaking content
`content/speaking.json` answer structures are `logic` strings: English steps separated by ` -> `, Chinese key terms inline. Every Chinese term used must be in `gloss` with pinyin + English (`validate.py` checks `keys`). Full model answers are still to do (see ROADMAP).

## Resources
`content/resources.json`: each item needs title, https url, `what` (one line), `status` (verified | listed | unverified). Re-verify links before publishing; mark Pearson links `verified` only after opening them.

## Importing article batches
`python scripts/import_articles.py file.json [...]` converts `hanzi-articles-*.json` batches (`articles` array: titleEn/titleZh, theme, subTheme, type, level, minutes, paragraphs, headings, questions, vocab) into `content/stories/NNN.json`. It never overwrites an existing id. `vocab` becomes the glossary, `headings` become `h` paragraphs, `basis` becomes `kind`. Batches 54-101 and 102-117 were imported this way (64 articles, 116 in total). After importing, run `npm run validate`: names and word fragments with no English meaning still show as glossary WARNs for some of these articles.

## Teacher articles ("A-Level Example")
Articles from the teacher's PDFs and booklets, used with the teacher's permission (reported by the site owner, December 2026).
- `typeEn` is exactly `A-Level Example` (the Type filter on Articles uses it), `type` is `课本范文`, `source` is `teacher`, and `ref` names the original (`v1-6.4` = textbook volume I section 6.4, `v2-…` volume II, `d13`/`d14` reading booklets, `fan2-rc-…` Mr Fan's Book 2). Use the tag for nothing else.
- Text is copied word for word, typos included. The usual length and three-question checks are skipped.
- Optional `vocab` (`[word, pinyin, English]`) and `patterns` (`[structure, pinyin, English]`) hold the chapter's vocabulary list and key patterns. They load with the article text.
- `scripts/prerender.js` leaves these articles out of the public search pages.
