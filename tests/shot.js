// Usage: node tests/shot.js outdir  -> screenshots of key pages at desktop and mobile
const { chromium } = require('playwright'), path = require('path');
const out = process.argv[2] || 'shots', FILE = 'file://' + path.resolve('dist/index.html');
(async () => {
  const b = await chromium.launch();
  for (const [n, vp, o] of [['d', { width: 1280, height: 900 }, {}], ['m', { width: 390, height: 800 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const p = await (await b.newContext({ viewport: vp, ...o })).newPage();
    await p.route('**/fonts.googleapis.com/**', r => r.abort());
    for (const h of ['home', 'speaking/1', 'account']) { await p.goto(FILE + '#' + h); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${n}-${h.replace("/", "-")}.png` }); }
    await p.goto(FILE + '#articles/1'); await p.waitForTimeout(300);
    await p.evaluate(() => { const t = document.querySelector('.read p:nth-of-type(2)').firstChild, i = t.data.indexOf('准备'); const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 2); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${n}-story-popup.png` });
    await p.click('[data-p="sw"]'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${n}-swap.png` });
  }
  await b.close();
})();
