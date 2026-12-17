// Checks the CEDICT-backed popup over http (fetch needs a server): node tests/swap.js http://localhost:8099/dist/index.html
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route('**/fonts.*/**', r => r.abort());
  await p.goto(process.argv[2]); await p.evaluate(() => (location.hash = 'stories/1')); await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.createElement('p'); d.id = 'tp'; d.textContent = '政府正在改善环境，堵车问题严重，居民十分担忧，我们需要解决这个难题。'; document.querySelector('.story').before(d); });
  for (const word of ['改善', '堵车', '担忧', '难题']) {
    await p.evaluate(w => { const n = document.getElementById('tp').firstChild; const i = Math.max(0, n.data.indexOf(w)); const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, word);
    await p.waitForTimeout(1200);
    console.log(word, '| TR:', (await p.innerText('.pop .res')).replace(/\n/g, ' ').slice(0, 200));
    await p.click('[data-p="sw"]'); await p.waitForTimeout(1200);
    console.log(word, '| SW:', (await p.innerText('.pop .res')).replace(/\n/g, ' ').slice(0, 400));
  }
  console.log('errors', errs); await b.close();
})();
