#!/usr/bin/env python3
"""Build content/decks.json from the pipe-delimited drafts in data/decks_src_*.txt and check it against the site dictionary.

    python scripts/build_decks.py            # writes content/decks.json and data/decks_report.txt

Draft format: '## 1A|Family|1' starts a deck (id|name|theme); each word line is word|meaning|example zh|example en.
Pinyin comes from the same pipeline as the rest of the site (jieba + pypinyin + the PINYIN_FIX table) and is then compared
with the dictionary (HSK list, extra list, speaking glossary, CC-CEDICT). Mismatches go in the report for a human to check.
After the first build, content/decks.json is the file to edit by hand; the drafts are only the starting point.
"""
import json, re, sys, glob
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build as B

ROOT = B.ROOT
H = json.loads((ROOT / 'content/hsk_base.json').read_text(encoding='utf-8'))
X = json.loads((ROOT / 'content/dict_extra.json').read_text(encoding='utf-8'))
SG = json.loads((ROOT / 'content/speaking.json').read_text(encoding='utf-8'))['gloss']
_shards = {}


def ce(w):
    n = ord(w[0]) % 64
    if n not in _shards:
        _shards[n] = json.loads((ROOT / f'dict/{n:02d}.json').read_text(encoding='utf-8'))
    return _shards[n].get(w)


def lookup(w):
    """-> (pinyin, english, hsk level or None, source)"""
    if w in H: return H[w][0], H[w][1], (H[w][2] or None), 'hsk'
    if w in X: return X[w][0], X[w][1], (X[w][2] if len(X[w]) > 2 and X[w][2] else None), 'extra'
    if w in SG: return SG[w][0], SG[w][1], None, 'speaking'
    e = ce(w)
    if e: return e[0], e[1], None, 'cedict'
    return None


# Hand-set pinyin where the automatic pinyin is wrong or runs a compound together (checked against the 现代汉语词典 conventions)
PY = {'单亲家庭': 'dānqīn jiātíng', '核心家庭': 'héxīn jiātíng', '养老保险': 'yǎnglǎo bǎoxiǎn', '传统观念': 'chuántǒng guānniàn', '应试教育': 'yìngshì jiàoyù',
      '素质教育': 'sùzhì jiàoyù', '课外活动': 'kèwài huódòng', '心理健康': 'xīnlǐ jiànkāng', '非物质文化遗产': 'fēiwùzhì wénhuà yíchǎn',
      '流行音乐': 'liúxíng yīnyuè', '智能手机': 'zhìnéng shǒujī', '电子产品': 'diànzǐ chǎnpǐn', '人工智能': 'réngōng zhìnéng', '空气污染': 'kōngqì wūrǎn',
      '公共交通': 'gōnggòng jiāotōng', '交通堵塞': 'jiāotōng dǔsè', '气候变化': 'qìhòu biànhuà', '改革开放': 'gǎigé kāifàng', '经济特区': 'jīngjì tèqū',
      '市场经济': 'shìchǎng jīngjì', '私营企业': 'sīyíng qǐyè', '贫富差距': 'pínfù chājù', '流动人口': 'liúdòng rénkǒu', '就业机会': 'jiùyè jīhuì',
      '基础设施': 'jīchǔ shèshī', '中产阶级': 'zhōngchǎn jiējí', '发展中国家': 'fāzhǎnzhōng guójiā', '中英关系': 'Zhōng-Yīng guānxi',
      '文化差异': 'wénhuà chāyì', '电子红包': 'diànzǐ hóngbāo', '电子书': 'diànzǐshū', '孔子学院': 'Kǒngzǐ Xuéyuàn', '假消息': 'jiǎ xiāoxi',
      '关系': 'guānxi', '可持续': 'kěchíxù', '可持续发展': 'kěchíxù fāzhǎn', '面对面': 'miàn duì miàn', '团圆饭': 'tuányuán fàn',
      '元宵节': 'Yuánxiāo Jié', '清明节': 'Qīngmíng Jié', '端午节': 'Duānwǔ Jié', '中秋节': 'Zhōngqiū Jié', '圣诞节': 'Shèngdàn Jié', '春节': 'Chūn Jié',
      '新能源汽车': 'xīnnéngyuán qìchē', '独生子女': 'dúshēng zǐnǚ', '独生子女政策': 'dúshēng zǐnǚ zhèngcè'}
KNOWN_VARIANTS = {'泄露': 'xièlòu (mainland standard; the dictionary also lists xièlù)', '下载': 'xiàzài (mainland standard; the dictionary lists xiàzǎi)'}
norm = lambda p: re.sub(r"[\s'’]", '', p).lower()
STEM = lambda t: re.sub(r'(ing|ed|es|s)$', '', t)
tokens = lambda s: {STEM(t) for t in re.findall(r'[a-z]{3,}', s.lower())} - {'the', 'and', 'for', 'with', 'from', 'that'}


def main():
    decks, rep = [], []
    for f in sorted(glob.glob(str(ROOT / 'data/decks_src_*.txt'))):
        for line in Path(f).read_text(encoding='utf-8').splitlines():
            if not line.strip(): continue
            if line.startswith('## '):
                i, name, th = line[3:].split('|'); decks.append({'id': i, 'name': name, 'theme': int(th), 'words': []}); continue
            w, e, x, xe = line.split('|')
            lk = lookup(w); py = PY.get(w) or B.py(w)
            d = decks[-1]
            lv = lk[2] if lk else None
            d['words'].append({'c': w, 'p': py, 'e': e, 'lv': lv, 'x': x, 'xe': xe})
            tag = f"{d['id']} {w}"
            if not lk: rep.append(f'NOT IN DICTIONARY  {tag}  (pinyin {py}); check it is a real, standard term')
            else:
                if norm(lk[0]) != norm(py) and w not in KNOWN_VARIANTS: rep.append(f'PINYIN DIFFERS     {tag}: deck {py} | dictionary {lk[0]} ({lk[3]})')
                if not (tokens(e) & tokens(lk[1])): rep.append(f'MEANING DIFFERS    {tag}: deck "{e}" | dictionary "{lk[1][:70]}" ({lk[3]})')
            if lv == 1: rep.append(f'HSK 1 WORD         {tag}: remove (basic word)')
            if w not in x: rep.append(f'EXAMPLE LACKS WORD {tag}')
    for d in decks:
        n = len(d['words']); ws = [w['c'] for w in d['words']]
        if not 40 <= n <= 60: rep.append(f"DECK SIZE          {d['id']} has {n} words (want 40-60)")
        if len(set(ws)) != n: rep.append(f"DUPLICATES         {d['id']}: {[w for w in set(ws) if ws.count(w) > 1]}")
    out = {'_about': 'Ready-made theme decks, one per sub-theme. Edit this file by hand. Fields: c Chinese, p pinyin, e meaning, lv HSK level (null if not in HSK), x example sentence, xe its English. Run npm run validate after editing.', 'decks': decks}
    (ROOT / 'content/decks.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    (ROOT / 'data/decks_report.txt').write_text('\n'.join(rep) + '\n', encoding='utf-8')
    print({d['id']: len(d['words']) for d in decks}, len(rep), 'report lines')


if __name__ == '__main__':
    main()
