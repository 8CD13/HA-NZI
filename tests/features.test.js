// Feature tests against a local server with an in-memory fake API (two browser contexts = two devices).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const HTML = fs.readFileSync(path.resolve('dist/index.html'));
const fails = []; const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } else console.log('ok  ', m); };
const items = new Map();   // the fake D1 "items" table for one user: k -> {d,u,x,rev}
const server = http.createServer((q, r) => {
  const url = new URL(q.url, 'http://x'), cookie = q.headers.cookie || '', me = /sid=1/.test(cookie);
  const J = (o, h = {}) => { r.writeHead(200, { 'content-type': 'application/json', ...h }); r.end(JSON.stringify(o)); };
  if (url.pathname === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(HTML); }
  if (url.pathname === '/api/config') return J({ configured: true });
  if (url.pathname === '/api/me') return J({ me: me ? { username: 'tester', name: 'Test User', picture: null, face: 'a3' } : null });
  if (url.pathname === '/api/auth/start') { r.writeHead(302, { location: '/?signin=ok#account', 'set-cookie': 'sid=1; Path=/' }); return r.end(); }   // stands in for the trip to Forever Hub and back
  if (url.pathname.startsWith('/packs/')) { const f = path.resolve('dist' + url.pathname); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(fs.readFileSync(f)); }
  if (url.pathname === '/nope.png') { r.writeHead(404); return r.end(); }
  if (url.pathname === '/api/sync') { let b = ''; q.on('data', c => b += c); q.on('end', () => { const body = JSON.parse(b), now = Date.now();
    for (const it of body.items) { const o = items.get(it.k); if (!o || it.u > o.u) items.set(it.k, { d: it.d, u: it.u, x: it.x ? 1 : 0, rev: now }); }
    J({ now, items: [...items].filter(([, v]) => v.rev >= (body.since || 0)).map(([k, v]) => ({ k, d: v.d, u: v.u, x: v.x })) }); }); return; }
  r.writeHead(404); r.end();
});
(async () => {
  await new Promise(r => server.listen(0, r)); const URL_ = 'http://localhost:' + server.address().port + '/';
  const b = await chromium.launch();
  const mk = async (vp, o = {}) => { const c = await b.newContext({ viewport: vp, ...o }); const p = await c.newPage(); p.on('pageerror', e => fails.push('PAGEERROR ' + e.message)); await p.route('**/fonts.googleapis.com/**', r => r.abort()); await p.route('**/accounts.google.com/**', r => r.abort()); return [p, c]; };
  const go = async (p, h = '') => { await p.goto(URL_ + (h ? '#' + h : '')); await p.waitForTimeout(500); };

  // --- guest, desktop
  const [p] = await mk({ width: 1280, height: 900 }); await go(p, 'home');
  ok(!(await p.evaluate(() => document.body.innerText.includes('Continue where you left off'))), 'home: no "continue" section');
  ok(await p.evaluate(() => [...document.querySelectorAll('.top .ib')].length === 2 && !document.querySelector('.dnav')), 'top bar: only home and menu icons');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#menu')).display === 'none'), 'menu starts closed');
  await p.click('#mb'); ok(await p.isVisible('#menu'), 'hamburger opens the menu');
  ok(JSON.stringify(await p.$$eval('#menu a', a => a.map(x => x.textContent.trim()))) === JSON.stringify(['Speaking', 'Set Works', 'Articles', 'Practice']), 'menu items and order');
  await p.mouse.click(600, 600); ok(!(await p.isVisible('#menu')), 'outside click closes menu');
  await p.click('#mb'); await p.keyboard.press('Escape'); ok(!(await p.isVisible('#menu')), 'Esc closes menu');
  await p.click('#mb'); await p.click('#menu a[href="#articles"]'); await p.waitForTimeout(200);
  ok(!(await p.isVisible('#menu')) && (await p.textContent('main h1')).trim() === 'Article Library', 'menu link navigates and closes; page is "Article Library"');
  ok(!(await p.evaluate(() => /\bstor(y|ies)\b/i.test([...document.querySelectorAll('main h1,main p,main label,main .btn')].filter(x => !x.closest('.fmm')).map(x => x.innerText).join(' ')))), 'articles page has no "story/stories" wording in headings, text or buttons');
  // Infinite Reading button sits straight under the sub-heading, bigger than normal buttons
  ok(await p.evaluate(() => { const b = document.querySelector('a.next-liquid'), h = document.querySelector('main h1'); return b && b.getBoundingClientRect().height > 40 && b.getBoundingClientRect().top - h.getBoundingClientRect().bottom < 120; }), 'Infinite Reading button (liquid style) is large and under the sub-heading');
  // sort
  const order = async v => { await p.selectOption('#sortsel', v); await p.waitForTimeout(150); return p.$$eval('#alist .row', a => a.map(x => x.getAttribute('href'))); };
  const ids = a => a.map(h => +h.split('/')[1]);
  ok(ids(await order('new')).every((v, i, a) => !i || a[i - 1] > v), 'sort: newest first');
  ok(ids(await order('old')).every((v, i, a) => !i || a[i - 1] < v), 'sort: oldest first');
  const short = await order('short'), mins = await p.evaluate(h => h.map(x => parseInt(ST.find(s => s.id == x.split('/')[1]).mins)), short);
  ok(mins.every((v, i) => !i || mins[i - 1] <= v), 'sort: shortest first');
  await p.click('[data-fmt="a-th"]'); await p.check('[data-fmv="a-th"][value="2"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => [...document.querySelectorAll('#alist .row')].every(c => ST.find(s => s.id == c.getAttribute('href').split('/')[1]).edx === 2) && document.querySelector('#sortsel').value === 'short'), 'sort works together with the theme filter');
  // infinite reading: one at a time, random, no repeats, never completed, Next button, scroll to top
  await p.evaluate(() => { fmSet('f-th').clear(); });
  await go(p, 'infinite');
  const seen = [], idOf = async () => { await p.waitForSelector('.story'); return p.evaluate(() => +document.querySelector('.story').dataset.id); };
  ok(await p.evaluate(() => document.querySelectorAll('.story').length) === 1 && await p.isVisible('.next-liquid'), 'infinite: one article and a Next Article button');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.next-liquid'), ':before').animationName === 'liq'), 'infinite: liquid border is animated');
  await p.evaluate(() => { S.read = ST.filter(s => s.id > 6).map(s => s.id); });   // only articles 1-6 (some of them) remain unread
  const unread = await p.evaluate(() => ST.filter(s => !S.read.includes(s.id)).map(s => s.id));
  await p.evaluate(() => { INF.cur = null; INF.shown = new Set(); route(); });
  for (let i = 0; i < unread.length; i++) { seen.push(await idOf()); await p.evaluate(() => scrollTo(0, 800)); await p.click('.next-liquid'); await p.waitForTimeout(80); }
  ok(new Set(seen).size === unread.length && seen.every(i => unread.includes(i)), 'infinite: no repeats until all unread shown, completed ones never shown (' + seen + ')');
  ok(await p.evaluate(() => scrollY) < 50, 'infinite: Next scrolls to the top');
  await p.evaluate(() => { S.read = ST.map(s => s.id); INF.cur = null; route(); });
  ok((await p.textContent('main')).includes('You Have Read Every Article') && !!(await p.$('[data-act="resetread"]')) && !!(await p.$('a[href="#articles"].btn')), 'infinite: friendly all-read message with reset and library buttons');
  await p.click('[data-act="resetread"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => S.read.length === 0 && document.querySelectorAll('.story').length === 1), 'infinite: reset brings articles back');
  // reference moved into Practice; grammar and idioms
  await go(p, 'practice');
  ok(await p.evaluate(() => { const h = [...document.querySelectorAll('main h2')].map(x => x.textContent); const c = [...document.querySelectorAll('main .cards')]; return JSON.stringify(h) === '["Reference","In Development"]' && c[0].children.length === 6 && /Reading Comprehension/.test(c[0].textContent) && /Gap Fill/.test(c[0].textContent) && /Sentence Ordering/.test(c[0].textContent) && /Listening/.test(c[0].textContent) && /Translation/.test(c[0].textContent) && c[2].querySelectorAll('.wip').length === 1 && [...c[2].querySelectorAll('.wip .tag')].every(t => t.textContent === 'In Development'); }), 'practice: Reading Comprehension, Reference, then In Development items');
  await p.evaluate(() => (location.hash = 'reference')); await p.waitForTimeout(250); ok(await p.evaluate(() => location.hash === '#practice'), '#reference redirects to Practice');
  await p.evaluate(() => (location.hash = 'words')); await p.waitForTimeout(250); ok(await p.evaluate(() => location.hash === '#practice' && !document.body.innerText.includes('Theme Vocabulary')), 'Theme Vocabulary removed');
  await go(p, 'grammar');
  ok(await p.evaluate(() => document.querySelectorAll('.gc').length === D.gram.length && D.gram.length > 190 && D.gram.every(g => g.examples.length >= 1 && g.explanation && g.meaning)), 'grammar: every pattern has a card with explanation and examples (' + await p.evaluate(() => D.gram.length) + ')');
  await p.click('[data-fmt="g-lv"]'); await p.click('[data-fmv="g-lv"][value="3"]'); ok(await p.evaluate(() => [...document.querySelectorAll('.gc .tag.hl')].every(t => t.textContent === 'HSK 3') && document.querySelectorAll('.gc').length > 50), 'grammar: HSK level filter');
  await p.fill('#gq', '把'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.querySelectorAll('.gc').length >= 1 && document.querySelectorAll('.gc').length < 15), 'grammar: text filter works with the level filter');
  await go(p, 'idioms');
  ok(await p.evaluate(() => { const d = document.querySelector('details.as'); return d && !d.open && d.querySelector('summary').textContent.startsWith('Beyond HSK 4') && document.querySelectorAll('.gc').length === D.idioms.length; }), 'idioms: core list plus collapsed Beyond HSK 4 group');
  await p.fill('#q', '一帆风顺'); await p.waitForTimeout(500); ok((await p.textContent('main')).includes('一帆风顺'), 'site search finds idioms');
  await p.fill('#q', '把 sentence'); await p.waitForTimeout(500); ok((await p.textContent('main')).includes('把'), 'site search finds grammar');
  // listening slow option, remembered
  await go(p, 'listening'); await p.evaluate(() => { window.__r = []; const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { window.__r.push(u.rate); }; });
  await p.click('[data-say^="c:"]'); await p.click('[data-spd="1"]'); await p.click('[data-say^="c:"]');
  ok(await p.evaluate(() => window.__r.length >= 2 && window.__r[window.__r.length-1] < window.__r[0] * 0.7 && window.__r[1] >= 0.4), 'listening: Slow plays clearly slower (rate 0.5 against 0.85)');
  await p.reload(); await p.waitForTimeout(400); ok(await p.evaluate(() => S.slow === true && document.querySelector('[data-spd="1"]').classList.contains('on')), 'listening: choice is remembered');
  ok(await p.evaluate(() => document.querySelectorAll('[data-say^="c:"],[data-aud]').length === D.lis.clips.length && D.lis.clips.length === 478 && document.querySelectorAll('[data-aud]').length === 33), 'listening: all 478 clips listed, 33 with a recording');
  await p.click('[data-fmt="l-th"]'); await p.click('[data-fmv="l-th"][value="2"]'); ok(await p.evaluate(() => document.querySelectorAll('[data-say^="c:"],[data-aud]').length === D.lis.clips.filter(c => c.theme === 2).length), 'listening: theme filter');
  // teacher's articles
  ok(await p.evaluate(() => { const l = ST.filter(s => s.typeEn === 'A-Level Example'); return l.length > 90 && l.every(s => s.source === undefined && s.ref); }), 'examples: tagged articles are in the app');
  const exId = await p.evaluate(() => ST.find(s => s.ref === 'v1-6.4').id); await go(p, 'articles/' + exId); await p.waitForSelector('[data-addvocab]', { state: 'attached' });
  ok(await p.evaluate(id => { const s = ST.find(x => x.id === id), n = Object.keys(S.bank || {}).length; document.querySelector('[data-addvocab]').click(); return s.vocab.length > 20 && document.querySelectorAll('.vt tr').length === s.vocab.length && document.body.innerText.includes('words added'); }, exId), 'examples: vocabulary table and Add all to my bank');
  await go(p, 'translate'); await p.click('[data-tf="dir:zh"]'); await p.click('[data-fmt="t-tp"]'); await p.click('[data-fmv="t-tp"][value="family"]');
  ok(await p.evaluate(() => document.querySelectorAll('main section').length === D.trn.zh_to_en.filter(x => x.topic === 'family').length), 'translation: direction and topic filters');
  await go(p, 'practice'); ok(await p.evaluate(() => !document.querySelector('.wip[href="#translate"],.wip[href="#listening"]') && document.querySelector('a.card[href="#listening"]') && document.querySelector('a.card[href="#translate"]')), 'practice: Listening and Translation are out of In Development');
  // home heading colours
  await go(p, 'home');
  ok(await p.evaluate(() => { const c = q => getComputedStyle(document.querySelector(q)).color; return c('h1 .gd') === 'rgb(255, 168, 46)' && !document.querySelector('.hero p').textContent.includes('Edexcel') && document.querySelectorAll('.hero .rd').length === 2 && [...document.querySelectorAll('.hero .rd')].map(x => x.textContent).join() === 'A-Level Chinese,Highlight any Chinese'; }), 'home: amber A*, orange A-Level Chinese and Highlight any Chinese, no "Edexcel"');
  // exercises: gap fill and sentence ordering
  await go(p, 'exercises');
  ok(await p.evaluate(() => document.querySelectorAll('.setc').length === GFS.length + SOS.length && GFS.length === 60 + 28 && D.ex.reorderings.length === 100), 'exercises: 60 gap-fill sets and all 100 orderings listed');
  await p.click('[data-fmt="e-sub"]'); await p.check('[data-fmv="e-sub"][value="1A"]'); await p.click('[data-fmt="e-df"]'); await p.check('[data-fmv="e-df"][value="1"]'); await p.waitForTimeout(150); ok(await p.evaluate(() => [...document.querySelectorAll('.setc')].every(c => /^1A /.test(c.textContent)) && document.querySelectorAll('.setc').length >= 1), 'exercises: sub-theme and difficulty filters');
  await go(p, 'exercise/gap/gf-001');
  const q1 = await p.evaluate(() => EXS.items[0].accepted[0]);
  await p.fill('#gin', 'x'); await p.click('[data-exact="check"]'); ok(await p.evaluate(() => /Not Quite/.test(document.querySelector('.res-h').textContent) && !!document.querySelector('.py') && /Grammar:/.test(document.querySelector('.exq').textContent)), 'gap fill: wrong answer shows correct answer, pinyin, sentence and grammar');
  ok(await p.evaluate(() => !!document.querySelector('.exq a[href^="#grammar/"]')), 'gap fill: grammar tag links to its pattern card');
  await p.click('[data-exact="next"]'); await p.fill('#gin', ' ' + await p.evaluate(() => EXS.items[1].accepted[0].replace(/[，。]/g, c => c)) + ' '); await p.click('[data-exact="check"]'); ok(await p.evaluate(() => /Correct/.test(document.querySelector('.res-h').textContent) && EXS.score === 1), 'gap fill: correct answer (trimmed) scores');
  for (let i = 2; i < 5; i++) { await p.click('[data-exact="next"]'); await p.fill('#gin', await p.evaluate(i => EXS.items[i].accepted[0], i)); await p.click('[data-exact="check"]'); }
  await p.click('[data-exact="next"]'); ok(await p.evaluate(() => /4 \/ 5/.test(document.querySelector('#exarea').textContent) && S.exd['gf-001'].s === 4 && Object.keys(S.exw).length === 1), 'gap fill: set score, saved result and one saved mistake');
  await go(p, 'exercises/gap'); await p.reload(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!S.exd['gf-001'] && /Best 4\/5/.test(document.body.innerText)), 'exercises: progress survives a reload');
  await p.click('[data-exretry="gap"]'); await p.waitForTimeout(200); ok(await p.evaluate(() => EXS.id === 'retry' && EXS.items.length === 1), 'Retry Mistakes replays only the missed question');
  await p.fill('#gin', await p.evaluate(() => EXS.items[0].accepted[0])); await p.click('[data-exact="check"]'); ok(await p.evaluate(() => Object.keys(S.exw).length === 0), 'Retry Mistakes clears a question once answered correctly');
  await go(p, 'exercise/order/so-1A-1');
  await p.evaluate(() => { const it = EXS.items[0]; window.__a = it.answer.slice(); });
  for (let i = 0; i < 2; i++) { const ch = await p.evaluate(i => { const it = EXS.items[0]; return it.accepted[0][i]; }, i); await p.click('.ozone.bank [data-ox]:text-is("' + ch + '")'); }
  await p.click('#ozone [data-ox]'); ok(await p.evaluate(() => EXS.placed.length === 1), 'ordering: tap a placed chunk to remove it');
  await p.click('[data-exact="reset"]');
  const ordIdx = await p.evaluate(() => EXS.items[0].accepted[EXS.items[0].accepted.length - 1].map(c => EXS.items[0].chunks.indexOf(c)));
  for (const idx of ordIdx) { await p.click('.ozone.bank [data-ox="bank:' + idx + '"]'); }
  await p.click('[data-exact="check"]'); ok(await p.evaluate(() => /Correct/.test(document.querySelector('.res-h').textContent) && !!document.querySelector('.en')), 'ordering: any accepted order is correct, then shows sentence and English');
  await p.click('[data-exact="next"]'); for (const idx of [0, 1, 2, 3, 4]) { const ok0 = await p.evaluate(() => EXS.items[1].chunks.length); if (idx < ok0) await p.click('.ozone.bank [data-ox="bank:' + idx + '"]'); }
  await p.click('[data-exact="check"]'); ok(await p.evaluate(() => !document.querySelector('.res-h') || /Not Quite|Correct/.test(document.querySelector('.res-h').textContent)), 'ordering: wrong order is marked');
  await go(p, 'stories/1'); ok(await p.evaluate(() => [...document.querySelectorAll('a')].some(a => /#exercises\/\d[AB]|#exercises\/t\d/.test(a.getAttribute('href') || ''))), 'story pages link to Practise This Sub-Theme');
  await go(p, 'stories/3'); ok(await p.evaluate(() => location.hash === '#articles/3'), 'old #stories links redirect to #articles');
  // title case
  await go(p, 'home');
  const heads = await p.$$eval('main h1,main h2', a => a.map(x => x.textContent.trim()));
  ok(heads.includes('Your Progress') && heads.includes('The Four Themes') && heads.includes('Set Works'), 'title case on home headings: ' + heads.join(' | '));
  await go(p, 'speaking');
  ok(await p.evaluate(() => [...document.querySelectorAll('main .card b')].every(b => /^[A-Z]/.test(b.textContent)) && document.querySelector('.card b').textContent === 'Changes in Contemporary Chinese Society'), 'title case on data-driven theme names');
  // answer structures
  ok(await p.evaluate(() => { const d = document.querySelector('details.as'); return d && !d.open && d.querySelector('summary').textContent === 'Answer Structures' && d.querySelectorAll('tbody tr').length === 10 && d.previousElementSibling.classList.contains('cards'); }), 'speaking: closed "Answer Structures" dropdown, 10 rows, under the theme boxes');
  await p.click('details.as summary'); ok(await p.evaluate(() => document.querySelector('details.as td.zh').textContent.includes('关于这个问题，我个人认为……')), 'structures show the Chinese exactly, with blanks');
  // set works
  await go(p, 'setworks');
  ok(await p.evaluate(() => document.querySelectorAll('.cards.two .card').length === 2 && !document.querySelector('details.q') && !/Essay Plans/i.test(document.querySelector('main').innerText)), 'set works: just the 2 boxes, no essay plans');
  ok(!(await p.evaluate(() => document.body.innerText.includes('Essay plans') && document.querySelector('a[href="#essays"]'))), 'no link to the old essay plans page');
  await p.evaluate(() => (location.hash = 'essays')); await p.waitForTimeout(300); ok(await p.evaluate(() => location.hash === '#setworks'), '#essays redirects to Set Works');
  // swap for easier: replaces, gold, undo, persists
  await go(p, 'stories/1');
  const pick = await p.evaluate(() => { for (const w of Object.keys(SW)) { const el = [...document.querySelectorAll('.read p')].find(x => x.firstChild && x.firstChild.data.includes(w)); if (el) { const t = el.firstChild, i = t.data.indexOf(w), r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + w.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return el.dataset.sp; } } });
  ok(!!pick, 'found a swappable word in story 1');
  await p.waitForTimeout(900); await p.click('[data-p="sw"]'); await p.waitForTimeout(300);
  const before = await p.evaluate(K => document.querySelector('[data-sp="' + K + '"]').textContent, pick);
  await p.click('[data-rep]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const e = document.querySelector('.swp'); return e && getComputedStyle(e).color === 'rgb(255, 168, 46)'; }), 'swap: replacement is shown in amber');
  ok((await p.evaluate(K => document.querySelector('[data-sp="' + K + '"]').textContent, pick)) !== before, 'swap: text on the page changed');
  await p.reload(); await p.waitForTimeout(500); ok((await p.$$('.swp')).length === 1, 'swap: persists after reload');
  await p.click('.swp'); await p.waitForTimeout(200);
  ok((await p.$$('.swp')).length === 0 && (await p.evaluate(K => document.querySelector('[data-sp="' + K + '"]').textContent, pick)) === before, 'swap: clicking the gold word restores the original');

  // --- signing in with a Forever Account (fake API)
  const [A, ca] = await mk({ width: 1280, height: 900 });
  await go(A, 'account'); await A.waitForTimeout(400);
  ok((await A.textContent('section.signin')).includes('Forever Account'), 'signed out: the account page offers a Forever Account');
  await A.evaluate(() => { S.syncAt = S.sentAt = 5; persist(); }); await A.click('section.signin a.btn'); await A.waitForSelector('section.prof');
  ok(!A.url().includes('signin') && A.url().endsWith('#account') && (await A.textContent('body')).includes('Signed in'), 'signing in: lands on the account page with a clean address');
  ok(await A.evaluate(() => S.syncAt !== 5), 'signing in: starts a full sync');
  ok(await A.evaluate(() => document.querySelector('.prof a').href === 'https://8cd.org/profile' && !document.querySelector('.prof input')), 'account page: username and picture are managed on Forever Hub');
  await A.waitForTimeout(500);
  ok(await A.evaluate(() => !!document.querySelector('.acct .pl') && document.querySelector('.acct .pl').textContent === '🫐'), 'profile icon: the chosen fruit when there is no picture');
  await A.evaluate(() => { ME.picture = location.origin + '/nope.png'; renderAcct(); }); await A.waitForTimeout(400);
  ok(await A.evaluate(() => !document.querySelector('.acct img') && !!document.querySelector('.acct svg')), 'profile icon: generic icon if the picture fails to load');
  await A.evaluate(() => { ME.picture = 'data:image/gif;base64,R0lGODlhAQABAIAAAAUEBAAAACwAAAAAAQABAAACAkQBADs='; renderAcct(); });
  ok(await A.evaluate(() => { const i = document.querySelector('.acct img.pf'); const a = document.querySelector('.acct').getBoundingClientRect(); return i && Math.abs(i.getBoundingClientRect().width - a.width) < 4 && getComputedStyle(i).borderRadius.includes('50%'); }), 'profile icon: round picture at icon size');

  // --- sync to a second device: vocab, swaps, flashcards, bookmarks, notes, progress
  await A.evaluate(() => { addWord('学习', 'xuéxí', 'to study', '', 'test'); addWord('朋友', 'péngyou', 'friend', '', 'test'); S.marks.push('q:1.1a'); touch('m:q:1.1a'); S.read.push(5); touch('r:5'); S.notes['w:pigeon'] = 'my note'; touch('n:w:pigeon'); S.swaps['1:1'] = [[0, '我', '你']]; touch('w:1:1'); save(); });
  await go(A, 'account/cards');
  ok((await A.textContent('main')).includes('2 new today'), 'flashcards: new cards come from the bank');
  await A.click('[data-f="flip"]'); await A.click('[data-rate="3"]');
  ok(await A.evaluate(() => Object.keys(S.srs).length === 1 && S.srs[Object.keys(S.srs)[0]].i === 1), 'flashcards: rating schedules the card (1 day)');
  await A.evaluate(() => doSync()); await A.waitForTimeout(300);
  ok(items.size >= 6, 'sync: items reached the database (' + items.size + ')');
  const [B] = await mk({ width: 1280, height: 900 }); await B.context().addCookies([{ name: 'sid', value: '1', url: URL_ }]); await go(B, 'home'); await B.waitForTimeout(1200);
  const got = await B.evaluate(() => ({ v: S.vocab.map(v => v.c).sort().join(), m: S.marks.join(), r: S.read.join(), n: S.notes['w:pigeon'], w: JSON.stringify(S.swaps['1:1']), c: Object.keys(S.srs).length }));
  ok(got.v === '学习,朋友' && got.m === 'q:1.1a' && got.r === '5' && got.n === 'my note' && got.w === '[[0,"我","你"]]' && got.c === 1, 'second device receives vocab, bookmarks, progress, notes, swaps and flashcards: ' + JSON.stringify(got));
  await go(B, 'account/overview'); // signed-out guests still work
  const [G] = await mk({ width: 1280, height: 900 }); await go(G, 'account/bank');
  ok(await G.evaluate(() => { addWord('你好', 'nǐhǎo', 'hello', '', 'x'); return JSON.parse(localStorage.getItem('hanzi3')).vocab.length === 1; }), 'signed-out: data still saved locally');

  // --- banks: unsorted by default, selection bar, add to banks, deck banks, study selection
  await G.evaluate(() => { addWord('朋友', 'péngyou', 'friend', '', 'x'); addWord('学习', 'xuéxí', 'study', '', 'x'); route(); }); await G.waitForTimeout(200);
  ok(await G.evaluate(() => document.querySelector('.bkt').textContent.includes('Unsorted') && S.vocab.every(v => !(v.bk || []).length) && !document.getElementById('selbar')), 'banks: new words are unsorted and the selection bar starts hidden');
  await G.evaluate(() => { document.querySelectorAll('[data-sel]')[0].click(); document.querySelectorAll('[data-sel]')[1].click(); }); await G.waitForTimeout(150);
  ok(await G.evaluate(() => { const b = document.getElementById('selbar'); return !b.hidden && b.textContent.includes('2 selected') && ['Delete All', 'Add to Bank', 'Export CSV', 'Study'].every(x => b.textContent.includes(x)); }), 'banks: selection bar shows the count and four actions');
  ok(await G.evaluate(() => { const b = document.getElementById('selbar'), r = b.getBoundingClientRect(); window.scrollTo(0, 0); const r2 = b.getBoundingClientRect(); return b.parentNode === document.body && Math.abs(r.bottom - r2.bottom) < 1 && r.bottom <= innerHeight; }), 'banks: the bar floats at the bottom of the screen, not the page');
  await G.click('[data-act="selbk"]'); await G.fill('#selnew', 'Revision'); await G.click('[data-act="selcreate"]'); await G.waitForTimeout(100);
  ok(await G.evaluate(() => !!document.querySelector('[data-selbk]:checked')), 'banks: create makes a bank and ticks it');
  await G.click('[data-act="selpa"]'); await G.waitForTimeout(200);
  ok(await G.evaluate(() => Object.values(S.banks).some(b => b.name === 'Revision') && S.vocab.filter(v => (v.bk || []).length).length === 2 && S.vocab.filter(bkUnsorted).length === 1), 'banks: words added to a bank leave unsorted');
  await G.evaluate(() => { document.querySelector('[data-act="bkgo"][data-bkid="u"]').click(); }); await G.waitForTimeout(150);
  ok(await G.evaluate(() => document.querySelectorAll('[data-sel]').length === 1), 'banks: the Unsorted tab shows only unbanked words');
  await G.evaluate(() => { const d = DK[0]; addDeckWords(d, d.words.slice(0, 2)); }); 
  ok(await G.evaluate(() => { const d = DK[0], b = Object.values(S.banks).find(x => x.name === d.name); return !!b && S.vocab.filter(v => (v.bk || []).includes(Object.keys(S.banks).find(k => S.banks[k] === b))).length >= 2; }), 'banks: adding a theme deck makes a bank named after it');
  ok(await G.evaluate(() => { route(); const d = DK[0], id = Object.keys(S.banks).find(k => S.banks[k].name === d.name), tab = document.querySelector('[data-bkid="' + id + '"]'); return S.banks[id].th === d.theme && /color-mix/.test(bkCol(id)) && bkCol(id).includes(COL[d.theme - 1]) && tab.classList.contains('bkc') && !document.querySelector('[data-bkid="u"]').classList.contains('bkc'); }), 'bank colours: auto uses a shade of the deck theme colour, Unsorted stays glass');
  await G.evaluate(() => { const id = Object.keys(S.banks).find(k => S.banks[k].name === 'Revision'); S.vf.bank = id; route(); }); await G.click('[data-act="bkcol"]'); await G.click('[data-bkcol="#6fa8f0"]'); await G.waitForTimeout(200);
  ok(await G.evaluate(() => { const id = Object.keys(S.banks).find(k => S.banks[k].name === 'Revision'); return S.banks[id].col === '#6fa8f0' && document.querySelector('[data-bkid="' + id + '"]').style.getPropertyValue('--bc') === '#6fa8f0'; }), 'bank colours: a chosen colour recolours the pillbox');
  await G.click('[data-act="bkauto"]'); await G.waitForTimeout(200);
  ok(await G.evaluate(() => Object.values(S.banks).every(b => !b.col)) && (await G.textContent('footer')).includes('Got suggestions? Contact help@learnhanzi.uk'), 'bank colours: Autocolour All resets to auto; footer shows the suggestions line');
  await G.evaluate(() => { document.querySelector('[data-act="bkgo"][data-bkid=""]').click(); }); await G.waitForTimeout(150);
  await G.evaluate(() => { document.querySelectorAll('[data-sel]')[0].click(); }); await G.click('[data-act="selstudy"]'); await G.waitForTimeout(400);
  ok(await G.evaluate(() => /Studying 1 selected word/i.test(document.querySelector('main').textContent)), 'banks: study session runs on the ticked words');
  await G.evaluate(() => { location.hash = '#account/bank'; }); await G.waitForTimeout(300);
  await G.evaluate(() => { document.querySelectorAll('[data-sel]')[0].click(); }); await G.click('[data-act="seldel"]'); await G.click('[data-ask="ok"]'); await G.waitForTimeout(200);
  ok(await G.evaluate(() => document.querySelectorAll('[data-sel]').length >= 1 && !document.getElementById('selbar')), 'banks: delete all asks first, then removes the ticked words');

  // --- scroll position survives in-page re-renders
  await G.evaluate(() => { for (let i = 0; i < 30; i++) bankInsert({ c: '测试' + i, p: 'cèshì', e: 'test ' + i, ctx: 'x' }); location.hash = '#account/bank'; route(); }); await G.waitForTimeout(200);
  await G.evaluate(() => { scrollTo(0, 900); }); await G.waitForTimeout(100); await G.evaluate(() => document.querySelector('[data-act="bkgo"][data-bkid="u"]').click()); await G.waitForTimeout(300);
  ok(await G.evaluate(() => scrollY > 700), 'scroll: switching bank tab re-renders without jumping to the top (' + await G.evaluate(() => scrollY) + ')');
  await G.evaluate(() => { location.hash = '#speaking'; }); await G.waitForTimeout(300);
  ok(await G.evaluate(() => scrollY === 0), 'scroll: going to another page starts at the top');
  // --- Anki push (fake AnkiConnect)
  await A.route('http://127.0.0.1:8765/**', r => { const a = JSON.parse(r.request().postData()).action, res = { version: 6, modelNames: [], createModel: {}, createDeck: 1, addNotes: [11, null] }[a]; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ result: res, error: null }) }); });
  await go(A, 'account/cards'); await A.click('[data-act="ankipush"]'); await A.waitForTimeout(500);
  ok((await A.textContent('#ankimsg')).startsWith('1 new word sent to Anki, 1 already there'), 'anki: push reports added and skipped: ' + await A.textContent('#ankimsg'));
  await A.unroute('http://127.0.0.1:8765/**'); await A.route('http://127.0.0.1:8765/**', r => r.abort()); await A.click('[data-act="ankitest"]'); await A.waitForTimeout(500);
  ok((await A.textContent('#ankimsg')).includes('Could not reach Anki'), 'anki: clear message when Anki is not reachable');
  // signing out
  await go(A, 'account'); await A.click('[data-act="logout"]'); await A.waitForSelector('section.signin');
  ok(await A.evaluate(() => ME === null && !!document.querySelector('.acct svg') && S.vocab.length > 0), 'signing out: back to the guest page, with the words still in this browser');

  // --- lazy packs (the split build, as deployed)
  const [Z] = await mk({ width: 1280, height: 900 }); const asked = []; Z.on('request', q => { if (q.url().includes('/packs/')) { const n = q.url().split('/packs/')[1].split('?')[0]; if (!/^(data|app)\.js$/.test(n)) asked.push(n); } });
  await go(Z, 'home'); ok(asked.length === 0 && await Z.evaluate(() => !D.lis && !ST.some(s => s.body)), 'lazy: the first page fetches no packs');
  await go(Z, 'articles/1'); ok(asked.join() === 'stories/1.json' && await Z.locator('.read p').count() > 3, 'lazy: opening an article fetches just that article: ' + asked);
  await go(Z, 'home'); await Z.fill('#q', '图书馆'); await Z.waitForTimeout(900); ok(asked.includes('search.json') && await Z.locator('main small[lang|=zh]').count() > 0, 'lazy: search covers article text');
  await Z.route('**/packs/listening.json*', r => r.abort()); await go(Z, 'listening'); ok(await Z.isVisible('[data-retry]'), 'lazy: a failed load offers Try Again');
  await Z.unroute('**/packs/listening.json*'); await Z.click('[data-retry]'); await Z.waitForTimeout(600); ok(await Z.locator('[data-say^="c:"],[data-aud]').count() === 478, 'lazy: retry loads all clips');

  // --- vocabulary bank sorting
  await go(Z, 'account/bank');
  await Z.evaluate(() => { S.vocab = [['乙', 'yǐ', 5, 1], ['啊', 'ā', 0, 2], ['中', 'zhōng', 1, 3]].map(([c, p, lv, t]) => ({ c, p, lv, t, e: 'x', x: '', ctx: '', tag: '', bk: [] })); route(); });
  const orderOf = async k => { await Z.selectOption('#banksort', k); return Z.evaluate(() => [...document.querySelectorAll('#vlist [data-sel]')].map(b => S.vocab[b.dataset.sel].c).join('')); };
  ok(await Z.$eval('#banksort', s => s.value) === 'new', 'bank sort: defaults to recent first');
  for (const [k, want] of [['new', '中啊乙'], ['old', '乙啊中'], ['az', '啊乙中'], ['za', '中乙啊'], ['easy', '中乙啊'], ['hard', '乙中啊']]) { const got = await orderOf(k); ok(got === want, 'bank sort ' + k + ': ' + got); }

  // --- mobile
  const [M] = await mk({ width: 390, height: 800 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await go(M, 'home');
  await go(M, 'speaking'); await M.waitForTimeout(1200); ok(await M.evaluate(() => document.querySelector('.tab').getBoundingClientRect().bottom > innerHeight - 40), 'mobile: the bar is at the bottom on other pages'); await go(M, 'home');
  await M.tap('#mb2'); ok(await M.evaluate(() => { const m = document.querySelector('#menu').getBoundingClientRect(), t = document.querySelector('.tab').getBoundingClientRect(); return t.top < 40 && m.top >= t.bottom && m.left >= 0 && m.right <= innerWidth; }), 'mobile: bar starts at the top, menu opens below it and fits the screen');
  await M.tap('main h1'); await M.evaluate(() => scrollTo(0, 200)); await M.waitForTimeout(800);
  await M.tap('#mb2'); ok(await M.evaluate(() => { const m = document.querySelector('#menu').getBoundingClientRect(), t = document.querySelector('.tab').getBoundingClientRect(); return t.bottom > innerHeight - 40 && m.bottom <= t.top && m.top >= 0; }), 'mobile: once scrolled the bar is at the bottom and the menu opens above it');
  await M.tap('main h1');
  await M.tap('main h1'); ok(!(await M.isVisible('#menu')), 'mobile: tap outside closes menu');
  await go(M, 'speaking'); await M.click('details.as summary');
  ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'mobile: answer structures do not overflow');
  await M.screenshot({ path: process.env.SHOTS ? process.env.SHOTS + '/m-structures.png' : undefined });
  await b.close(); server.close();
  if (fails.length) { console.log('\nFAILED:\n' + fails.join('\n')); process.exit(1); } console.log('\nALL PASSED');
})();
