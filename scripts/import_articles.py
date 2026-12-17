#!/usr/bin/env python3
"""Import article batches (hanzi-articles-*.json, with an `articles` array) into content/stories/NNN.json.

    python scripts/import_articles.py file1.json [file2.json ...]

Skips ids that already exist (never overwrites). Field mapping is documented in docs/CONTENT_GUIDE.md.
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TYPE_ZH = {
    'Advice Column': '建议专栏', 'Biography': '人物传记', 'Comic Dialogue': '幽默对话', 'Culture Feature': '文化专题', 'Debate Transcript': '辩论记录',
    'Dialogue': '对话', 'Dialogue and Discussion': '对话与讨论', 'Diary': '日记', 'Documentary Script': '纪录片解说词', 'Environment Feature': '环境专题',
    'Explainer': '科普文章', 'Feature Article': '专题文章', 'Fictional Letters': '虚构书信', 'Group Chat Story': '群聊故事', 'Historical Diary': '历史日记',
    'Historical Fiction': '历史小说', 'History Feature': '历史专题', 'Humorous Story': '幽默故事', 'Interview': '采访', 'Interview Transcript': '采访记录',
    'Light Feature': '轻松专题', 'Local News Report': '地方新闻', 'Memoir': '回忆录', 'Modern Fable': '现代寓言', 'Mystery Comedy': '悬疑喜剧',
    'News Feature': '新闻专题', 'News Report': '新闻报道', 'Notices on a Board': '布告栏通知', 'Performance Script': '表演剧本', 'Personal Blog': '个人博客',
    'Podcast Transcript': '播客文字稿', 'Profile Story': '人物故事', 'Retold Legend': '传说新编', 'Science Fiction': '科幻小说', 'Short Story': '短篇小说',
    'Sports Report': '体育报道', 'Sports Story': '体育故事', 'Thriller': '惊悚小说', 'Travel and Economy Feature': '旅游与经济专题',
}


def convert(a):
    heads = set(a.get('headings') or [])
    return {
        'id': a['id'], 'title': a['titleZh'], 'en': a['titleEn'],
        'type': TYPE_ZH.get(a['type'], a['type']), 'typeEn': a['type'],
        'theme': '、'.join(a['tags']), 'themeEn': a['tags'],
        'edx': a['theme'], 'sub': a['subTheme'], 'level': a['level'], 'mins': f"{a['minutes']} min",
        'body': [['h' if i in heads else 'p', t] for i, t in enumerate(a['paragraphs'])],
        'qa': [[q['q'], q['a']] for q in a['questions']],
        'glossary': [[v['zh'], v['en'], v['pinyin']] for v in a.get('vocab', [])],
        'source': 'claude-original', 'kind': a.get('basis', 'fiction'), 'summary': a.get('summaryEn', ''),
    }


def main(files):
    out = ROOT / 'content/stories'
    added = skipped = 0
    for f in files:
        for a in json.loads(Path(f).read_text(encoding='utf-8'))['articles']:
            p = out / f"{a['id']:03d}.json"
            if p.exists():
                skipped += 1; continue
            p.write_text(json.dumps(convert(a), ensure_ascii=False, indent=1) + '\n', encoding='utf-8'); added += 1
    print(f'added {added}, skipped {skipped} existing')


if __name__ == '__main__':
    main(sys.argv[1:])
