# Feature audit (Phase 0)

Audited against `docs/ORIGINAL_FEATURES.md` on 2026-12-17, by reading `src/app.js`, `src/content.js`, `content/` and `docs/ARCHITECTURE.md`. Status is for the site as it stands before the overhaul. "Plan" says what this brief does about it. Final statuses are in the Outcome section at the end.

| # | Feature | Status | Note | Plan |
|---|---|---|---|---|
| 1 | Four theme pages by Edexcel sub-theme | Partial | Four theme pages exist with topics, but topic names are not the official sub-theme names (1A, 1B, ...). | Phase 1: align topic headings to the eight sub-themes |
| 2 | Extensive question banks | Done | 158 questions in `speaking.json`. | - |
| 3 | Model answers | Missing | Questions have answer structures, not full model answers. | Deferred (content work) |
| 4 | Answer progressions | Done | Each question has a `logic` chain of steps. | - |
| 5 | Vocab, phrases, structures per question | Partial | Vocab table per question; no per-question phrases or structures. | Link to Reference pages; rest is content work |
| 6 | Alternative arguments and perspectives | Partial | Only inside the `logic` steps. | Deferred (content work) |
| 7 | Statistics, examples, cultural knowledge | Partial | Only in some structures; deliberately no invented statistics. | Deferred (content work) |
| 8 | IRP section | Done | Presentation structure, source analysis, questions, notes box. | - |
| 9 | Set-work study pages | Done | Both pages exist (own-words notes, paste-your-own-copy box). | - |
| 10 | Theme banks and essay questions | Partial | Essay list is short. | Deferred (content work) |
| 11 | Essay plans | Done | Plans plus a writing box with character count. | - |
| 12 | Plot, characters, relationships | Done | On set-work pages. | - |
| 13 | Quotations and evidence | Partial | Copyright rule: no quotations embedded; own-words notes and a paste box only. | By design |
| 14 | Literary and cinematic techniques | Partial | Notes exist; depth varies. | Deferred (content work) |
| 15 | Analytical vocabulary and structures | Partial | A few in Phrases. | Phase 1: Reference page grouping |
| 16 | Model paragraphs and essays | Partial | One model paragraph per essay at most. | Deferred (content work) |
| 17 | Library of 100-200 stories | Partial | 35 stories, 38 briefs in the backlog. | Deferred (content work) |
| 18 | Story length and engagement | Done | 600-1000 characters each. | - |
| 19 | Vocabulary drawn from A-level themes | Done | Per CONTENT_GUIDE. | - |
| 20 | Difficulty ratings with progression | Partial | `level` text on stories (HSK 3-4, 4-5), no sort or filter. | Phase 1: library filters and sort by level |
| 21 | Highlight text to translate, swap, add to bank | Done | Popup with 500 ms debounce. | Phase 3 upgrades Swap |
| 22 | Reading progress and time | Partial | Read flag and seconds per story exist but are only shown on cards and a hub line. | Phase 4: Account dashboard |
| 23 | Comprehension questions | Done | Three English Q&As per story. | - |
| 24 | AI story generator | Missing | Needs an API key and a cost decision. | Deferred; "coming soon" slot only if it looks clean |
| 25 | Bookmarks, favourite passages, difficult sections | Partial | Star for questions and stories, Save passage exists, listed on the Saved page. No "revisit difficult" flag. | Phase 4: Account page, add a difficult flag |
| 26 | Different story formats | Done | Types in `typeEn` (diary, blog, news, dialogue, ...). | - |
| 27 | Highlight anywhere on the site | Done | Works across `main`; chips open the same popup. | Keep working on every new page |
| 28 | Context-aware translation | Partial | Shows the enclosing sentence and a Google Translate link, not an explanation. | Phase 3: per-word breakdown via dictionary; LLM explain deferred (needs key and cost) |
| 29 | Alternative vocabulary preserving meaning | Partial | 174 curated swaps only. | Phase 3 |
| 30 | HSK level plus Edexcel relevance | Partial | HSK level shown; no Edexcel relevance rating. | Phase 3: relevance flag from speaking glosses, story glossaries and core vocab |
| 31 | Central vocab bank reachable from every page | Partial | Page lives under Reading, not reachable from the main nav. | Phase 1 and 4: Account page, toast links to the bank |
| 32 | Entry stores characters, pinyin, meaning, example, context | Done | Fields c, p, e, x, ctx. | - |
| 33 | Categorise by theme, topic, grammar function, difficulty | Partial | Single free-text `tag` plus HSK level; no filters. | Phase 4: filters by tag, theme and level |
| 34 | Synonyms, antonyms, collocations | Missing | Not stored. | Phase 3: show dictionary-derived similar words in the bank; antonyms and collocations are content work |
| 35 | Edit, organise, import, export vocab | Partial | Edit, delete, JSON backup and restore exist. No CSV import. | Phase 4: add CSV import |
| 36 | Grammar reference from the Edexcel appendix | Partial | A short list of patterns. | Phase 1 Reference page; extending it is content work |
| 37 | Advanced constructions with examples and common mistakes | Partial | Examples yes, mistakes no. | Deferred (content work) |
| 38 | Sentence structure bank | Partial | Within Phrases. | Phase 1: Reference page |
| 39 | Idioms, 成语, linking phrases by purpose | Done | Phrases page is grouped by purpose. | Phase 1: move into Reference |
| 40 | Interactive grammar exercises | Partial | A few gap fills and a word-order game, with no feedback beyond right or wrong. | Phase 1: Practice page; generate gap fills from the grammar list |
| 41 | English to Chinese translation practice | Partial | Items with model answers, no corrections. | Practice page; corrections are content work |
| 42 | Chinese to English translation practice | Partial | Same. | Same |
| 43 | Edexcel-style reading comprehension | Partial | Stories with English Q&As, plus one mini-set. | Practice page |
| 44 | Timed Paper 1 practice | Partial | A 10 minute mini-set using device speech. Not in the 2026 English-question format. | Deferred (needs audio and content) |
| 45 | Personalised dashboard | Partial | Two numbers in the Reading hub. | Phase 4: real dashboard on Home and Account |
| 46 | Site-wide search | Partial | Covers questions, stories, dictionary, bank, notes and grammar. Search box exists in the top bar only on desktop. Does not cover phrases or set-work notes. | Phase 1: add phrases and set works; search icon in both bars |
| 47 | Modern minimalist responsive UI | Partial | Works, but flat. | Phase 2 |
| 48 | Accounts and cloud sync | Missing | Local storage only. | Phase 4: Pages Functions plus D1 plus Google sign-in |
| 49 | Dark mode | Done | Dark only, by request. | - |
| 50 | Settings: pinyin, English, character style | Partial | Pinyin and English toggles on a Settings page; simplified only (no traditional toggle, by decision). | Phase 4: Account settings |
| 51 | Personal notes on questions, stories and vocab | Partial | Notes on questions, stories, essays and set works. Vocab entries have no notes field. | Phase 4: add notes to vocab entries |
| 52 | Anki CSV export | Partial | Works but does not match the spec. It writes a BOM, two fields (`english` and `chinese pinyin`), and a fixed filename. Spec needs three fields, no BOM, mode in the filename, selected entries or all if none ticked. | Phase 4: rewrite to spec; this is a quick win, so it will be done early |

## Summary

- Done: 15 of 52. Partial: 33. Missing: 4 (#3 model answers, #24 AI generator, #34 synonyms and antonyms, #48 accounts).
- Deferred, with reasons:
  - **AI story generator (#24)** and **context-aware LLM explanation (#28)**: need an API key and a cost decision.
  - **Timed Paper 1 with real audio (#44)**: needs recorded audio; the current mini-set stays, labelled as a practice set.
  - **Content work**: model answers (#3), more stories (#17), model essays (#16), extra set works, corrections for translation practice (#41, #42), grammar mistakes (#37).
- Realistic in this brief: navigation (Phase 1), visuals (Phase 2), dictionary Swap and Edexcel relevance (Phase 3), accounts, dashboard, bank filters and import, notes on vocab, Anki spec, settings (Phase 4).

## Outcome (end of Phase 4)

Changed since the table above: 1 (sub-theme headings, Phase 1), 20 (library filters, Phase 1), 21/28/29/30 (dictionary popup, per-word breakdown, dictionary-backed Swap, Edexcel relevance tag, Phase 3), 22/25/31/33 (Account page: bank, filters, bookmarks, difficult flag, dashboard, Phase 4) are now Done. 34 is Partial (dictionary-similar words only; no antonyms or collocations). Still Missing or Deferred: 3, 6, 7, 10, 16 (model answers and content depth), 17 (more stories), 24 (AI story generator, needs key and cost decision) and an LLM explain-in-context for 28.
