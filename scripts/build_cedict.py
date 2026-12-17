#!/usr/bin/env python3
"""Convert CC-CEDICT into compact JSON shards for the site (lazy-loaded, Phase 3).

    python scripts/build_cedict.py [path/to/cedict_ts.u8]      # default data/cedict_raw/cedict_ts.u8

Output: dist/dict/NN.json (NN = codepoint of the headword's first character mod SHARDS) and a mirror in dict/
(Cloudflare Pages serves the repo root). Each file is {word: [pinyin, gloss, (pinyin2, gloss2)]}.
Pinyin has tone marks, syllables joined without spaces. Data licence: CC BY-SA 4.0 (see docs/LICENCES.md).
Get the source: https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.zip
"""
import json, re, sys, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHARDS = 64
LINE = re.compile(r'^(\S+) (\S+) \[([^\]]*)\] /(.*)/\s*$')
VOW = 'aeiouüAEIOUÜ'
MARKS = {'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü'}


def syl(s):
    s = s.replace('u:', 'ü').replace('U:', 'Ü')
    m = re.fullmatch(r'([A-Za-zÜü]+)([1-5])', s)
    if not m:
        return s, False
    base, t = m.groups(); t = int(t)
    if t == 5:
        return base, True
    low = base.lower()
    i = low.find('a')
    if i < 0: i = low.find('e')
    if i < 0 and 'ou' in low: i = low.find('ou')
    if i < 0:
        idx = [k for k, c in enumerate(low) if c in 'aeiouü']
        if not idx: return base, True
        i = idx[-1]
    c = base[i]; mark = MARKS[c.lower()][t - 1]
    return base[:i] + (mark.upper() if c.isupper() else mark) + base[i + 1:], True


def pinyin(p):
    out, prev_py = '', False
    for tok in p.split():
        t, is_py = syl(tok)
        if out:
            if is_py and prev_py:
                out += "'" + t if t[0].lower() in 'aeiouāáǎàēéěèōóǒò' else t
            else:
                out += ' ' + t
        else:
            out = t
        prev_py = is_py
    return out


SKIP = re.compile(r'^(CL:|also pr\.|Taiwan pr\.|see also |see |\(Tw\))')


REF = re.compile(r'(?:[\u4e00-\u9fff]+\|)?([\u4e00-\u9fff]+)\[([^\]]*)\]')
SEE = re.compile(r'^(?:see also|see) ([\u4e00-\u9fff]+)')


def clean(defs):
    out, refs = [], []
    for d in defs:
        d = d.strip()
        if not d or d.startswith('CL:') or d.startswith('also pr.') or d.startswith('Taiwan pr.'): continue
        m = SEE.match(d)
        if m:
            refs.append(m.group(1)); continue
        out.append(REF.sub(lambda m: f'{m.group(1)} ({pinyin(m.group(2))})', d))
    return out, refs


def main():
    src = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'data/cedict_raw/cedict_ts.u8')
    words, pending = {}, []
    for line in src.read_text(encoding='utf-8').splitlines():
        if line.startswith('#'): continue
        m = LINE.match(line)
        if not m: continue
        trad, simp, p, d = m.groups()
        defs, refs = clean(d.split('/'))
        if not defs:
            if refs: pending.append((simp, pinyin(p), refs[0]))
            continue
        # drop surname-only / variant-only noise when a real sense exists elsewhere (handled by ranking below)
        words.setdefault(simp, []).append((pinyin(p), defs))
    for simp, p, ref in pending:       # "see X" entries borrow X's first sense (one level)
        tgt = words.get(ref) or words.get(re.sub(r'[市區区]$', '', ref))
        if tgt and not any(p.lower() == e[0].lower() for e in words.get(simp, [])):
            words.setdefault(simp, []).append((p, ['= ' + ref + ': ' + tgt[0][1][0]]))
    shards = [dict() for _ in range(SHARDS)]
    for w, ents in words.items():
        def weak(defs): return all(re.match(r'(surname|variant of|old variant|erhua variant|abbr\. for|see )', x) for x in defs)
        ents.sort(key=lambda e: weak(e[1]))
        row, seen = [], set()
        for p, defs in ents:
            if p.lower() in seen and len(ents) > 1: continue
            seen.add(p.lower())
            row += [p, '; '.join(defs[:3])[:110]]
            if len(row) >= 4: break
        shards[ord(w[0]) % SHARDS][w] = row
    for target in (ROOT / 'dist/dict', ROOT / 'dict'):
        if target.exists(): shutil.rmtree(target)
        target.mkdir(parents=True)
        for i, sh in enumerate(shards):
            (target / f'{i:02d}.json').write_text(json.dumps(sh, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    total = sum((ROOT / 'dist/dict' / f'{i:02d}.json').stat().st_size for i in range(SHARDS))
    print(f'{len(words)} headwords -> {SHARDS} shards, {total // 1024} KB total')


if __name__ == '__main__':
    main()
