// Headless smoke test.  Usage: npm run build && npm test   (or: node tests/smoke.js [path/to/index.html])
// Needs: npm i && npx playwright install chromium
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(process.argv[2] || 'dist/index.html');
const fails = [];
const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } else console.log('ok  ', m); };

(async () => {
  const b = await chromium.launch();
  const mk = async (vp, extra = {}) => {
    const p = await (await b.newContext({ viewport: vp, ...extra })).newPage();
    p.on('pageerror', e => fails.push('PAGEERROR ' + e.message));
    await p.route('**/fonts.googleapis.com/**', r => r.abort());   // offline-safe
    return p;
  };
  const p = await mk({ width: 1280, height: 900 });
  await p.goto(FILE); await p.waitForTimeout(400);

  // 1. every route renders something
  const routes = ['home','speaking','speaking/1','speaking/2','speaking/3','speaking/4','irp','setworks','reference','account','infinite','stories','stories/3',
    'pigeon','bicycle','listening','paper1','essays','practice','translate','exercises','grammar','phrases','vocab','words','cards','saved','resources','settings'];
  for (const r of routes) {
    await p.evaluate(h => (location.hash = h), r); await p.waitForTimeout(120);
    const n = await p.evaluate(() => document.querySelector('#main').innerText.length);
    if (r !== 'cards') ok(n > 80, 'route #' + r + ' renders (' + n + ' chars)');   // cards is empty until the bank has words
  }

  // 1b. no dead internal links on any route
  const known = await p.evaluate(() => Object.keys(routes));
  const dead = [];
  for (const r of routes) {
    await p.evaluate(h => (location.hash = h), r); await p.waitForTimeout(80);
    const hs = await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1).split('/')[0]));
    hs.forEach(h => { if (h && !known.includes(h)) dead.push(r + ' -> ' + h); });
  }
  ok(!dead.length, 'no dead internal links ' + dead.join(', '));

  // 2. every story opens, has body text and Q&A
  const stories = await p.evaluate(() => ST.map(s => ({ id: s.id, n: s.body.length, qa: s.qa.length, en: !!s.en })));
  ok(stories.every(s => s.n > 3 && s.qa >= 3 && s.en), 'all ' + stories.length + ' stories have body, English title and >=3 Q&A');
  for (const s of stories.slice(-3)) {   // spot check the newest three actually render
    await p.evaluate(id => (location.hash = 'stories/' + id), s.id); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.querySelectorAll('.read p').length > 2), 'story ' + s.id + ' renders paragraphs');
  }

  // 3. speaking deep link opens, Add all works
  await p.goto(FILE + '#speaking/1/1.1a'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('q-1.1a').open), 'speaking deep link opens question');
  await p.click('[data-addall="1.1a"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => S.vocab.length) >= 5, 'Add all puts words in bank');

  // 4. selection popup on story text: Translate / Swap / Add
  await p.evaluate(() => (location.hash = 'stories/1')); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const t = document.querySelector('.read p:nth-of-type(2)').firstChild, i = t.data.indexOf('准备');
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 2);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  await p.waitForTimeout(900);
  ok(await p.evaluate(() => !!document.querySelector('.pop')), 'selection popup appears');
  await p.click('[data-p="add"]');
  ok(await p.evaluate(() => S.vocab.some(v => v.c === '准备')), 'Add to bank from selection');

  // 5. infinite feed loads more
  await p.goto(FILE + '#infinite'); await p.waitForTimeout(600);
  const before = await p.evaluate(() => document.querySelectorAll('.story').length);
  await p.evaluate(() => loadMore()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelectorAll('.story').length) > before, 'infinite feed appends a story');

  // 6. Anki CSV: no header, quoted
  const csv = await p.evaluate(() => csv('en', [{ c: '独生子女政策', p: 'dúshēngzǐnǚ zhèngcè', e: 'one-child policy' }]));
  ok(csv === '"one-child policy","独生子女政策 dúshēngzǐnǚ zhèngcè"', 'Anki CSV: no header, quoted, english first');

  // 7. mobile: no horizontal overflow
  const m = await mk({ width: 390, height: 800 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  for (const h of ['home', 'speaking/2/2.1a', 'stories', 'vocab', 'practice', 'account']) {
    await m.goto(FILE + '#' + h); await m.waitForTimeout(300);
    const w = await m.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    ok(w[0] <= w[1], 'mobile #' + h + ' has no horizontal scroll (' + w.join(' vs ') + ')');
  }
  await b.close();
  console.log(fails.length ? '\n' + fails.length + ' FAILURE(S)\n' + fails.join('\n') : '\nALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
