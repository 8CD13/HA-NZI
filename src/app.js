'use strict';
const D=JSON.parse(document.getElementById('data').textContent);
const DICT=D.dict,SW=D.swaps,SPK=D.spk,ST=D.stories;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ZH=/[\u4e00-\u9fff]/;
let S={vocab:[],notes:{},marks:[],passages:[],read:[],time:{},py:true,en:true,pig:'',edit:-1};
try{Object.assign(S,JSON.parse(localStorage.getItem('hanzi3')||'{}'))}catch{}
const save=()=>{try{localStorage.setItem('hanzi3',JSON.stringify(S))}catch{}};
const main=$('#main');
const ICON={home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',speaking:'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',listening:'M4 14v-2a8 8 0 0 1 16 0v2M4 14h4v6H4zM16 14h4v6h-4z',reading:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',writing:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',menu:'M4 7h16M4 12h16M4 17h16',setworks:'M4 19.5V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H19v-5',stories:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',practice:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',reference:'M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01',account:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),2600)}
const lvl=l=>!l?'not in HSK list':l<=6?'HSK '+l:'HSK 7–9';
const lvTag=l=>l?`<span class="tag lv">${lvl(l)}</span>`:'';
/* ---------- dictionary helpers ---------- */
/* Full dictionary: CC-CEDICT shards in dict/NN.json, fetched on first use and cached in IndexedDB. Built-in DICT (HSK + glossed words) always wins. */
const CE={},CEP={};let CEOK=true;
const E_=w=>DICT[w]||(CE[w]?[CE[w][0],CE[w][1],0]:null);
const shardOf=c=>c.codePointAt(0)%64;
const idb=()=>new Promise((ok,no)=>{try{const r=indexedDB.open('hanzi-dict',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}});
async function idbGet(k){try{const db=await idb();return await new Promise(ok=>{const q=db.transaction('s').objectStore('s').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok()})}catch{return}}
async function idbPut(k,v){try{const db=await idb();db.transaction('s','readwrite').objectStore('s').put(v,k)}catch{}}
const loadShard=n=>CEP[n]||(CEP[n]=(async()=>{const k='cedict-v1-'+n;let d=await idbGet(k);if(!d){try{const r=await fetch('dict/'+String(n).padStart(2,'0')+'.json');if(!r.ok)throw 0;d=await r.json();idbPut(k,d)}catch{CEOK=false;return}}Object.assign(CE,d)})());
const needDict=t=>Promise.all([...new Set([...t].filter(c=>ZH.test(c)).map(shardOf))].map(loadShard));
function seg(t){const o=[];let i=0;while(i<t.length){let hit=null;for(let n=Math.min(10,t.length-i);n>0;n--){const w=t.substr(i,n);if(DICT[w]||CE[w]){hit=w;break}}if(hit){o.push(hit);i+=hit.length}else{o.push(t[i]);i++}}return o}
const zhWords=t=>seg(t).filter(w=>ZH.test(w));
const pinyinOf=t=>zhWords(t).map(w=>E_(w)?.[0]||'').join(' ').trim();
function meaningOf(t){if(E_(t)?.[1])return E_(t)[1];return zhWords(t).map(w=>(E_(w)?.[1]||'').split(';')[0]).filter(Boolean).join(' / ')}
function levelOf(t){let m=0;for(const w of zhWords(t)){const l=E_(w)?.[2];if(!l)return 0;m=Math.max(m,l)}return m}
/* ---------- bank ---------- */
function addWord(c,p,e,x,ctx,tag){if(S.vocab.some(v=>v.c===c)){toast('Already in your bank');return false}S.vocab.push({c,p:p||pinyinOf(c),e:e||meaningOf(c),x:x||'',ctx:ctx||'',tag:tag||'',lv:levelOf(c),t:Date.now()});save();return true}
/* ---------- rendering helpers ---------- */
const star=k=>`<button class="star" data-star="${k}" aria-label="Bookmark">${S.marks.includes(k)?'★':'☆'}</button>`;
const note=(k,ph='Your notes')=>`<textarea rows="3" data-note="${esc(k)}" placeholder="${ph}">${esc(S.notes[k]||'')}</textarea>`;
const zhp=t=>`<p lang="zh">${esc(t)}</p>`;
const tools=()=>`<div class="tools"><button class="btn small ${S.py?'on':''}" data-set="py">Pinyin: ${S.py?'on':'off'}</button><button class="btn small ${S.en?'on':''}" data-set="en">English: ${S.en?'on':'off'}</button></div>`;
const thTag=n=>`<span class="tag t${n}">Theme ${n}</span>`;
function rich(s){s=esc(s).replace(/\s*\(([^()]*?[\u4e00-\u9fff][^()]*?)\)/g,(m,i)=>' '+i);return s.replace(/[\u4e00-\u9fff]+/g,w=>{const g=SPK.gloss[w],p=g?g[0]:(DICT[w]?.[0]||'');return `<span class="chip" lang="zh" data-w="${w}">${w}<small>${esc(p)}</small></span>`})}
const card=(href,t,d,c,i)=>`<a class="card" style="--c:${c}" href="#${href}"><b>${t}</b>${d}</a>`;
const hub=(t,l,intro='',cls='')=>`<h1>${t}</h1>${intro}<div class="cards ${cls}">${l.map((x,i)=>card(...x,COL[i%4])).join('')}</div>`;
const sq=(k,t,d,c,h=k)=>`<a class="card" style="--c:${c}" href="#${h}">${ic(k)}<div><b>${t}</b><p>${d}</p></div></a>`;
/* ---------- speaking ---------- */
function qHTML(q){const keys=q.keys.map(k=>[k,SPK.gloss[k][0],SPK.gloss[k][1]]),qw=q.qw.map(w=>[w,DICT[w][0],DICT[w][1].split(';')[0]]);
const row=r=>`<tr><td class="zh" lang="zh">${r[0]}</td><td><span class="py">${esc(r[1])}</span> <span class="gl">${esc(r[2])}</span></td><td><button class="btn small" data-addt="${r[0]}|${q.id}">+ Bank</button></td></tr>`;
return `<details class="q" id="q-${q.id}" data-ctx="Speaking ${q.id}" style="--ac:${COL[q.th-1]}"><summary><span class="qid">${q.id}</span><span class="zh" lang="zh">${esc(q.zh)}</span>${star('q:'+q.id)}<span class="py">${esc(q.py)}</span><span class="en qen">${esc(q.en)}</span></summary><div class="body">
<h4>Answer structure (stance, then explanation, evidence, reinforcement)</h4><ol class="steps">${q.logic.split(' → ').map(s=>`<li>${rich(s)}</li>`).join('')}</ol>
<h4>Vocabulary bank</h4><table class="vt">${keys.map(row).join('')}${qw.length?`<tr><td colspan="3"><small>Words in the question</small></td></tr>`+qw.map(row).join(''):''}</table>
<button class="btn small red" data-addall="${q.id}">Add all to my bank</button>${note('q:'+q.id,'Your own answer or notes')}</div></details>`}
const routes={};
routes.speaking=(th,qid)=>{if(!th)return hub('Speaking',THEME_INFO.map(([n,d],i)=>['speaking/'+(i+1),n,d+` ${SPK.qs.filter(q=>q.th==i+1).length} questions.`]),'<p class="dim">Pick a theme. Each question has an English answer structure with key Chinese terms, plus a vocabulary bank.</p>','two')+`<p style="margin-top:1rem"><a class="btn" href="#irp">Independent Research Project</a> <a class="btn" href="#reference">Phrases and grammar</a></p>`;
const n=+th,qs=SPK.qs.filter(q=>q.th===n);if(!qs.length)return '<h1>Not found</h1>';
return `<h1 style="color:${COL[n-1]}">Theme ${n}: ${esc(THEME_INFO[n-1][0])}</h1><p class="dim">${esc(THEME_INFO[n-1][1])} ${qs.length} questions in ${SPK.topics[n].length} topics.</p>${tools()}<div class="tools">${SPK.topics[n].map((t,i)=>`<a class="btn small" href="#speaking/${n}" data-jump="tp${n}-${i}">${esc(t.name)}</a>`).join('')}</div>`+SPK.topics[n].map((t,i)=>`<h2 id="tp${n}-${i}" style="color:${COL[n-1]}">${esc(t.name)}</h2>`+qs.filter(q=>q.topic===i).map(qHTML).join('')).join('')};
/* ---------- stories ---------- */
let F={th:0};
const storyTags=s=>`<span class="tag">${esc(s.typeEn)}</span><span class="tag lv">${esc(String(s.level||'HSK 3–4').split(/[，,]/)[0])}</span><span class="tag">${esc(s.mins)}</span>${thTag(s.edx)}${s.themeEn.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}`;
function storyHTML(s){return `<article class="story" id="s-${s.id}" data-id="${s.id}" data-ctx="Story: ${esc(s.en)}" style="--ac:${COL[s.edx-1]}"><div style="display:flex;justify-content:space-between;gap:.5rem"><h2>${esc(s.en)}</h2>${star('s:'+s.id)}</div><p class="zt" lang="zh">${esc(s.title)}</p><div>${storyTags(s)}</div>
<div class="read" lang="zh">${s.body.map(([t,x])=>t==='h'?`<h4>${esc(x)}</h4>`:`<p>${esc(x)}</p>`).join('')}</div>
<div class="tools"><button class="btn small ${S.read.includes(s.id)?'on':''}" data-done="${s.id}">${S.read.includes(s.id)?'Read ✓':'Mark as read'}</button></div>
<details><summary>Comprehension questions</summary>${s.qa.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</details>${note('s:'+s.id,'Notes on this story')}
<div class="tools"><button class="btn small" data-next>Next story ↓</button></div></article>`}
routes.stories=id=>{if(id)return storyHTML(ST.find(s=>s.id==id)||ST[0]);
return `<h1>Story library</h1><p class="dim">${ST.length} stories so far. Tap a card to read; highlight any Chinese to translate, swap or save it. <a class="btn small" href="#infinite">Infinite reading</a></p><div class="tools"><button class="btn small ${F.th?'':'on'}" data-fth="0">All themes</button>${[1,2,3,4].map(n=>`<button class="btn small ${F.th==n?'on':''}" data-fth="${n}">Theme ${n}</button>`).join('')}</div><div class="cards">${ST.filter(s=>!F.th||s.edx==F.th).map(s=>`<a class="card" style="--c:${COL[s.edx-1]}" href="#stories/${s.id}"><b>${esc(s.en)}</b><span lang="zh" class="dim">${esc(s.title)}</span><br>${storyTags(s).split('</span>').slice(0,3).join('</span>')}</span>${S.read.includes(s.id)?'<br><small>Read ✓</small>':''}${S.time[s.id]?`<small> ${Math.round(S.time[s.id]/60)} min spent</small>`:''}</a>`).join('')}</div>`};
let feed={order:[],i:0};
function nextFeed(){if(feed.i>=feed.order.length){const un=ST.filter(s=>(!F.th||s.edx==F.th));const pool=un.filter(s=>!S.read.includes(s.id)),src=pool.length?pool:un;feed.order=feed.order.concat(src.map(s=>s.id).sort(()=>Math.random()-.5))}
const id=feed.order[feed.i++];return ST.find(s=>s.id===id)}
routes.infinite=()=>{feed={order:[],i:0};return `<h1>Infinite reading</h1><p class="dim">A new story appears as you scroll. Unread stories come first.</p><div class="tools"><button class="btn small ${F.th?'':'on'}" data-fth="0" data-feed>All themes</button>${[1,2,3,4].map(n=>`<button class="btn small ${F.th==n?'on':''}" data-fth="${n}" data-feed>Theme ${n}</button>`).join('')}</div><div id="feed"></div><div id="sentinel" style="height:1px"></div>`};
function loadMore(){const f=$('#feed');if(!f)return;const s=nextFeed();if(!s)return;f.insertAdjacentHTML('beforeend',storyHTML(s))}
let io=null;function setupFeed(){io?.disconnect();const sn=$('#sentinel');if(!sn)return;loadMore();io=new IntersectionObserver(e=>{if(e[0].isIntersecting)loadMore()},{rootMargin:'600px'});io.observe(sn)}
/* ---------- vocab ---------- */
function csv(mode,rows){const f=s=>'"'+String(s).replace(/"/g,'""')+'"';return rows.map(v=>{const z=(v.c+' '+(v.p||'')).trim();return (mode==='en'?[v.e,z]:[z,v.e]).map(f).join(',')}).join('\n')}
const vRow=(v,i)=>S.edit===i?`<section><input data-ef="c" value="${esc(v.c)}" size="8"> <input data-ef="p" value="${esc(v.p)}" size="10"> <input data-ef="e" value="${esc(v.e)}" size="16"><br><input data-ef="x" value="${esc(v.x)}" placeholder="Example sentence" style="width:100%;margin:.3rem 0"><input data-ef="tag" value="${esc(v.tag)}" placeholder="Tag (theme, topic, grammar type)"> <button class="btn small red" data-saveedit="${i}">Save</button> <button class="btn small" data-edit="-1">Cancel</button></section>`:`<section><input type="checkbox" data-sel="${i}" checked aria-label="Include in export"> <span class="zh" lang="zh" style="font-size:1.3rem">${esc(v.c)}</span> <span class="py">${esc(v.p)}</span> <span class="gl">${esc(v.e)}</span> ${lvTag(v.lv)}${v.tag?`<span class="tag">${esc(v.tag)}</span>`:''}<br>${v.x?`<small lang="zh">${esc(v.x)}</small><br>`:''}${v.ctx?`<small>From: ${esc(v.ctx)}</small><br>`:''}<button class="btn small" data-edit="${i}">Edit</button> <button class="btn small" data-del="${i}">Delete</button></section>`;
routes.vocab=()=>`<h1>My vocabulary bank</h1><p class="dim">${S.vocab.length} words. Highlight Chinese anywhere to add more.</p>${tools()}<section><b>Add a word</b><br><input id="vc" placeholder="Chinese" size="8"> <input id="vp" placeholder="Pinyin" size="10"> <input id="ve" placeholder="English" size="16"> <input id="vx" placeholder="Example sentence" style="width:100%;margin:.3rem 0"><button class="btn small red" data-act="add">Add word</button></section>
<section><b>Export for Anki</b> <small>(no header row; tick the words to include)</small><br><select id="mode"><option value="en">English → Chinese + pinyin</option><option value="zh">Chinese + pinyin → English</option></select> <button class="btn" data-act="anki">Download CSV</button> <button class="btn" data-act="copycsv">Copy CSV</button> <button class="btn" data-act="export">Back up</button> <label class="btn">Restore <input type="file" id="imp" accept=".json" hidden></label></section>${S.vocab.map(vRow).join('')||'<p>Nothing here yet. Highlight Chinese in a story or tap <b>+ Bank</b> on a question.</p>'}`;
let CARD={i:0,flip:false,dir:'zh'};
routes.cards=()=>{if(!S.vocab.length)return '<h1>Flashcards</h1><p>Add words to your bank first. Try <a href="#words">theme vocabulary</a>.</p>';const v=S.vocab[CARD.i%S.vocab.length],front=CARD.dir==='zh'?`<span lang="zh" style="font-size:2.6rem">${esc(v.c)}</span>`:`<span style="font-size:1.5rem">${esc(v.e)}</span>`,back=CARD.dir==='zh'?`${esc(v.p)} · ${esc(v.e)}`:`<span lang="zh" style="font-size:2rem">${esc(v.c)}</span> ${esc(v.p)}`;
return `<h1>Flashcards</h1><section style="text-align:center;padding:2rem"><p>${front}</p><p>${CARD.flip?back:'…'}</p></section><button class="btn" data-f="flip">Show answer</button> <button class="btn red" data-f="next">Next card</button> <button class="btn" data-f="dir">${CARD.dir==='zh'?'Chinese → English':'English → Chinese'}</button>`};
routes.words=()=>'<h1>Theme vocabulary</h1>'+Object.keys(CORE).map(s=>`<section><h3>${s}</h3>${CORE[s].split(';').map(w=>w.split('|')).map(([c,p,e])=>`<p><span lang="zh" style="font-size:1.2rem">${c}</span> <span class="py">${p}</span> <span class="gl">${e}</span> <button class="btn small" data-addt="${c}|${s}">+ Bank</button></p>`).join('')}</section>`).join('');
/* ---------- other pages ---------- */
routes.home=()=>{const nx=ST.find(s=>!S.read.includes(s.id))||ST[0],mins=Math.round(Object.values(S.time).reduce((a,b)=>a+b,0)/60);
const last=S.last&&S.last.h?S.last:null;
return `<div class="hero"><h1>Aim for the A*, one sentence at a time.</h1><p>Practice for Edexcel A level Chinese: speaking questions with answer structures, graded reading and your own word bank. Highlight any Chinese to translate it, swap it or save it.</p></div>
<div class="sq">${sq('speaking','Speaking','158 questions with answer plans.',COL[0])}${sq('listening','Listening','Clips with English questions.',COL[1],'listening')}${sq('reading','Reading','Stories and comprehension.',COL[2],'stories')}</div>
<h2>Continue where you left off</h2><div class="cards">${last?card(last.h,esc(last.t),'Pick up where you stopped.',COL[0]):''}${card('stories/'+nx.id,nx.en,`<span lang="zh" class="dim">${esc(nx.title)}</span><br>${esc(nx.typeEn)}, ${esc(nx.mins)}`,COL[nx.edx-1])}</div>
<h2>Your progress</h2><section class="stats"><span><b>${S.read.length}</b> of ${ST.length} stories read</span><span><b>${mins}</b> minutes reading</span><span><b>${S.vocab.length}</b> words in your bank</span><span><b>${S.marks.length}</b> bookmarks</span></section>
<h2>The four themes</h2><div class="cards two">${THEME_INFO.map(([n,d],i)=>card('speaking/'+(i+1),n,d,COL[i])).join('')}</div>
<h2>Set works</h2><div class="cards">${card('pigeon',PIGEON.en,`<span lang="zh">《${PIGEON.zh}》</span> by Cao Wenxuan`,COL[2])}${card('bicycle',BICYCLE.en,`<span lang="zh">《${BICYCLE.zh}》</span>, film by Wang Xiaoshuai`,COL[3])}</div>
<h2>Phrase to try</h2><section>${zhp('随着科技的发展，人们的生活方式发生了很大的变化。')}<p class="dim">With the development of technology, the way people live has changed greatly.</p></section>`};
routes.setworks=()=>hub('Set works',[['pigeon',PIGEON.en,'Study page for the set work.'],['bicycle',BICYCLE.en,'Study page for the set film.'],['essays','Essay plans','Plans, a model paragraph and a writing box.']],'<p class="dim">Notes in my own words. Paste your own copy of a text to highlight and translate it.</p>');
routes.reference=()=>hub('Reference',[['grammar','Grammar patterns','Structures with examples.'],['phrases','Phrases and idioms','Linking phrases and idioms, grouped by purpose.'],['words','Theme vocabulary','Core words by sub-theme.']]);
const trBlock=(k,t)=>`<h2>${t}</h2>`+TR[k].map(([a,b],i)=>`<section><p ${k==='zh'?'lang="zh"':''}>${a}</p>${note('tr:'+k+i,'Your translation')}<details><summary>Model answer</summary><p ${k==='en'?'lang="zh"':''}>${b}</p></details></section>`).join('');
routes.practice=()=>hub('Practice',[['exercises','Grammar exercises','Gap fills and sentence building.'],['translate','Translation','English to Chinese and back.'],['stories','Reading comprehension','Stories with English questions.'],['listening','Listening','Clips with English questions.'],['paper1','Timed Paper 1 mini-set','Ten minutes, three tasks.']]);
routes.translate=()=>`<h1>Translation practice</h1>${trBlock('en','English to Chinese')}${trBlock('zh','Chinese to English')}`;
let BUILT=[[],[],[]];const shuf=(w)=>w.map((_,j)=>j).sort((a,b)=>((a*7+3)%w.length)-((b*7+3)%w.length)||a-b);
routes.exercises=()=>`<h1>Grammar exercises</h1><h2>Gap fill</h2><section>${GAPS.map(([q],i)=>`<p><span lang="zh">${q}</span> <input data-gap="${i}" size="5" lang="zh" aria-label="Missing word"></p>`).join('')}<button class="btn red" data-act="check">Check answers</button> <span id="score"></span></section><h2>Sentence building</h2><p class="dim">Tap the words in the right order.</p>`+ORDER.map((w,i)=>`<section><p lang="zh" style="font-size:1.3rem">${BUILT[i].map(j=>w[j]).join('')||'…'}</p>${shuf(w).filter(j=>!BUILT[i].includes(j)).map(j=>`<button class="btn" lang="zh" data-o="${i}-${j}">${w[j]}</button>`).join(' ')} <button class="btn small" data-r="${i}">Reset</button><p>${BUILT[i].length===w.length?(BUILT[i].every((j,k)=>j===k)?'Correct!':'Not quite. Reset and try again.'):''}</p></section>`).join('');
routes.grammar=()=>'<h1>Grammar patterns</h1>'+GRAMMAR.map(([p,m,z,e])=>`<section><h3 lang="zh">${p}</h3><p class="dim">${m}</p>${zhp(z)}<p class="dim">${e}</p></section>`).join('');
routes.phrases=()=>'<h1>Phrases and idioms</h1><p class="dim">Grouped by purpose. Tap and hold to highlight and add to your bank.</p>'+PHRASES.map(([t,l])=>`<section><h3>${t}</h3>${l.map(([z,e])=>`<p><span lang="zh" style="font-size:1.15rem">${z}</span> <span class="gl">${e}</span></p>`).join('')}</section>`).join('');
const essayBox=(a,k,q,plan,para)=>`<details class="q" style="--ac:${COL[2]}" data-ctx="Essay"><summary><span class="qid">✎</span><span class="zh" style="font-family:inherit;font-size:1.05rem">${q}</span></summary><div class="body"><p class="dim" lang="zh">${a}</p><ol class="steps">${plan.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>${para?'<h4>Model paragraph</h4>'+zhp(para):''}<textarea rows="8" data-note="e:${k}" data-count placeholder="Write your essay here">${esc(S.notes['e:'+k]||'')}</textarea><small class="cnt">${(S.notes['e:'+k]||'').length} characters</small></div></details>`;
routes.essays=()=>'<h1>Essay practice</h1><p class="dim">Plans only for now. Add quotations from your own copy.</p>'+ESSAYS.map(e=>essayBox(...e)).join('');
function work(W,k,extra=''){return `<h1>${W.en}</h1><p class="dim"><span lang="zh">《${W.zh}》</span> · ${W.by}</p>`+W.blocks.map(([t,l])=>`<section><h3>${t}</h3><ul>${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')+`<h2>Essay questions</h2>`+ESSAYS.filter(e=>e[0].includes(W.zh)).map(e=>essayBox(...e)).join('')+extra+`<h2>Your notes</h2>`+note('w:'+k)}
routes.bicycle=()=>work(BICYCLE,'bicycle');
routes.pigeon=()=>work(PIGEON,'pigeon',`<h2>Your copy of the text</h2><section data-ctx="Set work: ${PIGEON.en}"><p class="dim">Paste your own copy here. It stays in this browser only, and highlight-to-translate works on it.</p><textarea id="pig" rows="6" placeholder="Paste the Chinese text">${esc(S.pig)}</textarea><button class="btn small" data-act="savepig">Save text</button> <button class="btn small" data-act="clearpig">Clear</button><div class="read" lang="zh">${S.pig.split(/\n+/).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('')}</div></section>`);
routes.irp=()=>'<h1>Independent Research Project</h1><p class="dim">Task 2 of the speaking exam: present your research question and two sources, then discuss.</p>'+IRP_BLOCKS.map(([t,l])=>`<section><h3>${t}</h3>${l.map(x=>ZH.test(x)&&!/[a-z]/i.test(x)?zhp(x):`<p lang="${ZH.test(x)?'zh':'en'}">${esc(x)}</p>`).join('')}</section>`).join('')+note('w:irp','Your research question and notes');
let CL=0;
function say(t){if(!window.speechSynthesis)return toast('Audio is not supported in this browser');speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='zh-CN';u.rate=.85;speechSynthesis.speak(u);toast('Playing. No sound? Your device may lack a Chinese voice.')}
routes.listening=()=>'<h1>Listening</h1><p class="dim">Audio uses your device\'s Chinese voice. Answer in English, then check the transcript.</p>'+CLIPS.map(([t,q,a],i)=>`<section><button class="btn" data-say="${i}">${ic('listening')} Play clip ${i+1}</button><p>${q}</p><details><summary>Answer and transcript</summary><p>${a}</p>${zhp(t)}</details></section>`).join('')+'<a class="btn" href="#paper1">Timed Paper 1 mini-set</a>';
routes.paper1=()=>`<h1>Timed Paper 1 mini-set</h1><p class="dim">A short practice set, not a full paper.</p><button class="btn red" data-act="timer">Start 10 minutes</button> <b id="clock">10:00</b>
<section><h3>Listening</h3><button class="btn" data-say="L">${ic('listening')} Play audio</button>${LISTEN_Q.map(([q,a])=>`<p>${q}</p><textarea rows="2"></textarea><details><summary>Answer</summary>${a}</details>`).join('')}<details><summary>Transcript</summary>${zhp(LISTEN)}</details></section>
<section><h3>Reading</h3>${zhp(READ_TEXT)}${READ_Q.map(([q,a])=>`<p>${q}</p><textarea rows="2"></textarea><details><summary>Answer</summary>${a}</details>`).join('')}</section>${trBlock('zh','Translation into English')}`;
routes.saved=()=>{const items=S.marks.map(k=>{const[t,id]=k.split(':');if(t==='q'){const q=SPK.qs.find(x=>x.id===id);return q?`<section><a href="#speaking/${q.th}/${q.id}"><b>${q.id}</b> <span lang="zh">${esc(q.zh)}</span></a><br><small>${esc(q.en)}</small></section>`:''}const s=ST.find(x=>x.id==id);return s?`<section><a href="#stories/${s.id}"><b>${esc(s.en)}</b> <span lang="zh" class="dim">${esc(s.title)}</span></a></section>`:''}).join('');
return `<h1>Saved</h1><h2>Bookmarks</h2>${items||'<p>Tap ☆ next to a question or story to keep it here.</p>'}<h2>Favourite passages</h2>${S.passages.map((p,i)=>`<section><p lang="zh">${esc(p.t)}</p><small>${esc(p.ctx||'')}</small> <button class="btn small" data-delp="${i}">Remove</button></section>`).join('')||'<p>Highlight Chinese and choose Save passage.</p>'}`};
routes.account=()=>hub('Account',[['vocab','Vocabulary bank',S.vocab.length+' words. Edit, export to Anki, back up.'],['cards','Flashcards','Review your saved words.'],['saved','Bookmarks and passages',S.marks.length+' bookmarks, '+S.passages.length+' passages.'],['settings','Settings','Pinyin, English and your data.'],['resources','Resources and credits','Official documents and data sources.']],'<section><b>Guest mode</b><p class="dim">Sign-in is not set up yet. Everything is saved in this browser only.</p></section>');
routes.resources=()=>'<h1>Resources and credits</h1><p class="dim">Official Pearson Edexcel documents for A level Chinese (9CN0).</p>'+RESOURCES.map(([u,t])=>`<section><a href="${u}" target="_blank" rel="noopener">${esc(t)} ↗</a></section>`).join('')+'<h2>Credits</h2><section><p><b>CC-CEDICT</b> supplies the full dictionary used by Translate and Swap. It is published by MDBG and maintained by its community, under the <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">Creative Commons Attribution-ShareAlike 4.0</a> licence. The files in <code>dict/</code> are adapted from it (pinyin converted to tone marks, long entries shortened) and are shared under the same licence.</p><p><b>HSK word lists</b> come from the open-source complete-hsk-vocabulary project. HSK levels show the easier of the 2.0 and 3.0 lists. The licence of that data has not been checked yet.</p><p><b>Swap suggestions</b> are generated by matching English meanings. They are suggestions only, not a guarantee of correct grammar or nuance. The curated swaps are written by hand.</p></section>';
routes.settings=()=>`<h1>Settings</h1>${tools()}<section><b>Character style</b><p class="dim">Simplified only for now. Traditional will come later.</p></section><section><b>Your data</b><p class="dim">Everything is stored in this browser. Use Back up in the vocabulary bank to move it.</p><button class="btn" data-act="reset">Clear all my data</button></section>`;
/* ---------- search ---------- */
function search(q){q=q.trim();if(!q)return route();const L=q.toLowerCase(),out=[];
const sec=(t,items)=>items.length?`<h2>${t} (${items.length})</h2>`+items.join(''):'';
const sp=SPK.qs.filter(x=>(x.zh+x.py+x.en+x.logic).toLowerCase().includes(L)).slice(0,15).map(x=>`<section><a href="#speaking/${x.th}/${x.id}"><b>${x.id}</b> <span lang="zh">${esc(x.zh)}</span></a><br><small>${esc(x.en)}</small></section>`);
const stt=ST.filter(s=>(s.en+s.title+s.body.map(b=>b[1]).join('')).toLowerCase().includes(L)).slice(0,10).map(s=>{const t=s.body.map(b=>b[1]).join('');const i=t.toLowerCase().indexOf(L);return `<section><a href="#stories/${s.id}"><b>${esc(s.en)}</b> <span lang="zh" class="dim">${esc(s.title)}</span></a>${i>=0?`<br><small lang="zh">…${esc(t.slice(Math.max(0,i-18),i+30))}…</small>`:''}</section>`});
let dict=[];if(ZH.test(q)){dict=Object.keys(DICT).filter(w=>w.startsWith(q)).slice(0,8)}else{dict=Object.keys(DICT).filter(w=>DICT[w][0].replace(/\s/g,'')===L.replace(/\s/g,'')||DICT[w][1].toLowerCase().includes(L)).slice(0,8)}
const dc=dict.map(w=>`<section><span lang="zh" style="font-size:1.2rem">${w}</span> <span class="py">${esc(DICT[w][0])}</span> <span class="gl">${esc(DICT[w][1])}</span> ${lvTag(DICT[w][2])} <button class="btn small" data-addt="${w}|Search">+ Bank</button></section>`);
const vb=S.vocab.filter(v=>(v.c+v.p+v.e+v.x).toLowerCase().includes(L)).map(v=>`<section><span lang="zh">${esc(v.c)}</span> ${esc(v.p)} ${esc(v.e)}</section>`);
const nt=Object.entries(S.notes).filter(([k,v])=>v.toLowerCase().includes(L)).map(([k,v])=>`<section><small>${esc(k)}</small><br>${esc(v.slice(0,160))}</section>`);
const gr=GRAMMAR.filter(g=>g.join(' ').toLowerCase().includes(L)).map(g=>`<section><a href="#grammar" lang="zh">${g[0]}</a> <span class="dim">${esc(g[1])}</span></section>`);
main.innerHTML=`<h1>Results for “${esc(q)}”</h1>`+(sec('Speaking questions',sp)+sec('Stories',stt)+sec('Dictionary',dc)+sec('My vocabulary',vb)+sec('My notes',nt)+sec('Grammar',gr)||'<p>No matches. Try fewer words, or search in pinyin or English.</p>')}
/* ---------- router ---------- */
const PARENT={pigeon:'setworks',bicycle:'setworks',essays:'setworks',irp:'speaking',infinite:'stories',grammar:'reference',phrases:'reference',words:'reference',exercises:'practice',translate:'practice',listening:'practice',paper1:'practice',vocab:'account',cards:'account',saved:'account',settings:'account',resources:'account'};
const NAMES={home:'Home',speaking:'Speaking',setworks:'Set works',stories:'Stories',practice:'Practice',reference:'Reference',account:'Account',search:'Search'};
function route(){closePop();clearInterval(timer);io?.disconnect();const h=location.hash.replace(/^#\/?/,'')||'home',[r,...a]=h.split('/');$$('#q,#mq').forEach(i=>i.value='');const fn=routes[r]||routes.home;const top=PARENT[r]||(r==='stories'&&a[0]?'stories':(r==='speaking'&&a[0]?'speaking':r));let crumb='';
if(PARENT[r]||a[0])crumb=`<nav class="crumb" aria-label="Breadcrumb"><a href="#${PARENT[r]||r}">${NAMES[PARENT[r]||r]}</a></nav>`;
const DECO={home:'汉',speaking:'说',setworks:'书',stories:'读',practice:'练',reference:'典',account:'我'},dz=r==='speaking'&&a[0]?['','家','文','网','改'][+a[0]]:DECO[top]||'汉';main.innerHTML=`<div class="deco" lang="zh" aria-hidden="true" style="--ac:${COL[(r==='speaking'&&+a[0]?+a[0]:(({home:1,speaking:1,setworks:3,stories:3,practice:2,reference:4,account:1})[top]||1))-1]}">${dz}</div>`+crumb+fn(...a);
$$('.tab a,.dnav a').forEach(x=>x.classList.toggle('on',x.getAttribute('href')==='#'+(NAMES[top]?top:'home')));
if(r==='stories'&&a[0]){const st=ST.find(x=>x.id==a[0]);if(st){S.last={h,t:st.en};save()}}if(r==='speaking'&&a[1]){S.last={h,t:'Question '+a[1]};save()}
if(r==='infinite')setupFeed();
if(r==='speaking'&&a[1]){const d=document.getElementById('q-'+a[1]);if(d){d.open=true;setTimeout(()=>d.scrollIntoView({block:'start'}),50)}}else scrollTo(0,0);
document.body.classList.toggle('nopy',!S.py);document.body.classList.toggle('noen',!S.en)}
let timer;
/* ---------- selection popup ---------- */
let pop=null,cur=null,selT;
function closePop(){pop?.remove();pop=null;cur=null}
function sentenceOf(node,t){const el=(node.nodeType===3?node.parentElement:node).closest('p,li,h4,.zh,summary,td,textarea')||node.parentElement;const txt=el.textContent;const parts=txt.match(/[^。！？\n]+[。！？”]?/g)||[txt];return (parts.find(x=>x.includes(t))||txt).trim().slice(0,200)}
const ctxOf=n=>(n.nodeType===3?n.parentElement:n).closest('[data-ctx]')?.dataset.ctx||'';
function openPop(text,rect,node,range){closePop();const chip=!!(node.nodeType===3?node.parentElement:node).closest('.chip');cur={text,sent:chip?'':sentenceOf(node,text),ctx:ctxOf(node),range,tab:'tr'};pop=document.createElement('div');pop.className='pop';
pop.innerHTML=`<b lang="zh" style="font-size:1.15rem">${esc(text)}</b> <span class="py">${esc(pinyinOf(text))}</span><div class="row"><button class="btn small" data-p="tr">Translate</button><button class="btn small" data-p="sw">Swap for easier</button><button class="btn small red" data-p="add">Add to bank</button><button class="btn small" data-p="save">Save passage</button></div><div class="res"></div>`;
document.body.append(pop);pop.style.top=rect.bottom+scrollY+8+'px';pop.style.left=Math.max(6,Math.min(rect.left+scrollX,innerWidth+scrollX-pop.offsetWidth-16))+'px';
pop.addEventListener('mousedown',e=>e.preventDefault());showTr();const c0=cur;needDict(text+c0.sent).then(()=>{if(cur!==c0||!pop)return;$('.py',pop).textContent=pinyinOf(text);c0.tab==='sw'?showSw():showTr()})}
const res=h=>{if(pop)$('.res',pop).innerHTML=h};
const relOf=w=>!!(SPK.gloss[w]||CORE_FLAT[w]);
const relTag=w=>relOf(w)?'<span class="tag rel">Edexcel theme word</span>':'';
function showTr(){cur.tab='tr';const ws=zhWords(cur.text);let list=ws;if(ws.length>8)list=ws.filter(w=>(E_(w)?.[2]||9)>=4).slice(0,10);
let h=(ws.length>8?'<small>Longer selection: showing the harder words.</small>':'')+list.map(w=>{const e=E_(w),more=CE[w]&&!DICT[w]&&CE[w].length>2?`<br><small>also ${esc(CE[w][2])}: ${esc(CE[w][3])}</small>`:'';return `<div class="w"><b lang="zh">${w}</b><span><span class="py">${esc(e?e[0]:'')}</span> ${e&&e[1]?esc(e[1]):'<span class="dim">not found in the dictionary</span>'} ${e?(e[2]?lvTag(e[2]):'<span class="tag">not in HSK</span>'):''} ${relTag(w)}${more}</span></div>`}).join('');
if(!CEOK)h+='<small>Full dictionary not available here: showing the built-in word list only.</small>';
if(cur.sent&&cur.sent!==cur.text)h+=`<p class="dim" style="margin:.5rem 0 .2rem">In this sentence:</p><p lang="zh">${esc(cur.sent).replace(esc(cur.text),m=>`<mark class="sel">${m}</mark>`)}</p>`;
h+=`<a target="_blank" rel="noopener" href="https://translate.google.com/?sl=zh-CN&tl=en&text=${encodeURIComponent(cur.sent||cur.text)}">Translate the full sentence ↗</a>`;res(h)}
/* ---- Swap: curated table first, then candidates found by matching English glosses in the HSK word list ---- */
const STOP=new Set('to a an the of or and sb sth be being one in on for with by as at from into it its is are'.split(' '));
const senses=en=>String(en||'').toLowerCase().split(';').map(x=>x.replace(/\([^)]*\)/g,'').replace(/\b(sb|sth)\b/g,'').replace(/^\s*to /,'').trim()).filter(Boolean);
const toks=x=>x.split(/[^a-z]+/).filter(t=>t.length>2&&!STOP.has(t));
let INV=null;
function buildInv(){INV={ex:{},tk:{}};for(const w in DICT){const e=DICT[w];if(!e[2]||e[2]>6)continue;const ss=senses(e[1]).slice(0,3);ss.forEach(x=>(INV.ex[x]??=[]).push(w));new Set(ss.flatMap(toks)).forEach(t=>(INV.tk[t]??=[]).push(w))}}
function candidates(w){if(!INV)buildInv();const e=E_(w);if(!e)return[];const lv=e[2]||0,ss=senses(e[1]).slice(0,3),tk=new Set(ss.flatMap(toks)),verb=/^\s*to /i.test(e[1]);const sc={};
ss.forEach(x=>(INV.ex[x]||[]).forEach(c=>sc[c]=(sc[c]||0)+3));tk.forEach(t=>(INV.tk[t]||[]).forEach(c=>sc[c]=(sc[c]||0)+1));
return Object.keys(sc).filter(c=>c!==w&&!c.includes(w)&&!w.includes(c)).map(c=>{const d=DICT[c],cl=d[2];if(lv?cl>lv:cl>6)return null;const ct=new Set(senses(d[1]).slice(0,3).flatMap(toks)),inter=[...tk].filter(t=>ct.has(t)).length,jac=inter/(tk.size+ct.size-inter||1);
if(sc[c]<3&&jac<.5)return null;const cv=/^\s*to /i.test(d[1]);
return {c,py:d[0],en:d[1].split(';')[0],lv:cl,rel:relOf(c),r:sc[c]*2+jac*3+(relOf(c)?1.5:0)+(cv===verb?1:-1.5)-Math.abs(c.length-w.length)*.5+(lv?(lv-cl)*.15:0)}}).filter(Boolean).sort((a,b)=>b.r-a.r).slice(0,5)}
const repBtn=(w,a,py,en,l,rel)=>`<button class="btn small" lang="zh" data-rep="${w}|${a}">${a}</button><small> <span class="py">${esc(py)}</span> ${esc(en)} ${l?lvl(l):''}${rel?' · Edexcel theme':''}</small><br>`;
function showSw(){cur.tab='sw';const ws=zhWords(cur.text).filter(w=>E_(w)).slice(0,6);let h='';
for(const w of ws){const cu=SW[w],cd=candidates(w).filter(x=>!cu||!cu[0].includes(x.c)),l=E_(w)[2]||0;
h+=`<div class="w"><b lang="zh">${w}</b><span>${l?lvTag(l):'<span class="tag">not in HSK</span>'} ${relTag(w)}${cu?`<br><small>Curated: ${esc(cu[1])}</small><br>${cu[0].map(a=>{const d=E_(a);return repBtn(w,a,d?.[0]||'',(d?.[1]||'').split(';')[0],levelOf(a),relOf(a))}).join('')}`:''}${cd.length?`<br><small>Suggestions (matched by English meaning):</small><br>${cd.map(x=>repBtn(w,x.c,x.py,x.en,x.lv,x.rel)).join('')}`:''}${!cu&&!cd.length?'<br><small class="dim">No simpler alternative found.</small>':''}</span></div>`}
res((h||'<p class="dim">No words found to swap.</p>')+'<small>Suggestions are not guaranteed to fit the grammar or the nuance. Check before you swap.</small>')}
function doRep(w,a){const r=cur?.range;if(!r||r.startContainer!==r.endContainer||r.startContainer.nodeType!==3){toast('Select just the word in the text to swap it');return}
const n=r.startContainer,s=n.data.slice(r.startOffset,r.endOffset);if(!s.includes(w))return toast('Select the word itself to swap it');n.data=n.data.slice(0,r.startOffset)+s.replace(w,a)+n.data.slice(r.endOffset);closePop();getSelection().removeAllRanges();toast('Swapped to '+a)}
document.addEventListener('selectionchange',()=>{clearTimeout(selT);selT=setTimeout(()=>{const s=getSelection();if(!s||s.isCollapsed||!s.rangeCount)return;const t=s.toString().trim();if(!ZH.test(t)||t.length>80||!main.contains(s.anchorNode)||s.anchorNode.parentElement?.closest('textarea,input'))return;const r=s.getRangeAt(0);openPop(t,r.getBoundingClientRect(),s.anchorNode,r.cloneRange())},500)});
/* ---------- events ---------- */
document.addEventListener('click',e=>{const t=e.target,d=t.closest('[data-w],[data-p],[data-rep],[data-star],[data-set],[data-done],[data-del],[data-edit],[data-saveedit],[data-act],[data-addt],[data-addall],[data-f],[data-o],[data-r],[data-fth],[data-say],[data-delp],[data-jump],[data-next]');
if(pop&&!pop.contains(t)&&!t.closest('.chip')&&getSelection().isCollapsed)closePop();
if(!d)return;const D_=d.dataset;
if(D_.w){const r=d.getBoundingClientRect();openPop(D_.w,r,d,null)}
if(D_.p==='tr')showTr();if(D_.p==='sw'){showSw();needDict(cur.text).then(()=>cur&&cur.tab==='sw'&&showSw())}
if(D_.p==='add'){if(addWord(cur.text,'','',cur.sent,cur.ctx))toast('Added “'+cur.text+'” to your bank')}
if(D_.p==='save'){S.passages.push({t:cur.text,ctx:cur.ctx});save();toast('Passage saved')}
if(D_.rep){const[w,a]=D_.rep.split('|');doRep(w,a)}
if(D_.star){e.preventDefault();const k=D_.star;S.marks=S.marks.includes(k)?S.marks.filter(x=>x!==k):[...S.marks,k];save();$$(`[data-star="${k}"]`).forEach(b=>b.textContent=S.marks.includes(k)?'★':'☆')}
if(D_.set){S[D_.set]=!S[D_.set];save();route()}
if(D_.done){const id=+D_.done;S.read=S.read.includes(id)?S.read.filter(x=>x!==id):[...S.read,id];save();$$(`[data-done="${id}"]`).forEach(b=>{const on=S.read.includes(id);b.textContent=on?'Read ✓':'Mark as read';b.classList.toggle('on',on)})}
if(D_.next!==undefined&&d.hasAttribute('data-next')){const a=d.closest('.story');if(!a.nextElementSibling?.classList.contains('story'))loadMore();(a.nextElementSibling||a).scrollIntoView({block:'start'})}
if(D_.fth!==undefined){F.th=+D_.fth;route()}
if(D_.jump){const n=$('#'+D_.jump);if(n){e.preventDefault();n.scrollIntoView({block:'start'})}}
if(D_.addt){const[c,src]=D_.addt.split('|');const g=SPK.gloss[c]||(CORE_FLAT[c]);const e1=g?[g[0],g[1]]:[DICT[c]?.[0],DICT[c]?.[1]?.split(';')[0]];if(addWord(c,e1[0],e1[1],'','Speaking '+src))toast('Added “'+c+'”')}
if(D_.addall){const q=SPK.qs.find(x=>x.id===D_.addall);let n=0;[...q.keys,...q.qw].forEach(c=>{const g=SPK.gloss[c];if(addWord(c,g?g[0]:DICT[c][0],g?g[1]:DICT[c][1].split(';')[0],'','Speaking '+q.id))n++});toast(n+' words added')}
if(D_.edit!==undefined){S.edit=+D_.edit;route()}
if(D_.saveedit!==undefined){const i=+D_.saveedit;$$('[data-ef]').forEach(x=>S.vocab[i][x.dataset.ef]=x.value);S.edit=-1;save();route()}
if(D_.del){S.vocab.splice(+D_.del,1);save();route()}
if(D_.delp){S.passages.splice(+D_.delp,1);save();route()}
if(D_.f){if(D_.f==='flip')CARD.flip=true;else if(D_.f==='next'){CARD.i++;CARD.flip=false}else{CARD.dir=CARD.dir==='zh'?'en':'zh';CARD.flip=false}route()}
if(D_.o){const[i,j]=D_.o.split('-').map(Number);BUILT[i].push(j);route()}
if(D_.r!==undefined&&d.hasAttribute('data-r')){BUILT[+D_.r]=[];route()}
if(D_.say!==undefined){const v=D_.say;say(v==='L'?LISTEN:CLIPS[+v][0])}
if(D_.act==='add'){const c=$('#vc').value.trim();if(!c)return toast('Enter the Chinese first');if(addWord(c,$('#vp').value,$('#ve').value,$('#vx').value,'Added by hand'))route()}
if(D_.act==='check'){let n=0;$$('[data-gap]').forEach(i=>{const ok=i.value.trim()===GAPS[i.dataset.gap][1];n+=ok;i.style.borderColor=ok?'#4cc38a':'var(--soft)'});$('#score').textContent=n+' of '+GAPS.length+' correct'}
if(D_.act==='anki'||D_.act==='copycsv'){const rows=$$('[data-sel]:checked').map(b=>S.vocab[b.dataset.sel]);if(!rows.length)return toast('Tick at least one word');const txt=csv($('#mode').value,rows);
if(D_.act==='copycsv'){navigator.clipboard?.writeText(txt).then(()=>toast('CSV copied'),()=>toast('Copy blocked in this view'));return}
try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+txt],{type:'text/csv'}));a.download='hanzi-anki.csv';a.click();toast('Download started')}catch{toast('Download blocked here. Use Copy CSV instead.')}}
if(D_.act==='export'){try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='hanzi-backup.json';a.click()}catch{toast('Download blocked here')}}
if(D_.act==='savepig'){S.pig=$('#pig').value;save();route()}if(D_.act==='clearpig'){S.pig='';save();route()}
if(D_.act==='timer'){clearInterval(timer);const end=Date.now()+6e5;timer=setInterval(()=>{const s=Math.max(0,Math.round((end-Date.now())/1000));$('#clock').textContent=s?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'Time is up';if(!s)clearInterval(timer)},500)}
if(D_.act==='reset'){if(d.dataset.sure){localStorage.removeItem('hanzi3');location.reload()}else{d.dataset.sure=1;d.textContent='Click again to confirm'}}
if(d.dataset.feed!==undefined)route()});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.note!==undefined){S.notes[t.dataset.note]=t.value;save();if('count' in t.dataset)t.nextElementSibling.textContent=t.value.length+' characters'}});
document.addEventListener('change',async e=>{if(e.target.id==='imp'){try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.vocab))throw 0;Object.assign(S,d);save();route();toast('Backup restored')}catch{toast('That file is not a HA*NZI backup')}}});
let sT;$$('#q,#mq').forEach(i=>i.addEventListener('input',e=>{clearTimeout(sT);sT=setTimeout(()=>search(e.target.value),180)}));
$('#sb').addEventListener('click',()=>{const m=$('.mfind');m.hidden=!m.hidden;if(!m.hidden)$('#mq').focus()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePop();$$('#q,#mq').forEach(i=>{i.value=''});0}});
const CORE_FLAT={};Object.values(CORE).forEach(s=>s.split(';').forEach(w=>{const[c,p,en]=w.split('|');CORE_FLAT[c]=[p,en]}));
/* reading time */
setInterval(()=>{if(document.visibilityState!=='visible')return;$$('.story').forEach(a=>{const r=a.getBoundingClientRect();if(r.top<innerHeight*.6&&r.bottom>innerHeight*.4){S.time[a.dataset.id]=(S.time[a.dataset.id]||0)+5}});save()},5000);
addEventListener('hashchange',route);route();
