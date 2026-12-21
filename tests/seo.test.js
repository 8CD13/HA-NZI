// Every sitemap URL answers 200, is linked from somewhere reachable from "/", has one h1, a unique short title and
// description, valid JSON-LD and readable text without JavaScript.  Serves dist/ itself: npm test -- seo
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve('dist'), SITE = 'https://learnhanzi.uk';
const fails = []; const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
(async () => {
  await new Promise(r => server.listen(0, r)); const base = 'http://localhost:' + server.address().port;
  const b = await chromium.launch(), ctx = await b.newContext({ javaScriptEnabled: false }), page = await ctx.newPage();
  await page.route(u => !u.href.startsWith(base), r => r.abort());
  const map = [...fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod>/g)].map(m => m[1].slice(SITE.length));
  const seen = new Set(['/']), queue = ['/'], info = {};
  while (queue.length) {
    const u = queue.shift(), res = await page.goto(base + u, { waitUntil: 'domcontentloaded' });
    ok(res.status() === 200, u + ' status ' + res.status());
    const d = await page.evaluate(() => ({
      title: document.title, desc: document.querySelector('meta[name=description]')?.content || '', canon: document.querySelector('link[rel=canonical]')?.href,
      h1: document.querySelectorAll('h1').length, text: document.querySelector('main').innerText.length,
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent),
      noAlt: document.querySelectorAll('img:not([alt])').length,
      links: [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href')),
    }));
    info[u] = d;
    for (const l of d.links) { const [p, hash] = l.split('#'); if (p === '/' ) continue; if (!seen.has(p)) { seen.add(p); if (p.endsWith('/')) queue.push(p); else ok(fs.existsSync(path.join(root, p)), u + ' links to missing ' + p); } }
  }
  for (const u of map) {
    const d = info[u]; ok(!!d, 'orphan (in sitemap, not linked): ' + u); if (!d) continue;
    ok(d.h1 === 1, u + ' has ' + d.h1 + ' h1'); ok(d.title.length <= 60, u + ' title ' + d.title.length); ok(d.desc.length > 0 && d.desc.length <= 155, u + ' desc ' + d.desc.length);
    ok(d.canon === SITE + u, u + ' canonical ' + d.canon); ok(d.text > 250, u + ' only ' + d.text + ' chars without JavaScript'); ok(!d.noAlt, u + ' image without alt');
    ok(d.ld.length === 1, u + ' JSON-LD blocks ' + d.ld.length);
    for (const s of d.ld) try { const g = JSON.parse(s)['@graph']; ok(g.every(n => n['@type']), u + ' JSON-LD node without @type'); ok(g.filter(n => n['@type'] === 'BreadcrumbList').every(n => n.itemListElement.every((e, i) => e.position === i + 1 && e.name && e.item.startsWith(SITE))), u + ' breadcrumb'); } catch (e) { ok(false, u + ' JSON-LD does not parse'); }
  }
  for (const k of ['title', 'desc']) ok(new Set(map.map(u => info[u]?.[k])).size === map.length, 'duplicate ' + k);
  for (const p of Object.keys(info)) ok(map.includes(p), 'linked page missing from sitemap: ' + p);
  // the story text stays off the crawlable pages
  const story = JSON.parse(fs.readFileSync('content/pigeon-text.json', 'utf8')).sections[0][0][0][0];
  for (const u of map) ok(!fs.readFileSync(path.join(root, u, 'index.html'), 'utf8').split('<script')[0].concat(u === '/' ? '' : fs.readFileSync(path.join(root, u, 'index.html'), 'utf8')).includes(story), 'novel text on a public page: ' + u);
  // with JavaScript: home boots, and a #hash deep link draws its own page
  const js = await b.newPage(); const errs = []; js.on('pageerror', e => errs.push(e.message)); await js.route(u => !u.href.startsWith(base), r => r.abort());
  await js.goto(base + '/'); await js.waitForTimeout(900); ok(await js.locator('#phr').count() === 1, 'app did not take over the home page');
  await js.goto(base + '/speaking/'); await js.click('a.btn.red'); await js.waitForTimeout(900); ok(await js.locator('main h1').innerText() === 'Speaking', 'deep link into the app');
  ok(!errs.length, 'page errors: ' + errs);
  console.log(fails.length ? 'FAILED: ' + fails.length : `ALL PASSED (${map.length} sitemap pages)`);
  await b.close(); server.close(); process.exit(fails.length ? 1 : 0);
})();
