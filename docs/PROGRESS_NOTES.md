# Progress notes (for the next session)

## Request in progress: three features (pasted spec, 2026-12-17)
1. **Theme decks** - built, needs browser testing and screenshots.
   - Done: `content/decks.json` (8 decks, 40-47 words each, pinyin, meaning, HSK level, example + English), built from `data/decks_src_*.txt` by `scripts/build_decks.py`; the check report is `data/decks_report.txt`. Theme Decks page (`#decks`, linked from Practice and from the empty bank and flashcard states), Add All / Add Selected / Study This Deck / Tick All New, flashcard deck filter (`CARD.deck`), 20-new-cards-a-day note, deck checks in `scripts/validate.py`, decks in the build blob.
   - Still to do: Playwright tests (adding a deck twice makes no duplicates; existing `S.srs` unchanged; Anki CSV of deck words; Study This Deck limits the queue); desktop and 390px screenshots; docs update.
   - For the user to review: `data/decks_report.txt` lists meaning differences from the site dictionary (the dictionary's 粉丝, 资源 and 富裕 glosses are wrong: bean vermicelli, a county name) and two mainland-vs-dictionary pinyin choices (泄露 xièlòu, 下载 xiàzài). I added 19 compound terms to `content/dict_extra.json` and corrected the pinyin of 单亲家庭 and 电子红包 there.
2. **Passage translation into Chinese** - not started. Blocked on one thing: check the length and difficulty of Pearson's published Paper 2 sample and past papers. If they cannot be opened, ASK the user for one (do not guess). Then: 16 passages with exactly 20 marking points each in `content/passages.json`, a build check, the Practice page with filters, exercise screen (no hints, timer, autosaved draft, Enter during IME composition must not submit), self-marking, saved attempts that sync and back up, Retry Missed Points.
3. **Offline mode** - not started. Service worker with a build-time cache version, manifest check, dictionary cache and Download Full Dictionary button, never cache /api/, Google sign-in or 127.0.0.1:8765, Offline label, Update Available banner, `_headers` for sw.js, missing-voice message for Listening.

## Other notes
- 64 articles (ids 54-117) were imported with `scripts/import_articles.py`; some names/fragments still lack glossary entries (validator WARNs).
- Windows: use `python -X utf8`, and `python` not `python3`.
