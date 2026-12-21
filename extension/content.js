/* The highlight popup on any page. Markup and behaviour follow openPop() in src/app.js; shared.js (generated) holds the
   styles and the dictionary, swap and placement code copied from the site. Everything lives in a shadow root. */
(() => {
const { CSS, FONTS, esc, ZH, lvl, lvTag } = HZ;
let host, root, ready, api, pop = null, cur = null, timer;
const send = m => chrome.runtime.sendMessage(m).then(r => { if (!r?.ok) throw new Error('failed'); return r.v; });
function mount() {
  if (host?.isConnected) return;
  host = document.createElement('hanzi-highlighter');
  host.style.cssText = 'all:initial';
  root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style><div id="r"></div>`;
  document.documentElement.append(host);
  if (!document.querySelector('link[data-hanzi]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.hanzi = '';
    document.documentElement.append(l);
  }
}
const load = () => ready || (ready = send({ type: 'data' }).then(d => { api = HZ.engine(d, send); }).catch(e => { ready = null; throw e; }));
const box = () => root.getElementById('r');
let GB = [];
const clearGold = () => { GB.forEach(d => d.remove()); GB = []; };
function goldBox(range) {
  clearGold();
  GB = [...range.getClientRects()].filter(r => r.width > 1).map(r => {
    const d = document.createElement('div'); d.className = 'gbox';
    d.style.cssText = `left:${r.left + scrollX - 2}px;top:${r.top + scrollY - 1}px;width:${r.width + 4}px;height:${r.height + 2}px`;
    box().append(d); return d;
  });
}
const MOVED = { on: false, x: 0, y: 0 };
function closePop(keep) { pop?.remove(); pop = null; cur = null; clearGold(); if (!keep) MOVED.on = false; }
const place = () => { if (pop) HZ.placePop(pop, cur, MOVED); };
function toast(m, link) {
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = esc(m) + (link ? ' <a href="https://learnhanzi.uk/#account/bank" target="_blank" rel="noopener">View Bank</a>' : '');
  box().append(t); setTimeout(() => t.remove(), link ? 4200 : 2600);
}
const block = n => (n.nodeType === 3 ? n.parentElement : n).closest('p,li,h1,h2,h3,h4,td,dd,blockquote,figcaption,div') || document.body;
function sentenceOf(node, t) {
  const txt = block(node).textContent, parts = txt.match(/[^。！？\n]+[。！？”]?/g) || [txt];
  return (parts.find(x => x.includes(t)) || txt).trim().slice(0, 200);
}
const res = h => { if (pop) { pop.querySelector('.res').innerHTML = h; place(); } };
const relTag = w => api.relOf(w) ? '<span class="tag rel">Edexcel Theme Word</span>' : '';
function showTr() {
  cur.tab = 'tr';
  const { E_, CE, DICT } = api, ws = api.zhWords(cur.text);
  const list = ws.length > 8 ? ws.filter(w => (E_(w)?.[2] || 9) >= 4).slice(0, 10) : ws;
  let h = (ws.length > 8 ? '<small>Longer selection: showing the harder words.</small>' : '') + list.map(w => {
    const e = E_(w), more = CE[w] && !DICT[w] && CE[w].length > 2 ? `<br><small>also ${esc(CE[w][2])}: ${esc(CE[w][3])}</small>` : '';
    return `<div class="w"><b lang="zh">${esc(w)}</b><span><span class="py">${esc(e ? e[0] : '')}</span> ${e && e[1] ? esc(e[1]) : '<span class="dim">not found in the dictionary</span>'} ${e ? (e[2] ? lvTag(e[2]) : '<span class="tag">Not in HSK</span>') : ''} ${relTag(w)}${more}</span></div>`;
  }).join('');
  if (api.offline()) h += '<small>Full dictionary not reachable: showing the built-in word list only.</small>';
  if (ws.length > 1 && cur.sent && cur.sent !== cur.text) h += `<p class="dim" style="margin:8px 0 3px">In this sentence:</p><p lang="zh">${esc(cur.sent).replace(esc(cur.text), m => `<mark class="sel">${m}</mark>`)}</p>`;
  h += `<a class="gt" target="_blank" rel="noopener" href="https://translate.google.com/?sl=zh-CN&tl=en&text=${encodeURIComponent(cur.sent || cur.text)}">Translate the Full Sentence ↗</a>`;
  res(h);
}
function showSw() {
  cur.tab = 'sw';
  const { E_, SW } = api, ws = api.zhWords(cur.text).filter(w => E_(w)).slice(0, 6);
  const rep = (w, a, py, en, l, rel) => `<button class="btn small" lang="zh" data-w="${esc(w)}" data-a="${esc(a)}">${esc(a)}</button><small> <span class="py">${esc(py)}</span> ${esc(en)} ${l ? lvl(l) : ''}${rel ? ' · Edexcel theme' : ''}</small><br>`;
  let h = '';
  for (const w of ws) {
    const cu = SW[w], cd = api.candidates(w).filter(x => !cu || !cu[0].includes(x.c)), l = E_(w)[2] || 0;
    h += `<div class="w"><b lang="zh">${esc(w)}</b><span>${l ? lvTag(l) : '<span class="tag">Not in HSK</span>'} ${relTag(w)}${cu ? `<br><small>Curated: ${esc(cu[1])}</small><br>${cu[0].map(a => { const d = E_(a); return rep(w, a, d?.[0] || '', (d?.[1] || '').split(';')[0], d?.[2] || 0, api.relOf(a)); }).join('')}` : ''}${cd.length ? `<br><small>Suggestions (matched by English meaning):</small><br>${cd.map(x => rep(w, x.c, x.py, x.en, x.lv, x.rel)).join('')}` : ''}${!cu && !cd.length ? '<br><small class="dim">No simpler alternative found.</small>' : ''}</span></div>`;
  }
  res((h || '<p class="dim">No words found to swap.</p>') + '<small>Suggestions are not guaranteed to fit the grammar or the nuance. Check before you swap.</small>');
}
function doRep(w, a) {
  const r = cur?.range;
  if (!r || r.startContainer !== r.endContainer || r.startContainer.nodeType !== 3) return toast('Select just the word in the text to swap it');
  const n = r.startContainer, at = n.data.slice(r.startOffset, r.endOffset).indexOf(w);
  if (at < 0) return toast('Select the word itself to swap it');
  const hit = document.createRange(); hit.setStart(n, r.startOffset + at); hit.setEnd(n, r.startOffset + at + w.length);
  const s = document.createElement('span');
  s.textContent = a; s.title = 'Click to undo this swap'; s.style.cssText = 'color:#DAA520;border-bottom:1px dotted #DAA520;cursor:pointer';
  s.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); s.replaceWith(w); toast('Swap undone'); });
  hit.deleteContents(); hit.insertNode(s);
  closePop(); getSelection().removeAllRanges(); toast('Swapped to ' + a + '. Click the gold word to undo');
}
async function queue(kind) {
  const c = cur.text, ctx = 'Web: ' + document.title.slice(0, 80);
  const item = kind === 'word'
    ? { id: 'w:' + c, kind, c, p: api.pinyinOf(c), e: api.meaningOf(c), x: cur.sent, ctx }
    : { id: 'p:' + c + '|' + ctx, kind, t: c, ctx };
  try { await send({ type: 'queue', item }); toast(kind === 'word' ? 'Added “' + c + '” to your bank' : 'Passage saved', kind === 'word'); }
  catch { toast('Could not save. Reload the page and try again'); }
}
function extend() {
  const r = cur?.range;
  if (!r || r.endContainer.nodeType !== 3) return;
  const n = r.endContainer, off = r.endOffset, tx = n.data;
  if (!ZH.test(tx[off] || '')) return toast('End of this passage');
  let b = off; while (b < tx.length && ZH.test(tx[b])) b++;
  r.setEnd(n, off + api.seg(tx.slice(off, b))[0].length);
  goldBox(r); openPop(n.data.slice(r.startOffset, r.endOffset), r, true);
}
function openPop(text, range, gold) {
  closePop(true);
  if (gold) goldBox(range);
  cur = { text, range, sent: sentenceOf(range.startContainer, text), tab: 'tr' };
  pop = document.createElement('div'); pop.className = 'pop';
  pop.innerHTML = `<div class="grip" title="Drag to move" aria-label="Drag to move"><i></i></div><b lang="zh" style="font-size:18.4px">${esc(text)}</b> <span class="py">${esc(api.pinyinOf(text))}</span><div class="row"><button class="btn small" data-p="sw" title="Swap for an easier word">Swap</button><button class="btn small red" data-p="add">Add to Bank</button><button class="btn small" data-p="save">Save</button><button class="btn small ext" data-p="ext" title="Add the next word to the phrase" aria-label="Add the next word">+</button></div><div class="res"></div>`;
  box().append(pop); place();
  pop.addEventListener('mousedown', e => e.preventDefault());
  pop.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = b.dataset.p;
    if (p === 'sw') { if (cur.tab === 'sw') showTr(); else { showSw(); api.needDict(cur.text).then(() => cur?.tab === 'sw' && showSw()); } }
    else if (p === 'add') queue('word');
    else if (p === 'save') queue('passage');
    else if (p === 'ext') extend();
    else if (b.dataset.a) doRep(b.dataset.w, b.dataset.a);
  });
  const g = pop.querySelector('.grip'); let dr = null;
  g.addEventListener('pointerdown', e => { e.preventDefault(); g.setPointerCapture(e.pointerId); const r = pop.getBoundingClientRect(); dr = { dx: e.clientX - r.left, dy: e.clientY - r.top }; });
  g.addEventListener('pointermove', e => { if (!dr) return; MOVED.on = true; MOVED.x = e.clientX - dr.dx; MOVED.y = e.clientY - dr.dy; place(); });
  g.addEventListener('pointerup', () => { dr = null; });
  showTr();
  const c0 = cur;
  api.needDict(text + c0.sent).then(() => { if (cur !== c0) return; pop.querySelector('.py').textContent = api.pinyinOf(text); if (c0.tab === 'sw') showSw(); else showTr(); });
}
function selection() {
  const s = getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const t = s.toString().trim(), el = s.anchorNode.nodeType === 3 ? s.anchorNode.parentElement : s.anchorNode;
  if (!ZH.test(t) || t.length > 80 || !el || el.closest('textarea,input,[contenteditable]:not([contenteditable=false])')) return null;
  return { t, range: s.getRangeAt(0).cloneRange() };
}
document.addEventListener('selectionchange', () => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const z = selection();
    if (!z || (pop && cur?.text === z.t)) return;
    try { await load(); } catch { return; }   // extension reloaded or updated: a page refresh fixes it
    mount(); openPop(z.t, z.range);
  }, 500);
});
document.addEventListener('mousedown', e => { if (pop && !e.composedPath().includes(host)) closePop(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
addEventListener('scroll', place, { passive: true, capture: true });
addEventListener('resize', place);
})();
