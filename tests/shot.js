// Usage: node tests/shot.js outdir  -> screenshots of key pages at desktop and mobile
const { chromium } = require('playwright'), path = require('path');
const out = process.argv[2] || 'shots', FILE = 'file://' + path.resolve('dist/index.html');
(async () => {
  const b = await chromium.launch();
  for (const [n, vp, o] of [['d', { width: 1280, height: 900 }, {}], ['m', { width: 390, height: 800 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const p = await (await b.newContext({ viewport: vp, ...o })).newPage();
    await p.route('**/fonts.googleapis.com/**', r => r.abort());
    for (const h of ['home', 'practice', 'account']) { await p.goto(FILE + '#' + h); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${n}-${h}.png` }); }
  }
  await b.close();
})();
