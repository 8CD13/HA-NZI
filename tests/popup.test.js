// Selection toolbar (touch + desktop), History and bank duplicate checks. Plain file:// page, no API.
const { chromium } = require('playwright'), path = require('path');
const fails = []; const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } else console.log('ok  ', m); };
const F = 'file://' + path.resolve('dist/index.html');
(async () => {
  const b = await chromium.launch();
  const mk = async (o) => { const c = await b.newContext(o); const p = await c.newPage(); p.on('pageerror', e => fails.push('PAGEERROR ' + e.message)); await p.route('**/fonts.*/**', r => r.abort()); return p; };
  const selectIn = (p, sel, a, n) => p.evaluate(([sel, a, n]) => { const el = document.querySelector(sel), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (t.data.length > a + n) break; const r = document.createRange(); r.setStart(t, a); r.setEnd(t, a + n); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return JSON.stringify(r.getBoundingClientRect()); }, [sel, a, n]);

  // ---- mobile, touch
  const M = await mk({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true });
  await M.goto(F + '#articles/1'); await M.waitForTimeout(600);
  const rc = JSON.parse(await selectIn(M, '.read p', 0, 4)); await M.waitForTimeout(900);
  ok(await M.evaluate(() => !document.querySelector('.pop')), 'touch: highlighting does not open the toolbar');
  ok(await M.evaluate(() => !getSelection().isCollapsed), 'touch: selection stays active');
  await M.touchscreen.tap(rc.left + rc.width / 2, rc.top + rc.height / 2); await M.waitForTimeout(500);
  ok(await M.evaluate(() => !!document.querySelector('.pop')), 'touch: tapping the selection opens the toolbar');
  ok(await M.evaluate(() => !/Translate\b/.test(document.querySelector('.pop .row').textContent) && !document.querySelector('[data-p="tr"]')), 'toolbar has no Translate button');
  ok(await M.evaluate(() => !!document.querySelector('.pop .res').textContent.trim()), 'translation shows in the box');
  const box = async () => M.evaluate(() => { const r = document.querySelector('.pop').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const b0 = await box(); const sr = JSON.parse(await M.evaluate(() => JSON.stringify(getSelection().getRangeAt(0).getBoundingClientRect())));
  ok(b0.l >= 0 && b0.r <= 375 && b0.t >= 0 && b0.b <= 700, 'toolbar is inside the viewport');
  ok(b0.t >= sr.bottom - 1 || b0.b <= sr.top + 1, 'toolbar does not cover the selection by default');
  // drag the grip with real touch events
  const cdp = await M.context().newCDPSession(M), g = await M.evaluate(() => { const r = document.querySelector('.pop .grip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sy = await M.evaluate(() => scrollY); await tp('touchStart', g.x, g.y); for (let i = 1; i <= 6; i++) await tp('touchMove', g.x, g.y - i * 20); await tp('touchEnd');
  await M.waitForTimeout(200); const b1 = await box();
  ok(b1.t < b0.t - 60, 'dragging the grip moves the toolbar');
  ok(await M.evaluate(s => scrollY === s, sy), 'dragging does not scroll the page');
  ok(await M.evaluate(() => !getSelection().isCollapsed), 'dragging does not clear the selection');
  // extend the selection while the box is moved: box refreshes and keeps its position
  await M.evaluate(() => { const s = getSelection(), r = s.getRangeAt(0); r.setEnd(r.endContainer, Math.min(r.endOffset + 3, r.endContainer.data.length)); s.removeAllRanges(); s.addRange(r); }); await M.waitForTimeout(900);
  const b2 = await box(); ok(Math.abs(b2.t - b1.t) < 2 && await M.evaluate(() => document.querySelector('.pop b').textContent.length >= 6), 'extended selection updates the box without moving it');
  await M.setViewportSize({ width: 667, height: 375 }); await M.waitForTimeout(400); const b3 = await box();
  ok(b3.r <= 667 && b3.b <= 375 && b3.l >= 0 && b3.t >= 0, 'after rotation the box is clamped into the viewport');
  await M.setViewportSize({ width: 375, height: 700 });
  // tap a single word (no selection)
  await M.evaluate(() => { getSelection().removeAllRanges(); document.querySelector('.pop')?.remove(); }); await M.waitForTimeout(100);
  const rp = JSON.parse(await selectIn(M, '.read p', 6, 1)); await M.evaluate(() => getSelection().removeAllRanges());
  await M.touchscreen.tap(rp.left + rp.width / 2, rp.top + rp.height / 2); await M.waitForTimeout(700);
  ok(await M.evaluate(() => !!document.querySelector('.pop') && document.querySelectorAll('.gbox').length >= 1 && getSelection().isCollapsed), 'touch: tapping a word opens the toolbar and marks the phrase with a gold box (no native highlight)');
  ok(await M.evaluate(() => { const r = [...document.querySelectorAll('.pop .row .btn')].map(b => Math.round(b.getBoundingClientRect().top)); return r.length === 3 && new Set(r).size === 1 && document.querySelector('.pop').getBoundingClientRect().height < 260; }), 'toolbar buttons share one line and the box stays small');
  await M.touchscreen.tap(187, 8); await M.waitForTimeout(400);
  ok(await M.evaluate(() => !document.querySelector('.gbox')), 'gold box is removed with the toolbar');
  ok(await M.evaluate(() => !document.querySelector('.pop')), 'touch: tapping elsewhere dismisses it');

  // ---- desktop
  const D = await mk({ viewport: { width: 1280, height: 800 } });
  await D.goto(F + '#articles/1'); await D.waitForTimeout(600);
  const rd = JSON.parse(await selectIn(D, '.read p', 0, 4)); await D.waitForTimeout(900);
  ok(await D.evaluate(() => !!document.querySelector('.pop') && !getSelection().isCollapsed), 'desktop: highlighting opens the toolbar and keeps the selection');
  const g2 = await D.evaluate(() => { const r = document.querySelector('.pop .grip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 8, t: document.querySelector('.pop').getBoundingClientRect().left }; });
  await D.mouse.move(g2.x, g2.y); await D.mouse.down(); await D.mouse.move(g2.x + 200, g2.y - 20, { steps: 5 }); await D.mouse.up();
  ok(await D.evaluate(t => document.querySelector('.pop').getBoundingClientRect().left > t + 100 && !getSelection().isCollapsed, g2.t), 'desktop: box drags with the mouse and the selection survives');

  // ---- History
  const H = await mk({ viewport: { width: 1280, height: 800 } });
  await H.goto(F + '#home'); await H.waitForTimeout(300);
  for (const h of ['speaking', 'speaking/1', 'practice', 'resources', 'articles', 'articles/3', 'grammar', 'setworks', 'account/overview', 'articles/3', 'articles/4']) { await H.evaluate(h => { location.hash = '#' + h }, h); await H.waitForTimeout(120); }
  await H.evaluate(() => { S.hist['a4'].at -= 120000; }); // so the next visits are not throttled
  const hist = () => H.evaluate(() => Object.entries(S.hist).sort((a, b) => b[1].at - a[1].at).map(([k, v]) => k));
  let l = await hist(); ok(JSON.stringify(l.sort()) === JSON.stringify(['a3', 'a4', 'grammar', 'speaking/1'].sort()), 'history records only learning pages: ' + l.join(','));
  await H.evaluate(() => { for (const k in S.hist) S.hist[k].at -= 300000; location.hash = '#articles/3'; }); await H.waitForTimeout(200);
  ok((await hist())[0] === 'a3' && (await hist()).length === 4, 'revisiting moves the entry to the top without duplicating');
  await H.evaluate(() => { location.hash = '#infinite'; }); await H.waitForTimeout(300);
  ok(await H.evaluate(() => { const e = S.hist['a' + INF.cur]; return e && e.u === '#articles/' + INF.cur && e.k === 'article'; }), 'Infinite Reading entry links to the specific article');
  for (let i = 5; i < 25; i++) { await H.evaluate(i => { for (const k in S.hist) S.hist[k].at -= 61000; location.hash = '#articles/' + i; }, i); await H.waitForTimeout(40); }
  ok((await hist()).length === 15, 'history is capped at 15');
  await H.evaluate(() => { location.hash = '#account/recent'; }); await H.waitForTimeout(300);
  ok(await H.evaluate(() => document.querySelectorAll('main .rows a.row').length === 15 && /ago|just now/.test(document.querySelector('main .rows .meta').textContent) && /Article/.test(document.querySelector('main .rows .meta').textContent)), 'History tab lists 15 linked entries with type and relative time');
  await H.click('[data-act="histclear"]'); await H.waitForTimeout(200);
  ok((await hist()).length === 0, 'Clear history empties it');

  // ---- Bank
  const B = await mk({ viewport: { width: 1280, height: 800 } });
  await B.goto(F + '#home'); await B.waitForTimeout(300);
  await B.evaluate(() => { addWord('学习', 'xuéxí', 'to study', '', ''); });
  ok(await B.evaluate(() => S.vocab.length === 1), 'first add works');
  await B.evaluate(() => { addWord('学习', 'xue2xi2', 'to learn', '', ''); }); await B.waitForTimeout(100);
  ok(await B.evaluate(() => S.vocab.length === 1 && !!document.querySelector('.dlg')), 'exact duplicate is not added and a prompt appears');
  await B.click('[data-bd="keep"]'); ok(await B.evaluate(() => S.vocab[0].e === 'to study' && !document.querySelector('.dlg')), 'Keep existing leaves the entry alone');
  await B.evaluate(() => { addWord('学习汉语', '', 'to study Chinese', '', ''); }); await B.waitForTimeout(100);
  ok(await B.evaluate(() => S.vocab.length === 1 && /contains/.test(document.querySelector('.dlg').textContent)), 'contains-match is flagged');
  await B.click('[data-bd="rep"]'); await B.waitForTimeout(100);
  ok(await B.evaluate(() => S.vocab.length === 1 && S.vocab[0].c === '学习汉语' && S.vocab[0].t > 0), 'Replace overwrites the entry and keeps its date');
  await B.evaluate(() => { S.srs['学习汉语'] = { d: 1, i: 3, e: 2.5, n: 2, l: 0 }; addWord('学', '', 'to study', '', ''); }); await B.waitForTimeout(100);
  ok(await B.evaluate(() => S.vocab.length === 2 && !document.querySelector('.dlg')), 'a single character is not matched against longer words');
  await B.evaluate(() => { addWord('事情', '', 'matter', '', ''); }); await B.evaluate(() => { addWord('实情', 'shíqíng', 'actual situation', '', ''); addWord('时情', 'shíqíng', 'x', '', ''); }); await B.waitForTimeout(100);
  await B.evaluate(() => { document.querySelectorAll('.dlg').forEach(d => d.remove()); });
  ok(await B.evaluate(() => S.vocab.some(v => v.c === '实情') && !S.vocab.some(v => v.c === '时情')), 'same pinyin with different characters is flagged as similar');
  await B.evaluate(() => { document.querySelectorAll('.dlg').forEach(d => d.remove()); addWord('电视', '', 'television', '', ''); }); await B.waitForTimeout(50);
  ok(await B.evaluate(() => S.vocab.some(v => v.c === '电视')), 'unrelated words are added normally');
  ok(await B.evaluate(() => { const n = S.vocab.length; return addWordQuiet('电视') === false && S.vocab.length === n; }), 'batch/import path skips an exact duplicate');
  await b.close();
  if (fails.length) { console.log('\nFAILED:\n' + fails.join('\n')); process.exit(1); } console.log('\nALL PASSED');
})();
