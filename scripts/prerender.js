// Static, crawlable pages for search engines and no-JavaScript readers. Runs after build.py (see package.json).
// The app stays at / and takes over there; every page here links into it with a #hash address.
// The novel text and its quotations stay inside the app: never add them to these pages. The same goes for the teacher's
// articles (typeEn 'A-Level Example', source 'teacher'): permission covers the app, not search-indexed copies.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), SITE = 'https://learnhanzi.uk';
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8'), js = p => JSON.parse(rd(p));
const OUTS = [ROOT, path.join(ROOT, 'dist')];   // Pages currently serves the repo root; dist is a complete copy
const write = (rel, text) => OUTS.forEach(o => { const f = path.join(o, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); });

const { COL, THEME_INFO, PIGEON, BICYCLE, PHRASES } = new Function(rd('src/content.js') + ';return{COL,THEME_INFO,PIGEON,BICYCLE,PHRASES}')();
/* the data the app itself is built from: study notes arrive with their pinyin already added */
const D = JSON.parse(new Function('return ' + rd('packs/data.js').match(/^window\.__D=JSON\.parse\(([^]*)\);$/)[1])());
const ICON = new Function('return ' + rd('src/app.js').match(/const ICON=(\{.*?\});/)[1])();
/* the app's own title-case rule, applied to headings and links so both look the same */
const tc = new Function(rd('src/app.js').match(/const SMALL=[^\n]*?;/)[0] + rd('src/app.js').match(/function tcStr\(t\)\{[^]*?\n(?=const TC_SEL)/)[0] + 'return tcStr')();
const titleCase = html => html.replace(/(<(h[1-4]|b)\b[^>]*>)([^]*?)(<\/\2>)/g, (m, open, tag, inner, close) => {
  const parts = inner.split(/(<[^>]*>)/), text = parts.filter((_, i) => !(i % 2)).join(''), out = tc(text); let at = 0;
  return open + parts.map((x, i) => i % 2 ? x : out.slice(at, at += x.length)).join('') + close; });
const SPK = js('content/speaking.json');
const ST = fs.readdirSync(path.join(ROOT, 'content/stories')).filter(f => f.endsWith('.json')).map(f => js('content/stories/' + f)).filter(s => s.source !== 'teacher').sort((a, b) => a.id - b.id);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* wrap runs of Chinese in mixed English text so it is marked as Chinese */
const rich = s => esc(s).replace(/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef《》……]*[\u3400-\u9fff][\u3400-\u9fff\u3000-\u303f\uff00-\uffef《》……]*/g, m => `<span lang="zh-Hans">${m}</span>`);
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const clip = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '') + '…';

/* ---------- last-modified dates from git (today for anything not committed yet) ---------- */
const TODAY = new Date().toISOString().slice(0, 10), DATES = {};
const git = a => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const lastmod = files => files.map(f => DATES[f] ||= (git(['status', '--porcelain', '--', f]) ? TODAY : git(['log', '-1', '--format=%cs', '--', f]) || TODAY)).sort().pop();

/* ---------- site map of themes ---------- */
const THEMES = ['changes-in-chinese-society', 'chinese-culture', 'development-of-chinese-society', 'reform-since-1978']
  .map((s, i) => ({ n: i + 1, url: `/speaking/${s}/`, name: THEME_INFO[i][0], about: THEME_INFO[i][1], qs: SPK.qs.filter(q => q.th === i + 1), topics: SPK.topics[i + 1].map(t => t.name) }));
/* sub-themes, with the speaking topics that belong to each */
const SUBS = [
  ['1A', 'Family', ['Ageing population and elderly care', 'Left-behind children and migrant families', 'Moving to the city, moving back home', 'Marriage and the changing family']],
  ['1B', 'Education and Work', ['Work culture and work-life balance', 'Qualifications and the job market', 'Exam pressure and school life']],
  ['2A', 'Traditions', ['Festivals, customs and food']],
  ['2B', 'Cultural Activities', ['Music, idols and influencers', 'Film and television', 'Books and literature']],
  ['3A', 'Communication and Technology', ['Smartphones and the internet', 'Online shopping, payment and delivery']],
  ['3B', 'Economy and Environment', ['Cities, environment and the economy']],
  ['4A', 'Reform', ['Starting up and staying at home', 'Megacities, migrants and inequality', 'Working abroad, trade and transport']],
  ['4B', 'China and the UK', ['China–UK education and language']],
].map(([code, name, topics]) => ({ code, name, topics, th: THEMES[+code[0] - 1], url: `/speaking/${code.toLowerCase()}-${slug(name)}/`, stories: ST.filter(s => s.sub === code) }));
SUBS.forEach(s => s.topics.forEach(t => { if (!s.th.topics.includes(t)) throw new Error('prerender: unknown speaking topic ' + t); }));
ST.forEach(s => { s.url = `/articles/${s.id}-${slug(s.en)}/`; s.subpage = SUBS.find(x => x.code === s.sub); });

/* ---------- page shell ---------- */
const home = rd('dist/index.html');
const FONTS = home.match(/<link rel="preload"[^]*?<\/noscript>/)[0];
const CSS = rd('src/style.css') + `
[hidden]{display:none!important}
/* static pages: the header is a plain row of links at every width */
html.pre header.top{display:flex;position:static;flex-wrap:wrap;justify-content:center;border-radius:var(--r-lg);gap:.3rem .9rem}
html.pre header.top a:not(.logo){color:var(--text);font-weight:600;text-decoration:none;padding:.3rem .2rem}
html.pre header.top a[aria-current]{color:var(--rt)}
html.pre footer a{display:inline-block;padding:.3rem .2rem}
html.pre .links li{margin:.35rem 0}
html.pre .crumb a{display:inline-block;padding:.35rem .2rem}
`;
const cssV = require('crypto').createHash('sha1').update(CSS).digest('hex').slice(0, 8);
write('assets/site.css', CSS);
['embed-icon.png'].forEach(f => { const to = path.join(ROOT, 'dist/assets/brand', f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'assets/brand', f), to); });

const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'HA*NZI', url: SITE + '/', logo: SITE + '/assets/brand/favicon-512.png', email: 'help@learnhanzi.uk' };
const WEBSITE = { '@type': 'WebSite', '@id': SITE + '/#website', name: 'HA*NZI', url: SITE + '/', inLanguage: 'en-GB', publisher: { '@id': ORG['@id'] } };
const ld = graph => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
const meta = (url, title, desc) => `<link rel="canonical" href="${SITE}${url}"><meta property="og:type" content="website"><meta property="og:site_name" content="HA*NZI"><meta property="og:locale" content="en_GB"><meta property="og:url" content="${SITE}${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/assets/brand/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="HA*NZI logo"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SITE}/assets/brand/og-image.png">`;
const NAV = [['/speaking/', 'Speaking'], ['/set-works/', 'Set Works'], ['/articles/', 'Articles'], ['/practice/', 'Practice'], ['/about/', 'About']];
const FOOT = `<footer><a href="/">Home</a> <a href="/speaking/">Speaking Questions</a> <a href="/articles/">Reading Practice</a> <a href="/set-works/">Set Works</a> <a href="/about/">About HA*NZI</a><br><small>Independent revision resource, not affiliated with or endorsed by Pearson or Edexcel.</small><br><small>Contact <a href="mailto:help@learnhanzi.uk">help@learnhanzi.uk</a></small></footer>`;

const PAGES = [];
function page({ url, title, desc, h1, lead = '', body, crumbs = [], glyph = '汉', colour = COL[0], type, sources, app, appText = 'Open This in the App', h1Style = '', noindex }) {
  if (title.length > 60) throw new Error(`prerender: title over 60 characters (${title.length}): ${title}`);
  if (desc.length > 155) throw new Error(`prerender: description over 155 characters (${desc.length}): ${url}`);
  const trail = [['/', 'Home'], ...crumbs];
  const graph = [WEBSITE, ORG, { '@type': 'BreadcrumbList', itemListElement: [...trail, [url, h1]].map(([u, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }];
  if (type) graph.push({ '@type': 'LearningResource', '@id': SITE + url + '#resource', name: h1, description: desc, url: SITE + url, inLanguage: ['en-GB', 'zh-Hans'], educationalLevel: 'A level', learningResourceType: type, isAccessibleForFree: true, isPartOf: { '@id': WEBSITE['@id'] }, publisher: { '@id': ORG['@id'] } });
  const html = `<!doctype html><html lang="en-GB" class="pre"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${noindex ? '<meta name="robots" content="noindex">' : meta(url, title, desc)}
<meta name="theme-color" content="#0b0807"><link rel="icon" href="/assets/brand/favicon-32.png" sizes="32x32" type="image/png"><link rel="icon" href="/assets/brand/favicon-16.png" sizes="16x16" type="image/png"><link rel="icon" href="/assets/brand/favicon-192.png" sizes="192x192" type="image/png"><link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">${FONTS}<link rel="stylesheet" href="/assets/site.css?v=${cssV}">${noindex ? '' : ld(graph)}</head>
<body><div class="sky" aria-hidden="true"><i></i><i></i><i></i></div>
<header class="top"><a class="logo" href="/"><img class="lk" src="/assets/brand/embed-icon.png" alt="HA*NZI home" width="47" height="34"></a>${NAV.map(([u, n]) => `<a href="${u}"${url.startsWith(u) ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</header>
<main><div class="deco" lang="zh-Hans" aria-hidden="true" style="--ac:${colour}">${glyph}</div>${crumbs.length ? `<nav class="crumb" aria-label="Breadcrumb">${trail.map(([u, n]) => `<a href="${u}">${esc(n)}</a>`).join(' ')}</nav>` : ''}
<h1${h1Style}>${esc(h1)}</h1>${lead}${app ? `<p><a class="btn red" href="/#${app}">${appText}</a></p>` : ''}
${body}</main>
${FOOT}</body></html>
`;
  write(url === '/404.html' ? '404.html' : url.slice(1) + 'index.html', titleCase(html));
  if (!noindex) PAGES.push({ url, title, desc, lastmod: lastmod(sources) });
}

const card = (href, t, d, c) => `<a class="card" style="--c:${c}" href="${href}"><b>${esc(t)}</b>${d}</a>`;
const linkList = items => `<ul class="links">${items.map(([u, t, extra = '']) => `<li><a href="${u}">${t}</a>${extra}</li>`).join('')}</ul>`;
const storyLink = s => [s.url, esc(s.en), ` <span lang="zh-Hans" class="dim">${esc(s.title)}</span> <small>${esc(s.level.replace(/，.*/, ''))}</small>`];

/* one speaking question, same markup as the app */
function qHTML(q) {
  const row = t => { const g = SPK.gloss[t]; return g ? `<tr><td lang="zh-Hans">${esc(t)}</td><td lang="zh-Latn-pinyin" class="py">${esc(g[0])}</td><td>${esc(g[1])}</td></tr>` : ''; };
  const rows = [...new Set([...q.keys, ...q.qw])].map(row).join('');
  return `<details class="q" id="q-${q.id}" style="--ac:${COL[q.th - 1]}"><summary><span class="qid">${q.id}</span><span class="zh" lang="zh-Hans">${esc(q.zh)}</span><span class="py" lang="zh-Latn-pinyin">${esc(q.py)}</span><span class="en">${esc(q.en)}</span></summary><div class="body">
<h4>Answer structure</h4><ol class="steps">${q.logic.split(' → ').map(s => `<li>${rich(s)}</li>`).join('')}</ol>${rows ? `<h4>Vocabulary</h4><table class="vt">${rows}</table>` : ''}</div></details>`;
}

/* ---------- speaking ---------- */
const SPK_SRC = ['content/speaking.json'];
page({ url: '/speaking/', title: 'Edexcel A Level Chinese Speaking Questions • HA*NZI', h1: 'Speaking Questions', glyph: '说', type: 'Practice questions', sources: SPK_SRC, app: 'speaking', appText: 'Practise in the App',
  desc: `${SPK.qs.length} A level Chinese speaking practice questions for the four Edexcel themes, with pinyin, English and answer structures.`,
  lead: `<p class="dim">${SPK.qs.length} practice questions across the four themes of Edexcel A level Chinese, each with pinyin, an English translation, an answer structure and key vocabulary. These are revision questions, not official exam papers.</p>`,
  body: THEMES.map(t => `<h2><a href="${t.url}">Theme ${t.n} • ${esc(t.name)}</a></h2><p>${esc(t.about)} ${t.qs.length} questions.</p>${linkList(SUBS.filter(s => s.th === t).map(s => [s.url, `${s.code} • ${esc(s.name)}`]))}`).join('') });

THEMES.forEach(t => page({ url: t.url, title: `Speaking Theme ${t.n} • ${['Society', 'Culture', 'Development', 'Reform'][t.n - 1]} Questions • HA*NZI`, h1: `Theme ${t.n} • ${t.name}`, glyph: ['家', '文', '网', '改'][t.n - 1], colour: COL[t.n - 1], h1Style: ` style="color:${COL[t.n - 1]}"`, type: 'Practice questions', sources: SPK_SRC, app: 'speaking/' + t.n, appText: 'Practise This Theme in the App', crumbs: [['/speaking/', 'Speaking Questions']],
  desc: `${t.qs.length} A level Chinese speaking questions on ${['family, education and work', 'traditions, music, film and books', 'technology, cities and the environment', 'reform, migration and China–UK links'][t.n - 1]}, with pinyin and answer plans.`,
  lead: `<p class="dim">${esc(t.about)} ${t.qs.length} questions in ${t.topics.length} topics. Open a question to see its answer structure and vocabulary.</p>`,
  body: `<h2>Sub-themes</h2>${linkList(SUBS.filter(s => s.th === t).map(s => [s.url, `${s.code} • ${esc(s.name)}`]))}` +
    t.topics.map((name, i) => `<h2 id="${slug(name)}">${esc(name)}</h2>` + t.qs.filter(q => q.topic === i).map(qHTML).join('')).join('') +
    `<h2>Other themes</h2>${linkList(THEMES.filter(o => o !== t).map(o => [o.url, `Theme ${o.n} • ${esc(o.name)}`]))}` }));

SUBS.forEach(s => {
  const qs = s.th.qs.filter(q => s.topics.includes(s.th.topics[q.topic]));
  page({ url: s.url, title: clip(`${s.code} ${s.name} • A Level Chinese`, 51) + ' • HA*NZI', h1: `${s.code} • ${s.name}`, glyph: ['家', '文', '网', '改'][s.th.n - 1], colour: COL[s.th.n - 1], type: 'Study guide', sources: [...SPK_SRC, 'content/stories'], app: 'speaking/' + s.th.n, appText: 'Practise This Theme in the App', crumbs: [['/speaking/', 'Speaking Questions'], [s.th.url, 'Theme ' + s.th.n]],
    desc: clip(`Sub-theme ${s.code}, ${s.name.toLowerCase()}: ${qs.length} speaking questions and ${s.stories.length} Chinese reading texts for A level revision.`, 155),
    lead: `<p class="dim">Sub-theme ${s.code} of <a href="${s.th.url}">Theme ${s.th.n} • ${esc(s.th.name)}</a>.</p>`,
    body: `<h2>Speaking questions</h2>` + s.topics.map(n => `<h3>${esc(n)}</h3>${linkList(s.th.qs.filter(q => s.th.topics[q.topic] === n).map(q => [`${s.th.url}#q-${q.id}`, esc(q.en)]))}`).join('') +
      `<h2>Reading practice</h2>${linkList(s.stories.map(storyLink))}<h2>Other sub-themes</h2>${linkList(SUBS.filter(o => o !== s).map(o => [o.url, `${o.code} • ${esc(o.name)}`]))}` });
});

/* ---------- articles ---------- */
page({ url: '/articles/', title: 'A Level Chinese Reading Practice Texts • HA*NZI', h1: 'Reading Practice Articles', glyph: '读', colour: COL[2], type: 'Reading material', sources: ['content/stories'], app: 'articles', appText: 'Read in the App',
  desc: `${ST.length} Chinese reading practice texts for A level students, sorted by Edexcel sub-theme, each with comprehension questions and answers.`,
  lead: `<p class="dim">${ST.length} original practice texts with comprehension questions. In the app you can highlight any words to translate or save them.</p>`,
  body: SUBS.map(s => `<h2><a href="${s.url}">${s.code} • ${esc(s.name)}</a></h2>${linkList(s.stories.map(storyLink))}`).join('') });

ST.forEach((s, i) => {
  const sub = s.subpage, same = sub.stories, k = same.indexOf(s), related = [1, 2, 3].map(d => same[(k + d) % same.length]).filter(x => x !== s);
  const suffix = ' • HA*NZI', en = s.en.replace(": ", " • "), long = `${en} • Chinese Reading`;
  page({ url: s.url, title: (long.length + suffix.length <= 60 ? long : clip(en, 60 - suffix.length)) + suffix, h1: s.en, glyph: '读', colour: COL[s.edx - 1], type: 'Reading material', sources: [`content/stories/${String(s.id).padStart(3, '0')}.json`], app: 'articles/' + s.id, appText: 'Read in the App with Translation Help', crumbs: [['/articles/', 'Reading Practice'], [sub.url, `${s.sub} • ${sub.name}`]],
    desc: clip(`Chinese reading practice: ${s.en} (${s.typeEn.toLowerCase()}, ${s.level.replace(/，.*/, '')}), with comprehension questions. Theme ${s.sub}, ${sub.name.toLowerCase()}.`, 155),
    lead: `<p class="zt" lang="zh-Hans">${esc(s.title)}</p><p class="dim">${esc(s.typeEn)} · ${esc(s.level.replace(/，.*/, ''))} · ${esc(s.themeEn.join(', '))}. A practice text: people, places and figures in it may be fictional.</p>`,
    body: `<article class="story" style="--ac:${COL[s.edx - 1]}"><div class="read" lang="zh-Hans">${s.body.map(([t, x]) => t === 'h' ? `<h2>${esc(x)}</h2>` : `<p>${esc(x)}</p>`).join('')}</div></article>
<h2>Comprehension questions</h2>${s.qa.map(([q, a]) => `<details><summary>${rich(q)}</summary><p>${rich(a)}</p></details>`).join('')}
<h2>Related articles</h2>${linkList(related.map(storyLink))}<p><a href="${sub.url}">More on ${s.sub} • ${esc(sub.name)}</a> · <a href="${sub.th.url}">Theme ${s.edx} speaking questions</a></p>` });
});

/* ---------- set works ---------- */
const WORKS = [
  { w: PIGEON, url: '/set-works/a-pigeon-called-feng/', kind: 'novel', by: 'Cao Wenxuan', app: 'pigeon', colour: COL[2], subs: ['2B', '1A'], title: 'A Pigeon Called Feng • A Level Notes • HA*NZI', desc: 'Revision notes on A Pigeon Called Feng by Cao Wenxuan: overview, characters, plot stages, themes and techniques for A level Chinese.' },
  { w: BICYCLE, url: '/set-works/beijing-bicycle/', kind: 'film', by: 'Wang Xiaoshuai', app: 'bicycle', colour: COL[3], subs: ['2B', '4A'], title: 'Beijing Bicycle • A Level Film Notes • HA*NZI', desc: 'Revision notes on Beijing Bicycle by Wang Xiaoshuai: characters, plot stages, themes and film techniques for A level Chinese.' },
];
const qItem = (q, tag) => `<section><p><b>${tag}</b></p><p lang="zh-Hans">${esc(q.zh)}</p><p class="dim">${esc(q.en)}</p></section>`;
const examQs = `<h2>Past paper questions</h2><p class="dim">From Pearson Edexcel 9CN0 Paper 2, 2021 to 2025. The English lines are our own renderings, not Pearson's wording.</p>${D.pigq.past.map(q => qItem(q, q.year)).join('')}<h2>Predicted practice questions</h2><p class="dim">Our own predictions for practice. They are not real exam questions.</p>${D.pigq.pred.map((q, i) => qItem(q, 'Practice ' + (i + 1))).join('')}<p><a href="/practice/essay-toolkit/">Essay toolkit: method, vocabulary and a sample essay</a></p>`;

/* ---------- study notes ---------- */
const N = D.notes, T = N.toolkit;
const zhLine = ([z, e, p]) => `<li><span lang="zh-Hans">${esc(z)}</span>${p ? ` <span class="py" lang="zh-Latn-pinyin">${esc(p)}</span>` : ''}${e ? ` <span class="gl">${esc(e)}</span>` : ''}</li>`;
const zhList = a => a && a.length ? `<ul class="links">${a.map(zhLine).join('')}</ul>` : '';
const enList = a => `<ul class="links">${a.map(v => `<li>${rich(v)}</li>`).join('')}</ul>`;
const paras = a => a.map(t => `<p lang="zh-Hans">${esc(t)}</p>`).join('');
const NOTE_PAGES = [['/practice/useful-phrases/', 'Useful Phrases'], ['/practice/topic-notes/', 'Topic Notes and Model Answers'], ['/practice/essay-toolkit/', 'Essay Toolkit']];
const notePage = (i, o) => page({ url: NOTE_PAGES[i][0], h1: NOTE_PAGES[i][1], glyph: '练', colour: COL[2], type: 'Study guide', sources: ['content/studynotes.json', 'src/content.js'], crumbs: [['/practice/', 'Practice']], ...o,
  body: o.body + `<h2>More study notes</h2>${linkList(NOTE_PAGES.filter((_, k) => k !== i))}` });
notePage(0, { title: 'A Level Chinese Useful Phrases • HA*NZI', app: 'phrases', appText: 'Open the Phrases in the App',
  desc: 'Chinese phrases for A level essays and speaking: linking words by purpose, essay phrases and answer frames with pinyin and English.',
  lead: '<p class="dim">Linking words, essay phrases and frames for answers, grouped by purpose.</p>',
  body: `<h2>Core phrases</h2>${PHRASES.map(([t, l]) => `<h3>${esc(t)}</h3>${zhList(l)}`).join('')}${N.phraseGroups.map(g => `<h2>${esc(g.title)}</h2><p class="dim">${esc(g.intro)}</p>${g.groups.map(gr => `<h3>${esc(gr.title)}</h3>${zhList(gr.items)}`).join('')}`).join('')}
<h2>Frames for answers</h2>${N.frames.map(f => `<h3>${esc(f.title)}</h3><p class="dim">${esc(f.intro)}</p>${f.rows.map(r => `<section><h4>${rich(r.q)}</h4><ul>${r.frames.map(x => `<li lang="zh-Hans">${esc(x)}</li>`).join('')}</ul></section>`).join('')}`).join('')}` });
notePage(1, { title: 'A Level Chinese Topic Notes and Model Answers • HA*NZI', app: 'topicnotes', appText: 'Open the Topic Notes in the App',
  desc: 'Topic notes on education and family for A level Chinese, with pinyin and English, topic keywords, model answers and research questions.',
  lead: '<p class="dim">Notes on the education and family topics, a map of topic keywords, model answers and starter questions for the research project.</p>',
  body: `<h2>Topic explanations</h2>${N.topics.flatMap(t => t.rows).map(r => `<section><h3>${esc(r.en)} <span lang="zh-Hans" class="dim">${esc(r.name)}</span></h3><p><b>${esc(r.labels[0])}</b></p>${zhList(r.a)}${r.b.length ? `<p><b>${esc(r.labels[1])}</b></p>${zhList(r.b)}` : ''}</section>`).join('')}
<h2>Topic keywords</h2>${N.mindmap.map(([t, w]) => `<h3>${rich(t)}</h3><p lang="zh-Hans">${w.map(esc).join('、')}</p>`).join('')}
<h2>Model answers</h2>${N.models.map(m => `<details class="as"><summary>${rich(m.title)}</summary>${paras(m.paras)}</details>`).join('')}
<h2>Research project starter questions</h2>${N.research.map(r => `<h3>${rich(r.title)}</h3>${enList(r.items)}`).join('')}` });
notePage(2, { title: 'A Level Chinese Essay Toolkit • HA*NZI', app: 'setnotes', appText: 'Open the Toolkit in the App',
  desc: 'How to analyse a set work in Chinese: method, essay and film vocabulary, practice questions and a sample essay with reasons it works.',
  lead: '<p class="dim">Method and vocabulary for the Paper 2 essays on the set works.</p>',
  body: `<h2>How to analyse</h2>${enList(T.method)}<h2>Essay vocabulary</h2>${zhList(T.vocab)}<h2>Film vocabulary</h2>${zhList(T.film)}
<h2>A Pigeon Called Feng</h2><h3>Practice questions</h3><ul>${T.pigeonQs.map(x => `<li lang="zh-Hans">${esc(x)}</li>`).join('')}</ul><h3>Past exam questions (teacher record)</h3>${T.pigeonPast.map(([y, q]) => `<p><b>${esc(y)}</b> <span lang="zh-Hans">${esc(q)}</span></p>`).join('')}
<h3>Sample essay, with why it works</h3><p lang="zh-Hans"><b>${esc(T.sample.q)}</b></p>${paras(T.sample.paras)}${enList(T.sample.why)}
<h2>Beijing Bicycle</h2>${enList(T.bicycle)}${T.links.length ? `<h2>Further reading</h2><ul class="links">${T.links.map(([t, u]) => `<li><a href="${esc(u)}" rel="noopener">${rich(t)}</a></li>`).join('')}</ul>` : ''}` });

page({ url: '/set-works/', title: 'Edexcel A Level Chinese Set Works • HA*NZI', h1: 'Set Works', glyph: '书', colour: COL[3], type: 'Study guide', sources: ['src/content.js'], app: 'setworks',
  desc: 'Study pages for two Edexcel A level Chinese set works: A Pigeon Called Feng (novel) and Beijing Bicycle (film).',
  lead: '<p class="dim">Notes written for revision on two of the Edexcel A level Chinese set works.</p>',
  body: `<div class="cards two">${WORKS.map(x => card(x.url, x.w.en, `<span lang="zh-Hans">《${x.w.zh}》</span><br>${x.kind === 'film' ? 'Film' : 'Novel'} by ${x.by}`, x.colour)).join('')}</div>${WORKS.map(x => `<h2><a href="${x.url}">${esc(x.w.en)}</a></h2><p>${rich(x.w.blocks[x.kind === 'film' ? 2 : 0][1].join(x.kind === 'film' ? ' ' : ' '))}</p>`).join('')}` });
WORKS.forEach(x => page({ url: x.url, title: x.title, desc: x.desc, h1: x.w.en, glyph: '书', colour: x.colour, type: 'Study guide', sources: ['src/content.js'], app: x.app, appText: 'Open the Study Page in the App', crumbs: [['/set-works/', 'Set Works']],
  lead: `<p class="dim"><span lang="zh-Hans">《${x.w.zh}》</span> · ${x.kind === 'film' ? 'Film' : 'Novel'} by ${esc(x.w.by)}</p>`,
  body: x.w.blocks.filter(([t, l]) => t !== 'Quotations' && l.length).map(([t, l]) => `<section><h2>${esc(t)}</h2><ul>${l.map(v => `<li>${rich(v)}</li>`).join('')}</ul></section>`).join('') + (x.kind === 'novel' ? examQs : '') +
    `<h2>Related</h2>${linkList([...WORKS.filter(o => o !== x).map(o => [o.url, 'Set work: ' + esc(o.w.en)]), ...SUBS.filter(s => x.subs.includes(s.code)).map(s => [s.url, `${s.code} • ${esc(s.name)}`])])}` }));

/* ---------- practice and about ---------- */
page({ url: '/practice/', title: 'A Level Chinese Practice and Vocabulary • HA*NZI', h1: 'Practice', glyph: '练', colour: COL[2], type: 'Practice exercises', sources: ['scripts/prerender.js'], app: 'practice', appText: 'Open Practice in the App',
  desc: 'A level Chinese practice tools: grammar, translation, listening, idioms, vocabulary decks and a word bank you can export to Anki.',
  lead: '<p class="dim">Interactive practice tools. They run in the app and work without an account.</p>',
  body: [['exercises', 'Exercises', 'Grammar and gap-fill exercises, including by theme.'], ['translate', 'Translation', 'Sentences to translate in both directions, with model answers.'], ['listening', 'Listening', 'Clips and longer passages with English questions, some with real recordings.'], ['grammar', 'Grammar Patterns', 'Patterns with pinyin, explanations and examples.'], ['idioms', 'Idioms', 'Idioms and four-character phrases.'], ['phrases', 'Useful Phrases', 'Connectives and phrases for essays and speaking.'], ['decks', 'Theme Decks', 'Ready-made vocabulary sets by theme.'], ['account/bank', 'Word Bank', 'Save words, study them as flashcards and export them for Anki.']]
    .map(([h, t, d]) => `<section><h2><a href="/#${h}">${t}</a></h2><p>${d}</p></section>`).join('') +
    `<h2>Also useful</h2>${linkList([...NOTE_PAGES, ['/speaking/', 'Speaking questions by theme'], ['/articles/', 'Reading practice articles'], ['/set-works/', 'Set work notes']])}` });

page({ url: '/about/', title: 'About HA*NZI • Independent A Level Chinese Revision', h1: 'About HA*NZI', sources: ['scripts/prerender.js'],
  desc: 'HA*NZI is an independent revision site for Edexcel A level Chinese, made by a student. Not affiliated with or endorsed by Pearson or Edexcel.',
  body: `<section><h2>What it is</h2><p>HA*NZI is a revision website for students of Edexcel A level Chinese (9CN0): <a href="/speaking/">speaking questions</a>, <a href="/articles/">reading practice</a>, <a href="/set-works/">set work notes</a> and <a href="/practice/">practice tools</a>. It is made by a student taking the course.</p></section>
<section><h2>Independent, not official</h2><p>HA*NZI is not affiliated with, approved by or endorsed by Pearson or Edexcel. Edexcel and Pearson are trade marks of their owner and are named here only to say which course the material is for. Always check the <a href="https://qualifications.pearson.com/en/qualifications/edexcel-a-levels/chinese-2017.html" rel="noopener">official Pearson course page</a> for the specification and exam materials.</p></section>
<section><h2>How to treat the material</h2><p>Questions, answer structures, reading texts and notes are revision aids, not official exam papers or mark schemes. Many reading texts and some other material were drafted with AI assistance. Pinyin is largely generated automatically. Mistakes are possible: please report them.</p></section>
<section><h2>Credits</h2><p>Dictionary data comes from <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" rel="noopener">CC-CEDICT</a>, published by MDBG under <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>; the converted dictionary files on this site are shared under the same licence. The Nunito and Noto Sans SC fonts are used under the SIL Open Font License.</p></section>
<section><h2>Privacy and contact</h2><p>You can use the app without an account; your words and notes then stay in your browser. If you sign in, you use a Forever Account, and your words, notes and progress are stored with it so they reach your other devices. You can see and delete that account on <a href="https://8cd.org/">Forever</a>, which has the <a href="https://8cd.org/privacy">account privacy policy</a>. The browser extension has its own <a href="/extension-privacy.html">privacy policy</a>. Contact <a href="mailto:help@learnhanzi.uk">help@learnhanzi.uk</a>.</p></section>` });

page({ url: '/404.html', title: 'Page Not Found • HA*NZI', desc: 'This page does not exist.', h1: 'Page Not Found', noindex: true, sources: [], body: `<p>That address does not exist.</p>${linkList(NAV.map(([u, n]) => [u, n]))}<p><a class="btn red" href="/">Go to the Home Page</a></p>` });

/* ---------- home page: the same content the app draws, so it is readable before (or without) JavaScript ---------- */
const HOME_URL = '/', HOME_TITLE = 'HA*NZI • Edexcel A Level Chinese Revision', HOME_DESC = 'Revision for Edexcel A level Chinese: speaking questions with answer plans, reading practice, set work notes and vocabulary tools.';
const sq = (href, k, t, d, c) => `<a class="card" style="--c:${c}" href="${href}">${ic(k)}<div><b>${t}</b><p>${d}</p></div></a>`;
const mainHTML = `<div class="deco" lang="zh-Hans" aria-hidden="true" style="--ac:${COL[0]}">汉</div><div class="hero"><h1>Aim for the <span class="gd">A*</span>, one sentence at a time.</h1><p>Practice for <span class="rd">A-Level Chinese</span>: speaking questions with answer structures, graded reading and your own word bank. <span class="rd">Highlight any Chinese</span> to translate it, swap it or save it.</p></div>
<div class="sq">${sq('/speaking/', 'speaking', 'Speaking', `${SPK.qs.length} questions with answer plans.`, COL[0])}${sq('/practice/', 'listening', 'Listening', 'Clips with English questions.', COL[1])}${sq('/articles/', 'reading', 'Reading', 'Articles and comprehension.', COL[2])}${sq('/set-works/', 'setworks', 'Writing', 'Set works, notes and essay help.', COL[3])}</div>
<h2>Your Progress</h2><section class="stats"><span><b>0</b> of ${ST.length} articles read</span><span><b>0</b> minutes reading</span><span><b>0</b> words in your bank</span><span><b>0</b> bookmarks</span></section>
<h2>The Four Themes</h2><div class="cards two">${THEMES.map(t => card(t.url, t.name, t.about, COL[t.n - 1])).join('')}</div>
<h2>Set Works</h2><div class="cards">${WORKS.map(x => card(x.url, x.w.en, `<span lang="zh-Hans">《${x.w.zh}》</span><br>${x.kind === 'film' ? 'Film' : 'Novel'} by ${x.by}`, x.kind === 'film' ? COL[3] : COL[2])).join('')}</div>`;
// a #hash address other than home is about to draw its own page, so clear the home content first
const boot = `<script>(function(m){if(/^#\\/?(home)?$/.test(location.hash||'#'))document.documentElement.classList.add('home');else m.textContent=''})(document.getElementById('main'))</script>`;
const homeLd = ld([WEBSITE, ORG, { '@type': 'LearningResource', name: 'HA*NZI A level Chinese revision', description: HOME_DESC, url: SITE + '/', inLanguage: ['en-GB', 'zh-Hans'], educationalLevel: 'A level', learningResourceType: 'Revision material', isAccessibleForFree: true, publisher: { '@id': ORG['@id'] } }]);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('prerender: missing marker ' + a); return s.replace(a, () => b); };
let h = home;
h = swap(h, '<main id="main"></main>', `<main id="main">${titleCase(mainHTML)}</main>${boot}`);
h = swap(h, '<!--seo-->', meta(HOME_URL, HOME_TITLE, HOME_DESC) + homeLd);
write('index.html', h);
PAGES.unshift({ url: '/', title: HOME_TITLE, desc: HOME_DESC, lastmod: lastmod(['src', 'content']) });

/* ---------- crawl files and Cloudflare Pages rules ---------- */
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(p => `<url><loc>${SITE}${p.url}</loc><lastmod>${p.lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('_headers', `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000

# content-hashed (?v=) or never changing
/packs/*
  Cache-Control: public, max-age=31536000, immutable
  X-Robots-Tag: noindex

/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/assets/site.css
  Cache-Control: public, max-age=31536000, immutable

/assets/brand/*
  Cache-Control: public, max-age=86400

/audio/*
  Cache-Control: public, max-age=2592000
  X-Robots-Tag: noindex

/dict/*
  Cache-Control: public, max-age=86400
  X-Robots-Tag: noindex
`);   // HTML keeps the Pages default: max-age=0, must-revalidate
// while the repo root is what gets served, keep project files out of the public site and out of search results
write('_redirects', ['CLAUDE.md', 'README.md', 'package.json', 'package-lock.json', 'requirements.txt'].map(f => `/${f} / 302`)
  .concat(['docs', 'content', 'src', 'scripts', 'tests', 'migrations', '.claude'].map(d => `/${d}/* / 302`)).join('\n') + '\n');

const dup = k => PAGES.map(p => p[k]).filter((v, i, a) => a.indexOf(v) !== i);
if (dup('title').length || dup('desc').length) throw new Error('prerender: duplicate title or description ' + JSON.stringify([dup('title'), dup('desc')]));
console.log(`prerender: ${PAGES.length} indexable pages`);
