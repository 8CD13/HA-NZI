// Loads extension/ into Chromium, highlights Chinese on an ordinary page, then checks the words reach the site's bank.
// Network: learnhanzi.uk is answered from this repo, so nothing leaves the machine.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const fails = []; const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } else console.log('ok  ', m); };
const PAGE = '<!doctype html><meta charset="utf-8"><title>Test news</title><style>html{font-size:10px}div{color:green}button{background:lime}</style><body style="background:#fff;color:#000;font:20px serif;padding:80px"><p id="p">政府认为经济发展非常重要。年轻人的压力越来越大。</p><input id="i" value="经济发展">';
(async () => {
  const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(PAGE); });
  await new Promise(r => server.listen(0, r));
  const ext = path.resolve('extension'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-ext-'));
  const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', viewport: { width: 1100, height: 800 }, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  await ctx.route('**/fonts.googleapis.com/**', r => r.abort());
  await ctx.route('https://learnhanzi.uk/**', r => {
    const p = new URL(r.request().url()).pathname, f = path.resolve('.' + (p === '/' ? '/index.html' : p));
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  });
  const errors = []; const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
  await p.goto('http://localhost:' + server.address().port + '/'); await p.waitForTimeout(800);
  const select = (a, b) => p.evaluate(([a, b]) => { const t = document.getElementById('p').firstChild, r = document.createRange(); r.setStart(t, a); r.setEnd(t, b); getSelection().removeAllRanges(); getSelection().addRange(r); }, [a, b]);
  const pop = p.locator('hanzi-highlighter .pop');
  await select(4, 8); await pop.waitFor({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
  ok(await pop.isVisible(), 'highlighting Chinese opens the toolbar');
  ok((await pop.textContent()).includes('econom') && (await pop.textContent()).includes('Swap'), 'it translates the selection: ' + (await pop.textContent()).slice(0, 120));
  ok(await pop.evaluate(e => getComputedStyle(e).width === '336px' && getComputedStyle(e).fontSize === '16px'), 'it keeps the site sizes on a page with its own root size');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/ext.png' });
  await pop.locator('[data-p="add"]').click(); await p.waitForTimeout(300);
  await pop.locator('[data-p="save"]').click(); await p.waitForTimeout(300);
  await pop.locator('[data-p="sw"]').click(); await p.waitForTimeout(800);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/ext-swap.png' });
  await p.keyboard.press('Escape'); await select(8, 12); await pop.waitFor(); await p.waitForTimeout(600); await pop.locator('[data-p="sw"]').click(); await p.waitForTimeout(800);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/ext-swap.png' });
  const swaps = pop.locator('button[data-a]');
  if (await swaps.count()) {
    const before = await p.textContent('#p'); await swaps.first().click();
    ok(await p.textContent('#p') !== before, 'swap replaces the word in the page');
    await p.locator('#p span').click(); ok(await p.textContent('#p') === before, 'clicking the gold word undoes it');
  } else ok(false, 'swap offers at least one alternative');
  await p.keyboard.press('Escape'); await p.evaluate(() => { getSelection().removeAllRanges(); document.getElementById('i').select(); }); await p.waitForTimeout(900);
  ok(await pop.count() === 0, 'text boxes are left alone');
  const site = await ctx.newPage(); site.on('pageerror', e => errors.push('site: ' + e.message));
  await site.goto('https://learnhanzi.uk/#account/bank'); await site.waitForTimeout(2000);
  const got = await site.evaluate(() => ({ v: S.vocab.map(v => [v.c, !!v.p, !!v.e, v.ctx]), n: S.passages.length }));
  ok(got.v.length === 1 && got.v[0][0] === '经济发展' && got.v[0][1] && got.v[0][2] && got.n === 1, 'the word and passage reach the site bank: ' + JSON.stringify(got));
  await site.reload(); await site.waitForTimeout(1500);
  ok(await site.evaluate(() => S.vocab.length === 1 && S.passages.length === 1), 'they are delivered only once');
  ok(!errors.length, 'no page errors ' + errors.join('; '));
  await ctx.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(fails.length ? '\nFAILED:\n' + fails.join('\n') : '\nALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
