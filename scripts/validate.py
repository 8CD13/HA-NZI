#!/usr/bin/env python3
"""Content checks. Run before every build:  python3 scripts/validate.py   (exit 1 on errors)

Errors  : broken schema, duplicate ids, missing English, empty bodies, bad swaps, bad resource links.
Warnings: words with no English meaning (add them to the story's "glossary"), short stories, label mismatch.
"""
import json, re, sys
from pathlib import Path
import jieba
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build
ROOT = Path(__file__).resolve().parent.parent
ZH = re.compile(r'[\u4e00-\u9fff]'); ONLY = re.compile(r'[\u4e00-\u9fff]+')
errs, warns = [], []
E_ = lambda m: errs.append(m); W_ = lambda m: warns.append(m)
jieba.setLogLevel(60)

hsk = json.loads((ROOT / 'content/hsk_base.json').read_text(encoding='utf-8'))
extra = json.loads((ROOT / 'content/dict_extra.json').read_text(encoding='utf-8'))
spk = json.loads((ROOT / 'content/speaking.json').read_text(encoding='utf-8'))
known = set()

# ---------------- stories
REQ = ['id', 'title', 'en', 'type', 'typeEn', 'theme', 'themeEn', 'edx', 'level', 'mins', 'body', 'qa']
ids, unknown_all, stories_loaded = [], {}, []
for f in sorted((ROOT / 'content/stories').glob('*.json')):
    try:
        s = json.loads(f.read_text(encoding='utf-8'))
    except Exception as e:
        E_(f'{f.name}: invalid JSON ({e})'); continue
    n = f.name
    for k in REQ:
        if k not in s: E_(f'{n}: missing field "{k}"')
    if 'id' not in s: continue
    ids.append(s['id'])
    if f.stem != f'{s["id"]:03d}': E_(f'{n}: filename must be {s["id"]:03d}.json')
    if s.get('edx') not in (1, 2, 3, 4): E_(f'{n}: edx must be 1-4')
    if not s.get('en') or ZH.search(s.get('en', '')): E_(f'{n}: English title missing or contains Chinese')
    if any(ZH.search(t) for t in s.get('themeEn', [])): E_(f'{n}: themeEn must be English only')
    ex = s.get('typeEn') == 'A-Level Example'   # teacher resources are copied as printed: any number of questions, any length
    if len(s.get('qa', [])) < 3 and not ex: E_(f'{n}: needs >= 3 English comprehension Q&As')
    for q in s.get('qa', []):
        if len(q) != 2 or not q[0].strip() or not q[1].strip() or (not ex and (not re.search('[A-Za-z]{3}', q[0]) or not re.search('[A-Za-z]{3}', q[1]))): E_(f'{n}: Q&A must be [English question, English answer] (quoting a few Chinese terms is fine)')
    body = s.get('body', [])
    if not body or any(b[0] not in ('p', 'h') for b in body): E_(f'{n}: body must be [["p"|"h", text], ...]')
    text = ''.join(t for _, t in body)
    if '\n' in text or '**' in text: E_(f'{n}: stray markdown/newlines in body')
    han = len(ZH.findall(text))
    if han < 450 and not ex: W_(f'{n}: only {han} Chinese characters (target 600-1000)')
    est = round(han / 90)
    m = re.findall(r'\d+', s.get('mins', ''))
    if m and abs(int(m[-1]) - est) > 3 and not ex: W_(f'{n}: label "{s["mins"]}" but ~{est} min at 90 chars/min')
    for g in s.get('glossary', []):
        if len(g) < 2 or not ONLY.fullmatch(g[0]) or ZH.search(g[1]): E_(f'{n}: bad glossary entry {g}')
    for k in ('vocab', 'patterns'):
        if any(len(x) != 3 or not all(isinstance(y, str) and y.strip() for y in x) for x in s.get(k, [])): E_(f'{n}: bad {k} entry (need [text, pinyin, english])')
    stories_loaded.append(s)
if len(ids) != len(set(ids)): E_('duplicate story ids')

# words the popup could not explain: after splitting into dictionary words, some part has no English
D = build.build_dict(stories_loaded, spk)
for s in stories_loaded:
    for w in {w for _, x in s['body'] for w in jieba.cut(x) if ONLY.fullmatch(w)}:
        if any(not D[u][1] for u in build.seg(w, D)) and not any(g[0] == w for g in s['glossary']):
            unknown_all.setdefault(f'{s["id"]:03d}.json', set()).add(w)

# ---------------- speaking
qids = set()
for q in spk['qs']:
    if q['id'] in qids: E_(f'duplicate question {q["id"]}')
    qids.add(q['id'])
    for k in q['keys']:
        if k not in spk['gloss']: E_(f'question {q["id"]}: key term {k} missing from gloss')
    if q['topic'] >= len(spk['topics'][str(q['th'])]): E_(f'question {q["id"]}: bad topic index')

# ---------------- swaps
for i, l in enumerate((ROOT / 'content/swaps.txt').read_text(encoding='utf-8').strip().split('\n'), 1):
    if l.startswith('#') or not l.strip(): continue
    p = l.split('|')
    if len(p) != 3: E_(f'swaps.txt line {i}: expected word|alt;alt|note')

# ---------------- resources (optional file)
rf = ROOT / 'content/resources.json'
if rf.exists():
    r = json.loads(rf.read_text(encoding='utf-8'))
    for sec in r['sections']:
        for it in sec['items']:
            for k in ('title', 'url', 'what', 'status'):
                if k not in it: E_(f'resources: "{it.get("title")}" missing {k}')
            if not it.get('url', '').startswith('https://'): E_(f'resources: {it.get("title")} url must be https')

# ---------------- theme decks
dk = ROOT / 'content/decks.json'
if dk.exists():
    for d in json.loads(dk.read_text(encoding='utf-8'))['decks']:
        n = len(d.get('words', [])); seen = set()
        if not 40 <= n <= 60: E_(f'decks: {d.get("id")} has {n} words (need 40-60)')
        for w in d.get('words', []):
            for k in ('c', 'p', 'e', 'x', 'xe'):
                if not w.get(k): E_(f'decks: {d.get("id")} {w.get("c")} missing {k}')
            if 'lv' not in w: E_(f'decks: {d.get("id")} {w.get("c")} missing lv')
            if w.get('c') in seen: E_(f'decks: {d.get("id")} duplicate {w.get("c")}')
            seen.add(w.get('c'))
            if w.get('lv') == 1: W_(f'decks: {d.get("id")} {w["c"]} is HSK 1 (basic word)')
            if w.get('c') and w['c'] not in (w.get('x') or ''): E_(f'decks: {d.get("id")} example for {w["c"]} does not contain the word')
print(f'{len(ids)} stories, {len(spk["qs"])} questions')
for u, ws in unknown_all.items():
    W_(f'{u}: {len(ws)} words with no English meaning: ' + ' '.join(sorted(ws)))
for w in warns: print('WARN ', w)
for e in errs: print('ERROR', e)
print('OK' if not errs else f'{len(errs)} error(s)')
sys.exit(1 if errs else 0)
