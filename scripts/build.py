#!/usr/bin/env python3
"""Build the site from src/ and content/.

    python3 scripts/build.py            # site: index.html + packs/ (article text and listening clips, fetched when needed)
    python3 scripts/build.py --single   # everything in one file: dist/single.html (Claude preview, offline, file://)
    python3 scripts/build.py --quiet

Pipeline: content/stories/*.json + content/speaking.json + dictionary + swaps
          -> one JSON blob -> injected into src/index.template.html together with
             src/style.css, src/content.js, src/app.js and the logo data URIs.
Needs: pip install -r requirements.txt   (jieba, pypinyin)
"""
import base64, hashlib, json, shutil, re, sys, subprocess
from pathlib import Path
import jieba
from pypinyin import lazy_pinyin, Style

ROOT = Path(__file__).resolve().parent.parent
rd = lambda p: (ROOT / p).read_text(encoding='utf-8')
js = lambda p: json.loads(rd(p))
ZH = re.compile(r'[\u4e00-\u9fff]')
ONLY_ZH = re.compile(r'[\u4e00-\u9fff]+')
PINYIN_FIX = {'内卷': 'nèijuǎn', '综艺': 'zōngyì', '户口': 'hùkǒu', '雾霾': 'wùmái', '春运': 'chūnyùn', '铁饭碗': 'tiěfànwǎn',
              '养老': 'yǎnglǎo', '养老院': 'yǎnglǎoyuàn', '低头族': 'dītóuzú', '躺平': 'tǎngpíng'}  # pypinyin gets these wrong


def py(t):
    """Space-separated pinyin with tone marks, jieba-tokenised, sane punctuation spacing."""
    if t in PINYIN_FIX:
        return PINYIN_FIX[t]
    out = [''.join(lazy_pinyin(tok, style=Style.TONE)) if ZH.search(tok) else tok for tok in jieba.cut(t)]
    r = ' '.join(x for x in out if x.strip())
    r = re.sub(r' ([，。？！、；：”’）》?!,.;:)])', r'\1', r)
    return re.sub(r'([“‘（《(]) ', r'\1', r)


def name_py(w):
    """Person/place names: 'Lín Hào', 'Chén Guóqiáng' (surname + given name, capitalised)."""
    syl = lazy_pinyin(w, style=Style.TONE)
    return ' '.join([syl[0].capitalize()] + ([''.join(syl[1:]).capitalize()] if len(syl) > 1 else []))


def load_stories():
    out = []
    for f in sorted((ROOT / 'content/stories').glob('*.json')):
        s = json.loads(f.read_text(encoding='utf-8'))
        s.setdefault('glossary', [])
        out.append(s)
    ids = [s['id'] for s in out]
    assert len(ids) == len(set(ids)), 'duplicate story ids'
    return sorted(out, key=lambda s: s['id'])


def seg(t, D, maxlen=7):
    """Greedy longest-match segmentation - MUST mirror seg() in src/app.js."""
    out, i = [], 0
    while i < len(t):
        hit = next((t[i:i + n] for n in range(min(maxlen, len(t) - i), 0, -1) if t[i:i + n] in D), None)
        out.append(hit or t[i]); i += len(hit or t[i])
    return out


def story_tokens(stories, spk):
    need = set()
    for s in stories:
        for _, x in s['body']:
            need.update(w for w in jieba.cut(x) if ONLY_ZH.fullmatch(w))
    for q in spk['qs']:
        need.update(w for w in jieba.cut(q['zh']) if ONLY_ZH.fullmatch(w))
    return need


def build_dict(stories, spk):
    """Dictionary rules (important - the popup segments text using ONLY these keys):
    - every HSK word (content/hsk_base.json) is a key, level 1-6, 7 = HSK 7-9
    - a non-HSK word becomes a key ONLY if it has an English gloss (story "glossary" or speaking gloss).
      Un-glossed compounds are deliberately NOT keys, so the popup splits them into known parts
      (先进设备 -> 先进 + 设备) instead of showing an empty meaning.
    - any character left uncovered gets a pinyin-only single-character entry."""
    H = js('content/hsk_base.json')            # {word: [pinyin, english, hskLevel]}  level 0 = not in HSK, 7 = HSK 7-9
    D = dict(H)
    D.update({w: v for w, v in js('content/dict_extra.json').items() if v[1]})   # older glossed non-HSK words
    for s in stories:                            # story glossary: [word, english] or [word, english, pinyin]
        for g in s['glossary']:
            is_name = bool(re.search(r'\((name|surname)\)', g[1]))
            D[g[0]] = [g[2] if len(g) > 2 else (name_py(g[0]) if is_name else py(g[0])), g[1], H.get(g[0], [0, 0, 0])[2]]
    for t, (p, e) in spk['gloss'].items():       # speaking key terms: curated pinyin + English
        D[t] = [p, e, H.get(t, [0, 0, 0])[2]]
    for w in sorted(story_tokens(stories, spk)):
        for u in seg(w, D):
            if u not in D:
                D[u] = [py(u), '', 0]            # single character with no data: pinyin only
    return D


def build_swaps():
    sw = {}
    for l in rd('content/swaps.txt').strip().split('\n'):
        if not l.strip() or l.startswith('#'):
            continue
        w, a, n = l.split('|')
        sw[w] = [a.split(';'), n]
    return sw


def load_ex():
    ex = js('content/exercises.json')
    gp = js('content/grammar-practice.json')
    ex['gapFillSets'] = ex['gapFillSets'] + gp['sets']
    return ex


def load_notes():
    n = js('content/studynotes.json')
    def add(x):
        if isinstance(x, list):
            if len(x) == 2 and all(isinstance(i, str) for i in x) and ZH.search(x[0]):
                return [x[0], x[1], py(re.sub(r'[／/]', ' ', x[0]).replace('……', '…'))]
            return [add(i) for i in x]
        if isinstance(x, dict):
            return {k: (add(v) if k in ('items', 'groups', 'vocab', 'film', 'phraseGroups') else v) for k, v in x.items()}
        return x
    n['phraseGroups'] = add(n['phraseGroups'])
    for t in n['topics']:
        for r in t['rows']:
            r['a'] = add(r['a']); r['b'] = add(r['b'])
    n['toolkit']['vocab'] = add(n['toolkit']['vocab']); n['toolkit']['film'] = add(n['toolkit']['film'])
    return n


def main():
    quiet, single = '--quiet' in sys.argv, '--single' in sys.argv
    stories = load_stories()
    spk = js('content/speaking.json')
    D = build_dict(stories, spk)
    slim = [{k: v for k, v in s.items() if k not in ('glossary', 'source', 'notes')} for s in stories]
    packs, lis, extra = {}, js('content/listenings.json'), {}
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    def pack(name, v):                           # returns a content hash, used as ?v= so packs can be cached for ever
        packs[name] = dump(v)
        return hashlib.sha1(packs[name].encode()).hexdigest()[:8]
    if not single:
        for s in slim:
            s['h'] = pack(f"stories/{s['id']}.json", {k: s.pop(k) for k in ('body', 'qa', 'vocab', 'patterns') if k in s})
        extra['searchH'] = pack('search.json', {s['id']: ''.join(t for _, t in s['body']) for s in stories})
        extra['lisH'] = pack('listening.json', lis)
    else:
        extra['lis'] = lis
    blob = json.dumps(dict(**extra, dict=D, swaps=build_swaps(), spk=spk, stories=slim, struct=js('content/answer-structures.json'), gram=js('content/grammar.json'), idioms=js('content/idioms.json'), ex=load_ex(), trn=js('content/translations.json'), decks=js('content/decks.json')['decks'], notes=load_notes(), pigeon=js('content/pigeon-text.json'), pigq=js('content/pigeon-questions.json'), ph100=js('content/phrases100.json')), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    app = rd('src/app.js')
    icons = re.search(r"const ICON=\{(.*?)\};", app).group(1)
    ICON = dict(re.findall(r"(\w+):'([^']+)'", icons))
    svg = lambda k: f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICON[k]}"/></svg>'
    uri = lambda f: 'data:image/png;base64,' + base64.b64encode((ROOT / 'assets/brand' / f).read_bytes()).decode()
    lock, icon, fav = uri('embed-lockup.png'), uri('embed-icon.png'), uri('favicon-32.png')
    NAV = [('speaking', 'Speaking'), ('setworks', 'Set Works'), ('articles', 'Articles'), ('practice', 'Practice')]
    menu = ''.join(f'<a href="#{k}" data-nav="{k}">__{k}__<span>{l}</span></a>' for k, l in NAV)
    html = rd('src/index.template.html')
    for k, v in {'{{LOGO_LOCKUP}}': lock, '{{LOGO_ICON}}': icon, '{{FAVICON}}': fav, '{{STYLE}}': rd('src/style.css'), '{{MENU}}': menu,
                 '{{DATA}}': blob, '{{CONTENT_JS}}': rd('src/content.js'), '{{APP_JS}}': app}.items():
        html = html.replace(k, v)
    for k in ICON:
        html = html.replace(f'__{k}__', svg(k))
    (ROOT / 'dist').mkdir(exist_ok=True)
    if single:
        (ROOT / 'dist/single.html').write_text(html, encoding='utf-8')
        if not quiet:
            print(f'dist/single.html  {len(html.encode())//1024} KB')
        return
    (ROOT / 'dist/index.html').write_text(html, encoding='utf-8')
    for root in (ROOT, ROOT / 'dist'):
        shutil.rmtree(root / 'packs', ignore_errors=True)
        (root / 'packs/stories').mkdir(parents=True)
        for name, text in packs.items():
            (root / 'packs' / name).write_text(text, encoding='utf-8')
        (root / '_headers').write_text('/packs/*\n  Cache-Control: public, max-age=31536000, immutable\n/audio/*\n  Cache-Control: public, max-age=2592000\n', encoding='utf-8')
    if (ROOT / 'audio').exists():
        shutil.copytree(ROOT / 'audio', ROOT / 'dist/audio', dirs_exist_ok=True)
    # Cloudflare Pages for learnhanzi.uk serves the repo root, so mirror the build there too.
    (ROOT / 'index.html').write_text(html, encoding='utf-8')
    brand = ['favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'favicon-192.png', 'favicon-512.png', 'favicon.ico', 'apple-touch-icon.png', 'maskable-512.png', 'og-image.png', 'lockup-light.png', 'icon-light.png', 'wordmark-light.png']
    manifest = json.dumps({'name': 'HA*NZI', 'short_name': 'HA*NZI', 'description': 'Edexcel A-level Chinese revision', 'start_url': './', 'display': 'standalone', 'background_color': '#202020', 'theme_color': '#202020',
                           'icons': [{'src': 'assets/brand/favicon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'assets/brand/favicon-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'assets/brand/maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}, indent=2)
    (ROOT / 'manifest.webmanifest').write_text(manifest, encoding='utf-8'); (ROOT / 'dist/manifest.webmanifest').write_text(manifest, encoding='utf-8')
    (ROOT / 'dist/assets/brand').mkdir(parents=True, exist_ok=True)
    for f in brand: shutil.copyfile(ROOT / 'assets/brand' / f, ROOT / 'dist/assets/brand' / f)
    if not quiet:
        words = sum(len(''.join(t for _, t in s['body'])) for s in stories)
        print(f'dist/index.html  {len(html.encode())//1024} KB + {len(packs)} packs | {len(stories)} stories ({words} chars) | {len(spk["qs"])} questions | {len(D)} dict entries')


if __name__ == '__main__':
    main()
