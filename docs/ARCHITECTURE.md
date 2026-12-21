# Architecture

## Build
`scripts/build.py`: loads `content/stories/*.json`, `content/speaking.json`, HSK base + extra dictionary, `swaps.txt` -> builds the dictionary (rules in CLAUDE.md) -> one JSON blob -> replaces `{{DATA}}`, `{{STYLE}}`, `{{CONTENT_JS}}`, `{{APP_JS}}`, logos in `src/index.template.html` -> writes `dist/index.html`. Article bodies and questions go to `packs/stories/<id>.json`, their plain text to `packs/search.json`, and the listening clips to `packs/listening.json`; the app fetches them on demand (`getPack` in `app.js`) with a content hash in the URL, and `_headers` caches them for a year. `--single` inlines them all into `dist/single.html`. Icons are inline SVG paths: the `ICON` map in `app.js` is read by the build and `__name__` markers in the template are replaced.
Story fields `glossary`, `source`, `notes` are stripped from the shipped blob; `sub` and `edx` are kept.

## Data schemas
**Story** (`content/stories/NNN.json`): `id` (int, matches filename), `title` (zh), `en` (English title), `type`/`typeEn`, `theme` (zh tags), `themeEn` (English tags), `edx` (1-4 Edexcel theme), `sub` (1A..4B sub-theme), `level` ("HSK 3-4"), `mins` ("6 min"), `body` (`[["p"|"h", text], ...]`), `qa` (`[[english question, english answer] x3]`), `glossary` (`[[word, english, optional pinyin]]`), `source` (`user-supplied` | `claude-original`), optional `notes`.
**Speaking** (`content/speaking.json`): `themes` {1..4: name}, `topics` {theme: [{name}]}, `qs` [{id "1.1a", th, n "1.1", zh, py, en, logic ("step -> step -> ..." English with Chinese terms), keys (glossary terms), qw (extra hard words from the question), topic (index)}], `gloss` {term: [pinyin, english]}.
**Dictionary**: `{word: [pinyin, english, hskLevel]}`; level 1-6, 7 = HSK 7-9, 0 = not in the lists.
**Swaps**: `{word: [[easier alternatives], note]}`.

## Runtime state (`localStorage['hanzi3']`, object `S`)
`vocab[]` {c, p, e, x (example), ctx, tag, lv, t}, `notes{key:text}`, `marks[]` (bookmarks, keys like `q:1.1a`), `passages[]` (saved passages), `read[]` (finished story ids), `time{storyId:seconds}`, `py`/`en` (visibility toggles), `pig` (user's own pasted set-work text), `edit`.
Any schema change needs a migration in the `Object.assign(S, ...)` load code (keep old keys working).

## Routes (hash router, `routes.name(arg1,arg2)`)
home, speaking[/theme[/qid]], irp, setworks, pigeon, bicycle, essays, stories[/id], infinite, practice, exercises, translate, listening, paper1, reference, grammar, phrases, words, account, vocab, cards, saved, resources, settings. See docs/DECISIONS.md. Search (`#q`, mobile `#mq`) indexes questions, stories, dictionary and saved items.

## Popup (`selectionchange`)
Selection -> greedy segmentation (`seg`) -> for each word pinyin/meaning/HSK level; sentence = enclosing sentence; actions: Translate (word breakdown + Google Translate link), Swap (`SW` table; replaces text in place), Add to bank (stores sentence as `x`, source as `ctx`), Save passage.

## Known limitations
No accounts/sync; translation is dictionary-based (no context-aware AI yet); story labels `mins` for stories 1-19 say "10-12 min" but the texts are ~6-8 min; auto pinyin can be wrong on rare words; Paper 1 mini-set is not in the 2026 English-question format; speaking "answers" are structures not full model answers.
