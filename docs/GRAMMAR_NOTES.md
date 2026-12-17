# Grammar and idiom data notes (17 Dec 2026)

Data: `content/grammar.json` (id, level 1-4, pattern, pinyin, meaning, explanation, examples[zh, py, en]) and `content/idioms.json` (idiom, pinyin, literal, meaning, usage, example, level, list, group core|beyond). Add rows and rebuild; no layout change is needed. Pinyin was generated with jieba + pypinyin and spot-checked, so a few readings may be off.

## What was cross-checked, and what was not
- The official HSK 3.0 syllabus (GF0025-2021) and the HSK Standard Course books were **not** available offline. The only level data in the repo is `content/hsk_base.json` (HSK 3.0 word bands, 7 = HSK 7-9). Example sentences were checked against it so their words are at or near the card's level; flagged words were reworded.
- All 27 HSK 1, 31 HSK 2, 63 HSK 3 and 71 HSK 4 patterns from the request are present.
- Moved: 虽然……但是…… from HSK 2 to HSK 3 (虽然 is HSK 3 in the 2.0 lists).
- Added (not in the request): HSK 1 word order (time and place before the verb). HSK 2: serial verbs (去……买……), V不V questions. HSK 3: 更/还, 比较, verb + 在/给 + place or person, 有的……有的……, 最好, 对……感兴趣, 刚……就……, 后来 vs 以后, 还没……呢, 咱们 vs 我们. HSK 4: 任何……都……, V得了/不了, A 不如 B, 要不.
- Levels kept as given (HSK 2.0 wins on conflicts) but the HSK 3.0 word list puts these keywords higher, so check them if you teach to 3.0: 毕竟 (5), 一下子 (5), 差点儿 (5), 宁可 (5), 要不 (5), 刚好 (6). Also 难道, 恐怕, 敢 and 千万 are lower (3) in 3.0.

## Idioms
- Tagged from the repo's HSK 3.0 list. Core (HSK 4 or below): 不好意思 (2), 一路平安 (2), 一路顺风 (2), 五颜六色 (4), plus two set phrases found in the list: 另一方面 (3), 一般来说 (4).
- The rest sit in "Beyond HSK 4" with their real band (5-7). 各种各样, 马马虎虎, 三心二意, 名胜古迹, 入乡随俗, 十全十美, 七上八下, 万事如意, 来来往往, 亲眼看见 and 说来说去 are not in the 3.0 list at all. 各种各样 and 马马虎虎 may be HSK 2.0 level 4; the 2.0 lists could not be consulted, so confirm and move them to core if so (change `group` and `level`).
- 亲眼看见 is a plain phrase, not a classical idiom; kept because it was requested.
