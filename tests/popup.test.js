// Selection toolbar (touch + desktop), History and bank duplicate checks. Plain file:// page, no API.
const { chromium } = require('playwright'), path = require('path');
const fails = []; const ok = (c, m) => { if (!c) { fails.push(m); console.log('FAIL', m); } else console.log('ok  ', m); };
const F = 'file://' + path.resolve('dist/single.html');
(async () => {
  const b = await chromium.launch();
  const mk = async (o) => { const c = await b.newContext(o); const p = await c.newPage(); p.on('pageerror', e => fails.push('PAGEERROR ' + e.message)); await p.route('**/fonts.*/**', r => r.abort()); return p; };
  const selectIn = (p, sel, a, n) => p.evaluate(([sel, a, n]) => { const el = document.querySelector(sel), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (t.data.length > a + n) break; const r = document.createRange(); r.setStart(t, a); r.setEnd(t, a + n); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return JSON.stringify(r.getBoundingClientRect()); }, [sel, a, n]);

  // ---- mobile, touch
  const M = await mk({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true });
  await M.goto(F + '#articles/1'); await M.waitForTimeout(600);
  const wordPt = (sel, a, n) => M.evaluate(([sel, a, n]) => { const t = document.querySelector(sel).firstChild, r = document.createRange(); r.setStart(t, a); r.setEnd(t, a + n); const q = r.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, [sel, a, n]);
  ok(await M.evaluate(() => getComputedStyle(document.querySelector('.read p')).userSelect === 'none'), 'touch: native text selection is switched off in the reading text');
  let pt = await wordPt('.read p', 6, 1); await M.touchscreen.tap(pt.x, pt.y); await M.waitForTimeout(700);
  ok(await M.evaluate(() => !!document.querySelector('.pop') && document.querySelectorAll('.gbox').length >= 1 && getSelection().isCollapsed), 'touch: tapping a word opens the toolbar with a gold box and no native highlight');
  ok(await M.evaluate(() => !document.querySelector('[data-p="tr"]') && !/Translate\b/.test(document.querySelector('.pop .row').textContent)), 'toolbar has no Translate button');
  ok(await M.evaluate(() => !!document.querySelector('.pop .res').textContent.trim()), 'translation shows in the box');
  ok(await M.evaluate(() => { const r = [...document.querySelectorAll('.pop .row .btn')].map(b => Math.round(b.getBoundingClientRect().top)); return r.length === 4 && new Set(r).size === 1 && document.querySelector('.pop').getBoundingClientRect().height < 260; }), 'toolbar buttons share one line and the box stays small');
  const box = async () => M.evaluate(() => { const r = document.querySelector('.pop').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const b0 = await box(); const gb = await M.evaluate(() => { const r = document.querySelector('.gbox').getBoundingClientRect(); return { t: r.top, b: r.bottom }; });
  ok(b0.l >= 0 && b0.r <= 375 && b0.t >= 0 && b0.b <= 700, 'toolbar is inside the viewport');
  ok(b0.t >= gb.b - 1 || b0.b <= gb.t + 1, 'toolbar does not cover the tapped phrase');
  const len0 = await M.evaluate(() => cur.text.length); await M.click('[data-p="ext"]'); await M.waitForTimeout(300);
  ok(await M.evaluate(l => cur.text.length > l && !!document.querySelector('.pop') && document.querySelectorAll('.gbox').length >= 1, len0), 'the + button extends the phrase by the next word');
  const cdp = await M.context().newCDPSession(M), g = await M.evaluate(() => { const r = document.querySelector('.pop .grip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const b1 = await box(), sy = await M.evaluate(() => scrollY); await tp('touchStart', g.x, g.y); for (let i = 1; i <= 6; i++) await tp('touchMove', g.x, g.y - i * 20); await tp('touchEnd');
  await M.waitForTimeout(200); const b2 = await box();
  ok(b2.t < b1.t - 60, 'dragging the grip moves the toolbar');
  ok(await M.evaluate(s => scrollY === s, sy), 'dragging does not scroll the page');
  ok(await M.evaluate(() => document.querySelectorAll('.gbox').length >= 1), 'dragging keeps the gold box');
  await M.click('[data-p="ext"]'); await M.waitForTimeout(300); const b2b = await box();
  ok(Math.abs(b2b.t - b2.t) < 2, 'extending the phrase keeps the moved box in place');
  await M.setViewportSize({ width: 667, height: 375 }); await M.waitForTimeout(400); const b3 = await box();
  ok(b3.r <= 667 && b3.b <= 375 && b3.l >= 0 && b3.t >= 0, 'after rotation the box is clamped into the viewport');
  await M.setViewportSize({ width: 375, height: 700 }); await M.waitForTimeout(300);
  await M.touchscreen.tap(187, 8); await M.waitForTimeout(400);
  ok(await M.evaluate(() => !document.querySelector('.pop') && !document.querySelector('.gbox')), 'touch: tapping elsewhere dismisses the box and the gold marker');
  // speaking: tapping the Chinese must not expand the question; tapping the English must
  await M.goto(F + '#speaking/1'); await M.waitForTimeout(600);
  await M.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); scrollTo(0, 72); }); await M.waitForTimeout(700);
  const qz = await M.evaluate(() => { const z = document.querySelector('.q>summary .zh'), t = z.firstChild, r = document.createRange(); r.setStart(t, 1); r.setEnd(t, 2); const q = r.getBoundingClientRect(); const e = document.querySelector('.q>summary .qen').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, ex: e.left + 20, ey: e.top + e.height / 2 }; });
  await M.touchscreen.tap(qz.x, qz.y); await M.waitForTimeout(700);
  ok(await M.evaluate(() => !document.querySelector('.q').open && !!document.querySelector('.pop') && document.querySelectorAll('.gbox').length >= 1), 'speaking: tapping the Chinese opens the toolbar with a gold box and does not expand the question');
  await M.touchscreen.tap(qz.ex, qz.ey); await M.waitForTimeout(400);
  ok(await M.evaluate(() => document.querySelector('.q').open), 'speaking: tapping the English expands the question');

  // ---- desktop
  const D = await mk({ viewport: { width: 1280, height: 800 } });
  await D.goto(F + '#articles/1'); await D.waitForTimeout(600);
  const rd = JSON.parse(await selectIn(D, '.read p', 0, 4)); await D.waitForTimeout(900);
  ok(await D.evaluate(() => !!document.querySelector('.pop') && !getSelection().isCollapsed), 'desktop: highlighting opens the toolbar and keeps the selection');
  const g2 = await D.evaluate(() => { const r = document.querySelector('.pop .grip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 8, t: document.querySelector('.pop').getBoundingClientRect().left }; });
  await D.mouse.move(g2.x, g2.y); await D.mouse.down(); await D.mouse.move(g2.x + 200, g2.y - 20, { steps: 5 }); await D.mouse.up();
  ok(await D.evaluate(t => document.querySelector('.pop').getBoundingClientRect().left > t + 100 && !getSelection().isCollapsed, g2.t), 'desktop: box drags with the mouse and the selection survives');

  await D.goto(F + '#speaking/1'); await D.waitForTimeout(600);
  const dz = await D.evaluate(() => { const z = document.querySelector('.q>summary .zh'), t = z.firstChild, r = document.createRange(); r.setStart(t, 1); r.setEnd(t, 2); const q = r.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
  await D.mouse.click(dz.x, dz.y); await D.waitForTimeout(700);
  ok(await D.evaluate(() => !document.querySelector('.q').open && !!document.querySelector('.pop') && document.querySelectorAll('.gbox').length >= 1), 'desktop speaking: clicking the Chinese opens the toolbar and does not expand the question');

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
  // ---- Study notes pages
  const N = await mk({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  const errs = []; N.on('pageerror', e => errs.push(e.message));
  for (const [h, re] of [['phrases', /Linking words by purpose[\s\S]*Frames for Answers/], ['topicnotes', /Topic Explanations[\s\S]*Topic Map[\s\S]*Model Answers/], ['setnotes', /Essay Vocabulary[\s\S]*Film Vocabulary/], ['speaking/irp', /Starter Topics/], ['irp', /Starter Topics/]]) {
    await N.goto(F + '#' + h); await N.waitForTimeout(400);
    if (h === 'speaking/irp') continue;
    ok(await N.evaluate(re => re.test(document.querySelector('main').textContent) || re.test(document.querySelector('main').innerText), re) , 'page #' + h + ' renders its sections');
    ok(await N.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page #' + h + ' does not overflow at 390px');
  }
  await N.goto(F + '#phrases'); await N.waitForTimeout(300); await N.click('[data-fmt="phrases-j"]'); await N.click('#fm-phrases-j a:nth-child(3)'); await N.waitForTimeout(300);
  ok(await N.evaluate(() => scrollY > 300), 'jump menu scrolls to the section');
  await N.goto(F + '#practice'); await N.waitForTimeout(300);
  ok(await N.evaluate(() => ['topicnotes', 'setnotes', 'phrases'].every(h => document.querySelector(`a.card[href="#${h}"]`))), 'Practice > Reference links to the new pages');
  ok(await N.evaluate(() => !document.querySelector('.menu a[href="#topicnotes"]') && !document.querySelector('.sq a[href="#topicnotes"]')), 'new pages are not in the hamburger menu or on the home page');
  await N.goto(F + '#topicnotes'); await N.waitForTimeout(400);
  ok(await N.evaluate(() => !/Practice Questions/.test(document.querySelector('main').textContent) && document.querySelectorAll('.bl li .py').length > 40 && document.querySelectorAll('.bl li .gl').length > 40), 'topic notes: practice questions gone, bullets have pinyin and English');
  const kw = await N.evaluate(() => { const r = document.querySelector('.kwb').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await N.evaluate(() => document.querySelector('.kwb').scrollIntoView({ block: 'center' })); const kw2 = await N.evaluate(() => { const r = document.querySelector('.kwb').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await N.touchscreen.tap(kw2.x, kw2.y); await N.waitForTimeout(600);
  ok(await N.evaluate(() => !!document.querySelector('.pop') && document.querySelectorAll('.gbox').length === 0 && document.querySelectorAll('.kwb.picked').length === 1 && getComputedStyle(document.querySelector('.kwb.picked')).backgroundColor === 'rgb(218, 165, 32)'), 'topic map: the tapped box itself turns gold and no overlay is added');
  await N.touchscreen.tap(5, 8); await N.waitForTimeout(300);
  ok(await N.evaluate(() => !document.querySelector('.kwb.picked')), 'topic map: the gold clears when the toolbar closes');
  await N.goto(F + '#setnotes'); await N.waitForTimeout(300); await N.click('#sn-vocab>summary'); await N.waitForTimeout(200);
  ok(await N.evaluate(() => !document.getElementById('sn-vocab').open && document.getElementById('sn-film').open), 'essay toolkit: a heading folds only its own section');
  await N.goto(F + '#speaking'); await N.waitForTimeout(300);
  ok(await N.evaluate(() => !!document.querySelector('main a[href="#topicnotes"]')), 'speaking page links to Topic Notes');
  // ---- home phrase rotates between visits
  { const seen = new Set(); await N.goto(F + '#home'); for (let k = 0; k < 6; k++) { await N.reload(); await N.waitForTimeout(250); seen.add(await N.evaluate(() => document.getElementById('phr').textContent)); } ok(seen.size >= 4 && await N.evaluate(() => PHR[0].length > 3 && D.ph100.length === 100), 'home: a different phrase shows on each visit (' + seen.size + ' of 6 distinct), from a bank of 100'); }
  // ---- the story on the Pigeon page
  await N.goto(F + '#pigeon'); await N.waitForTimeout(400);
  ok(await N.evaluate(() => /From A Pigeon Called Feng by Cao Wenxuan/.test(document.querySelector('main').textContent) && !document.getElementById('pgtext').open), 'pigeon page: credit line shows and the story section starts collapsed');
  await N.click('#pgtext>summary'); await N.waitForTimeout(200);
  ok(await N.evaluate(() => document.querySelectorAll('.ps').length > 400), 'pigeon page: the whole story is there, one span per sentence');
  const ps = await N.evaluate(() => { const e = document.querySelectorAll('.ps')[3]; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2 }; });
  await N.touchscreen.tap(ps.x, ps.y); await N.waitForTimeout(400);
  ok(await N.evaluate(() => document.querySelectorAll('.ps.on').length >= 1 && getComputedStyle(document.querySelector('.ps.on')).boxShadow.includes('218, 165, 32') && /Qiuhu/.test(document.getElementById('pgtr').textContent) && !document.querySelector('.pop') && !document.querySelector('.gbox')), 'story: tapping a sentence marks it gold and shows the English');
  await N.click('[data-pgw]'); await N.waitForTimeout(600);
  ok(await N.evaluate(() => !!document.querySelector('.pop .res').textContent.trim()), 'story: Look Up Words opens the toolbar for the sentence');
  await N.evaluate(() => { document.querySelector('.pop')?.remove(); }); await N.click('[data-pgx]'); await N.waitForTimeout(150);
  ok(await N.evaluate(() => !document.querySelector('.ps.on') && !document.getElementById('pgtr')), 'story: Close clears the marker and the English');
  await N.click('#pgq>summary'); await N.waitForTimeout(200);
  ok(await N.evaluate(() => document.querySelectorAll('#pgq .qcard').length === 15 && [...document.querySelectorAll('#pgq .qcard')].every(c => c.querySelectorAll('.qt').length === 5)), 'pigeon page: 5 past and 10 predicted questions, five quotes each');
  ok(await N.evaluate(() => document.querySelectorAll('#pgqt .qtw').length === 25 && document.querySelectorAll('.qt').length >= 25), 'pigeon page: the quotation section holds 25 quotes');
  await N.evaluate(() => document.querySelector('#pgq .qt').scrollIntoView({ block: 'center' })); await N.click('#pgq .qt'); await N.waitForTimeout(200);
  ok(await N.evaluate(() => { const q = document.querySelector('#pgq .qt.on'); return !!q && !q.parentNode.querySelector('.qten').hidden && /Xiawang/.test(q.parentNode.querySelector('.qten').textContent) && !document.querySelector('.pop'); }), 'quotes: clicking one marks it gold and shows the published English');
  ok(await N.evaluate(() => !/agreement|permission agreement/i.test(document.querySelector('main').textContent) && !/Copyright_Permission/i.test(document.documentElement.innerHTML)), 'the page text does not mention any agreement');
  ok(errs.length === 0, 'no page errors on the new pages');
  await b.close();
  if (fails.length) { console.log('\nFAILED:\n' + fails.join('\n')); process.exit(1); } console.log('\nALL PASSED');
})();
