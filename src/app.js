'use strict';
const D=window.__D||JSON.parse(document.getElementById('data').textContent);
const DICT=D.dict,SW=D.swaps,SPK=D.spk,ST=D.stories;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ZH=/[\u4e00-\u9fff]/;
let S={vocab:[],notes:{},marks:[],passages:[],read:[],time:{},py:true,en:true,pig:'',edit:-1,ts:{},del:{},syncAt:0,sentAt:0,vf:{},ankiMode:'en'};
try{Object.assign(S,JSON.parse(localStorage.getItem('hanzi3')||'{}'))}catch{}
S.banks=S.banks&&typeof S.banks==='object'?S.banks:{};
S.ts||={};S.del||={};S.hist||={};S.vf||={};S.swaps||={};S.srs||={};S.exd||={};S.exw||={};delete S.last;
const persist=()=>{try{localStorage.setItem('hanzi3',JSON.stringify(S))}catch{}};
const save=()=>{persist();queueSync()};
/* per-item updated_at, used to merge with the cloud copy: S.ts[key] = last change, S.del[key] = deletion time */
const touch=k=>{S.ts[k]=Date.now();delete S.del[k]},tomb=k=>{S.del[k]=Date.now();delete S.ts[k]};
const ph=p=>{let h=0;for(const c of p.t+'|'+(p.ctx||''))h=(h*31+c.charCodeAt(0))|0;return (h>>>0).toString(36)};
const main=$('#main');
const ICON={home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',speaking:'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',listening:'M4 14v-2a8 8 0 0 1 16 0v2M4 14h4v6H4zM16 14h4v6h-4z',reading:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',writing:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',menu:'M4 7h16M4 12h16M4 17h16',setworks:'M4 19.5V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H19v-5',articles:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',practice:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',reference:'M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01',lock:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',account:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
function toast(m,href){const t=document.createElement('div');t.className='toast';t.innerHTML=esc(m)+(href?` <a href="${href}">View Bank</a>`:'');document.body.append(t);setTimeout(()=>t.remove(),href?4200:2600)}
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
/* ---- Bank: one place decides whether a word may go in (bankMatches) and one place inserts it (bankInsert). ----
   Rules (kept conservative): 'same' = identical characters after trimming spaces/punctuation (pinyin tone marks, spacing and case do not matter,
   because the characters are what is compared); 'contains' = one entry contains the other, only when the shorter has 2+ characters (学习 vs 学习汉语, never 学 vs 学习);
   'similar' = identical pinyin (tones kept, spaces/case ignored, 4+ letters) with different characters. */
const zhNorm=c=>String(c||'').normalize('NFKC').replace(/[\s，。、,.·！？!?]/g,''),pyNorm=p=>String(p||'').normalize('NFKC').toLowerCase().replace(/[\s'’\-·]/g,'');
function bankMatches(c,p){const nc=zhNorm(c),np=pyNorm(p||pinyinOf(c)),out=[];
S.vocab.forEach((v,i)=>{const vc=zhNorm(v.c);let k='',sc=0;
if(vc===nc){k='same';sc=100}else if(Math.min(vc.length,nc.length)>=2&&(vc.includes(nc)||nc.includes(vc))){k='contains';sc=70-Math.abs(vc.length-nc.length)}else if(np.length>=4&&pyNorm(v.p)===np){k='similar';sc=50}
if(k)out.push({v,i,k,sc})});return out.sort((a,b)=>b.sc-a.sc)}
const bankHas=c=>bankMatches(c).some(m=>m.k==='same');
function bankInsert(w){S.vocab.push({c:w.c,p:w.p||pinyinOf(w.c),e:w.e||meaningOf(w.c),x:w.x||'',xe:w.xe||'',ctx:w.ctx||'',tag:w.tag||'',n:w.n||'',bk:w.bk||[],lv:w.lv||levelOf(w.c),t:Date.now()});touch('v:'+w.c)}
function bankReplace(i,w){const o=S.vocab[i];if(!o)return;const nv={...o,c:w.c,p:w.p||pinyinOf(w.c),e:w.e||meaningOf(w.c),x:w.x||o.x||'',ctx:w.ctx||o.ctx||'',tag:w.tag||o.tag||'',n:w.n||o.n||'',lv:levelOf(w.c)};
if(o.c!==w.c){tomb('v:'+o.c);if(S.srs[o.c]){if(!S.srs[w.c]){S.srs[w.c]=S.srs[o.c];touch('c:'+w.c)}delete S.srs[o.c];tomb('c:'+o.c)}}
S.vocab[i]=nv;touch('v:'+w.c);save()}
/* ---- Banks: every word starts in Unsorted (no bank). A word can sit in any number of custom banks (v.bk = bank ids). Banks sync as k:<id>. ---- */
const bkOf=v=>(v.bk||[]).filter(id=>S.banks[id]),bkUnsorted=v=>!bkOf(v).length;
function bankNew(name){name=String(name||'').trim().slice(0,40);if(!name)return null;const ex=Object.entries(S.banks).find(([,b])=>b.name.toLowerCase()===name.toLowerCase());if(ex)return ex[0];const id='b'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);S.banks[id]={name};touch('k:'+id);save();return id}
function bankAddWords(idx,ids){let n=0;idx.forEach(i=>{const v=S.vocab[i];if(!v)return;const cur=new Set(v.bk||[]);let ch=false;ids.forEach(id=>{if(!cur.has(id)){cur.add(id);ch=true}});if(ch){v.bk=[...cur];touch('v:'+v.c);n++}});save();return n}
function askDlg(title,ph,val,label,ok){BD?.remove();BD=document.createElement('div');BD.className='dlg';BD.innerHTML=`<div class="dlgb" role="dialog" aria-modal="true"><b>${esc(title)}</b><input id="askin" class="wide" maxlength="40" placeholder="${esc(ph)}" value="${esc(val||'')}" style="margin:.6rem 0"><div class="fmf"><button class="btn" data-ask="x">Cancel</button><button class="btn red" data-ask="ok">${label}</button></div></div>`;
const go=()=>{const v=$('#askin',BD).value.trim();if(!v)return;BD.remove();BD=null;ok(v)};BD.addEventListener('click',e=>{if(e.target===BD||e.target.closest('[data-ask="x"]')){BD.remove();BD=null}else if(e.target.closest('[data-ask="ok"]'))go()});BD.addEventListener('keydown',e=>{if(e.key==='Enter')go()});document.body.append(BD);$('#askin',BD).focus()}
function sureDlg(msg,label,ok){BD?.remove();BD=document.createElement('div');BD.className='dlg';BD.innerHTML=`<div class="dlgb" role="dialog" aria-modal="true"><b>${esc(msg)}</b><div class="fmf" style="margin-top:.8rem"><button class="btn" data-ask="x">Cancel</button><button class="btn red" data-ask="ok">${label}</button></div></div>`;BD.addEventListener('click',e=>{if(e.target===BD||e.target.closest('[data-ask="x"]')){BD.remove();BD=null}else if(e.target.closest('[data-ask="ok"]')){BD.remove();BD=null;ok()}});document.body.append(BD);$('[data-ask="ok"]',BD).focus()}
const selIdx=()=>$$('[data-sel]:checked').map(b=>+b.dataset.sel);let UNE=false,SELP=0;const SELB=new Set();
/* The bar lives on <body>: glass ancestors (backdrop-filter) would otherwise turn position:fixed into position-within-the-card. */
function selUpdate(){let bar=$('#selbar');if(!bar){if(!$('#vlist'))return;bar=document.createElement('div');bar.id='selbar';bar.className='selbar';bar.hidden=true;document.body.append(bar)}const n=selIdx().length;if(!n){bar.hidden=true;bar.innerHTML='';SELP=0;SELB.clear();return}bar.hidden=false;const bs=Object.entries(S.banks);
bar.innerHTML=(SELP?`<div class="selp"><b>Add to bank</b>${bs.length?bs.map(([id,b])=>`<label><input type="checkbox" data-selbk="${id}" ${SELB.has(id)?'checked':''}> ${esc(b.name)}</label>`).join(''):'<small class="dim">No banks yet. Create one below.</small>'}<div class="selnew"><input id="selnew" placeholder="New bank name" maxlength="40"><button class="btn small" data-act="selcreate">Create</button></div><div class="fmf"><button class="btn small" data-act="selpx">Cancel</button><button class="btn small red" data-act="selpa">Add</button></div></div>`:'')+`<div class="selrow"><b>${n} selected</b><button class="btn small" data-act="seldel">Delete All</button><button class="btn small ${SELP?'on':''}" data-act="selbk">Add to Bank</button><button class="btn small" data-act="selcsv">Export CSV</button><button class="btn small red" data-act="selstudy">Study</button></div>`}
/* Bank colours: b.col is a fixed colour, or empty for auto (a shade of the bank's theme colour; the theme is b.th for deck banks, else the commonest theme among its words). Unsorted stays glass. */
const BKSW=['#ef7480','#f29a4e','#dfe85c','#b697f2','#7fd1b9','#6fa8f0','#e58fd0','#c9c3bb'];
function bkTheme(id){const b=S.banks[id];if(b?.th)return +b.th;const n={};S.vocab.forEach(v=>{if((v.bk||[]).includes(id)){const t=vTheme(v);if(t)n[t]=(n[t]||0)+1}});const top=Object.entries(n).sort((a,c)=>c[1]-a[1])[0];return top?+top[0]:0}
function bkCol(id){const b=S.banks[id];if(!b)return'';if(b.col)return b.col;let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;const th=bkTheme(id)||(h%4)+1,pct=10+h%26;return `color-mix(in srgb,${COL[th-1]} ${100-pct}%,${h&1?'#fff':'#000'})`}
function colourDlg(id){const b=S.banks[id];if(!b)return;BD?.remove();BD=document.createElement('div');BD.className='dlg';BD.innerHTML=`<div class="dlgb" role="dialog" aria-modal="true"><b>Colour for “${esc(b.name)}”</b><div class="bksw">${BKSW.map(c=>`<button type="button" class="swb ${b.col===c?'on':''}" style="background:${c}" data-bkcol="${c}" aria-label="Colour ${c}"></button>`).join('')}<button type="button" class="btn small ${b.col?'':'on'}" data-bkcol="">Auto</button></div><p class="dim"><small>Auto picks a shade of the bank's theme colour.</small></p><div class="fmf"><button class="btn red" data-ask="x">Done</button></div></div>`;
BD.addEventListener('click',e=>{const c=e.target.closest('[data-bkcol]');if(c){b.col=c.dataset.bkcol;touch('k:'+id);save();BD.remove();BD=null;route();return}if(e.target===BD||e.target.closest('[data-ask="x"]')){BD.remove();BD=null}});document.body.append(BD)}
const kindTxt={same:'the same word',contains:'a word that contains or is part of it',similar:'a word with the same pinyin'};
let BD=null;
function bankPrompt(w,ms){BD?.remove();const m=ms[0],o=m.v,rest=ms.slice(1,6);BD=document.createElement('div');BD.className='dlg';BD.innerHTML=`<div class="dlgb" role="dialog" aria-modal="true" aria-labelledby="bdt"><b id="bdt"><span lang="zh-Hans">“${esc(w.c)}”</span> is already in your bank as <span lang="zh-Hans">“${esc(o.c)}”</span></b><p class="dim">That is ${kindTxt[m.k]}. Meaning saved: ${esc(o.e||'none')}. New meaning: ${esc(w.e||meaningOf(w.c)||'none')}.</p>${rest.length?`<p class="dim">Also similar: ${rest.map(r=>`<span lang="zh-Hans">${esc(r.v.c)}</span> (${esc(r.v.e||'')})`).join(', ')}</p>`:''}<div class="fmf"><button class="btn" data-bd="keep">Keep existing</button><button class="btn red" data-bd="rep">Replace</button></div></div>`;
BD.addEventListener('click',e=>{const b=e.target.closest('[data-bd]');if(!b&&e.target!==BD)return;if(b?.dataset.bd==='rep'){bankReplace(m.i,w);toast('Replaced “'+o.c+'” with “'+w.c+'”','#account/bank');if(/^#account\/bank/.test(location.hash))route()}BD.remove();BD=null});
document.body.append(BD);$('[data-bd="keep"]',BD).focus()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&BD){BD.remove();BD=null}});
/* Single adds (toolbar, + Bank, manual form) ask before adding a match; batch adds skip only exact duplicates. */
function addWord(c,p,e,x,ctx,tag,n){const w={c,p:p||pinyinOf(c),e:e||meaningOf(c),x,ctx,tag,n},ms=bankMatches(c,w.p);if(ms.length){bankPrompt(w,ms);return false}bankInsert(w);save();return true}
/* ---------- rendering helpers ---------- */
const star=k=>`<button class="star" data-star="${k}" aria-label="Bookmark">${S.marks.includes(k)?'★':'☆'}</button>`;
const note=(k,ph='Your notes')=>`<textarea rows="3" data-note="${esc(k)}" placeholder="${ph}">${esc(S.notes[k]||'')}</textarea>`;
const zhp=t=>`<p lang="zh-Hans">${esc(t)}</p>`;
const tools=()=>`<div class="tools"><button class="btn small ${S.py?'on':''}" data-set="py">Pinyin: ${S.py?'on':'off'}</button><button class="btn small ${S.en?'on':''}" data-set="en">English: ${S.en?'on':'off'}</button></div>`;
const thTag=n=>`<span class="tag t${n}">Theme ${n}</span>`;
function rich(s){s=esc(s).replace(/\s*\(([^()]*?[\u4e00-\u9fff][^()]*?)\)/g,(m,i)=>' '+i);return s.replace(/[\u4e00-\u9fff]+/g,w=>{const g=SPK.gloss[w],p=g?g[0]:(DICT[w]?.[0]||'');return `<span class="chip" lang="zh-Hans" data-w="${w}">${w}<small>${esc(p)}</small></span>`})}
const card=(href,t,d,c,i)=>`<a class="card" style="--c:${c}" href="#${href}"><b>${t}</b>${d}</a>`;
const hub=(t,l,intro='',cls='')=>`<h1>${t}</h1>${intro}<div class="cards ${cls}">${l.map((x,i)=>card(...x,COL[i%4])).join('')}</div>`;
const sq=(k,t,d,c,h=k)=>`<a class="card" style="--c:${c}" href="#${h}">${ic(k)}<div><b>${t}</b><p>${d}</p></div></a>`;
/* ---------- speaking ---------- */
function qHTML(q){const keys=q.keys.map(k=>[k,SPK.gloss[k][0],SPK.gloss[k][1]]),qw=q.qw.map(w=>[w,DICT[w][0],DICT[w][1].split(';')[0]]);
const row=r=>`<tr><td class="zh" lang="zh-Hans">${r[0]}</td><td><span class="py">${esc(r[1])}</span> <span class="gl">${esc(r[2])}</span></td><td><button class="btn small" data-addt="${r[0]}|${q.id}">+ Bank</button></td></tr>`;
return `<details class="q" id="q-${q.id}" data-ctx="Speaking ${q.id}" style="--ac:${COL[q.th-1]}"><summary><span class="qid">${q.id}</span><span class="zh" lang="zh-Hans">${esc(q.zh)}</span>${star('q:'+q.id)}<span class="py">${esc(q.py)}</span><span class="en qen">${esc(q.en)}</span></summary><div class="body">
<h4>Answer structure (stance, then explanation, evidence, reinforcement)</h4><ol class="steps">${q.logic.split(' → ').map(s=>`<li>${rich(s)}</li>`).join('')}</ol>
<h4>Vocabulary bank</h4><table class="vt">${keys.map(row).join('')}${qw.length?`<tr><td colspan="3"><small>Words in the question</small></td></tr>`+qw.map(row).join(''):''}</table>
<button class="btn small red" data-addall="${q.id}">Add all to my bank</button>${note('q:'+q.id,'Your own answer or notes')}</div></details>`}
const routes={};
const structHTML=()=>`<details class="as"><summary>Answer Structures</summary><p class="dim">Ten reusable frames. Fill the …… blanks with your own points.</p><div class="tw"><table class="st"><thead><tr><th>#</th><th>Title</th><th>Structure</th><th>Pinyin</th><th>English</th><th>When to Use It</th></tr></thead><tbody>${(D.struct||[]).map(x=>`<tr><td data-l="#">${x.n}</td><td data-l="Title"><b lang="zh-Hans">${esc(x.zh_title)}</b><br>${esc(x.en_title)}</td><td data-l="Structure" lang="zh-Hans" class="zh">${esc(x.zh)}</td><td data-l="Pinyin" class="py">${esc(x.py)}</td><td data-l="English">${esc(x.en)}</td><td data-l="When to Use It">${esc(x.use)}</td></tr>`).join('')}</tbody></table></div></details>`;
routes.speaking=(th,qid)=>{if(!th)return hub('Speaking',THEME_INFO.map(([n,d],i)=>['speaking/'+(i+1),n,d+` ${SPK.qs.filter(q=>q.th==i+1).length} questions.`]),'<p class="dim">Pick a theme. Each question has an English answer structure with key Chinese terms, plus a vocabulary bank.</p>','two')+structHTML()+`<p style="margin-top:1rem"><a class="btn" href="#topicnotes">Topic Notes</a> <a class="btn" href="#irp">Independent Research Project</a> <a class="btn" href="#grammar">Grammar and Phrases</a></p>`;
const n=+th,qs=SPK.qs.filter(q=>q.th===n);if(!qs.length)return '<h1>Not found</h1>';
return `<h1 style="color:${COL[n-1]}">Theme ${n}: ${esc(THEME_INFO[n-1][0])}</h1><p class="dim">${esc(THEME_INFO[n-1][1])} ${qs.length} questions in ${SPK.topics[n].length} topics.</p><div class="fmrow">${fmHTML('sp-show','Show',[['py','Pinyin'],['en','English']],{show:()=>['py','en'].filter(k=>S[k])})}${fmHTML('sp-jump','Jump to Topic',SPK.topics[n].map((t,i)=>['#speaking/'+n,t.name,'tp'+n+'-'+i]),{links:1})}<a class="btn red" href="#exercises/t${n}">Practise This Theme</a></div>`+SPK.topics[n].map((t,i)=>`<h2 id="tp${n}-${i}" style="color:${COL[n-1]}">${esc(t.name)}</h2>`+qs.filter(q=>q.topic===i).map(qHTML).join('')).join('')};
/* ---------- History: last 15 learning pages. Only the routes in HIST_PAGES are recorded; anything else (home, hubs, account, resources, login) never is. ---------- */
const HIST_MAX=15,HIST_PAGES={phrases:1,topicnotes:1,setnotes:1,speaking:1,articles:1,infinite:1,pigeon:1,bicycle:1,irp:1,grammar:1,idioms:1,translate:1,listening:1,paper1:1};
const HIST_TITLE={phrases:'Useful Phrases',topicnotes:'Topic Notes',setnotes:'Essay Toolkit',irp:'Independent Research Project',grammar:'Grammar Patterns',idioms:'Idioms and Four-Character Phrases',translate:'Translation',listening:'Listening',paper1:'Timed Paper 1 Mini-Set'};
function histEntry(r,a){if(!HIST_PAGES[r])return null;
if(r==='speaking')return a[0]?{key:'speaking/'+a[0],t:'Theme '+a[0]+': '+(THEME_INFO[a[0]-1]?.[0]||''),k:'lesson',u:'#speaking/'+a[0]}:null;
if(r==='articles'||r==='infinite'){const id=r==='infinite'?INF.cur:a[0],st=ST.find(x=>x.id==id);return st?{key:'a'+st.id,t:st.en,k:'article',u:'#articles/'+st.id}:null}
const t=r==='pigeon'?PIGEON.en:r==='bicycle'?BICYCLE.en:HIST_TITLE[r];return t?{key:r,t,k:'lesson',u:'#'+r}:null}
function recHist(r,a){const e=histEntry(r,a);if(!e)return;const now=Date.now(),o=S.hist[e.key];if(o&&now-o.at<60000)return;S.hist[e.key]={t:e.t,k:e.k,u:e.u,at:now};touch('h:'+e.key);
Object.entries(S.hist).sort((x,y)=>y[1].at-x[1].at).slice(HIST_MAX).forEach(([k])=>{delete S.hist[k];tomb('h:'+k)});save()}
const ago=t=>{const m=Math.floor((Date.now()-t)/60000);return m<1?'just now':m<60?m+'m ago':m<1440?Math.floor(m/60)+'h ago':Math.floor(m/1440)+'d ago'};
/* ---------- lazy packs: article text and listening clips are separate files (the --single build has them inline) ---------- */
const PACKS={},getOK=(u,o)=>fetch(u,o).then(r=>{if(!r.ok)throw 0;return r.json()});
const getPack=(name,h)=>{const u='packs/'+name+'.json?v='+h;return PACKS[u]||(PACKS[u]=getOK(u).catch(()=>getOK(u,{cache:'reload'})).catch(e=>{delete PACKS[u];throw e}))};
const loadingHTML=key=>`<section data-load="${key}"><p class="dim" role="status">Loading…</p></section>`;
/* Re-renders when the pack arrives, but only if its placeholder is still on screen. */
function lazy(key,p,use){p.then(d=>{use(d);if($(`[data-load="${key}"]`))route()},()=>{const e=$(`[data-load="${key}"]`);if(e)e.innerHTML='<p>Could not load this. Check your signal and try again.</p><button class="btn red" data-retry>Try Again</button>'})}
document.addEventListener('click',e=>{if(e.target.closest('[data-retry]'))route()});
/* ---------- stories ---------- */
/* ---------- FilterMenu: the one filter component (geometry v2). Every control is a real checkbox; nothing ticked = no filter. ---------- */
const FM={open:'',st:{},meta:{},cb:{}};
const fmSet=id=>FM.st[id]||(FM.st[id]=new Set());
const CHEV='<svg class="i chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function fmLabel(id){const m=FM.meta[id],n=m.show?m.show().length:fmSet(id).size;return esc(m.label)+(n?' · '+n:'')}
/* opts: [[value,label,colour?]]. Pass checked() for menus that mirror other state (the Show menu). */
function fmHTML(id,label,opts,o={}){FM.meta[id]={label,opts,show:o.show};const on=o.show?new Set(o.show()):fmSet(id),op=FM.open===id;
return `<div class="fm ${op?'open':''}" data-fm="${id}"><button type="button" class="fmt" data-fmt="${id}" aria-expanded="${op}" aria-controls="fm-${id}" ${o.tint?`data-tint="1"`:''}><span>${fmLabel(id)}</span>${CHEV}</button><div class="fmm" id="fm-${id}" role="group" aria-label="${esc(label)}" ${op?'':'hidden'}>${opts.map(([v,l,c])=>o.links?`<a class="fmr" href="${esc(v)}" data-jump="${esc(c||'')}"><span>${esc(l)}</span></a>`:`<label class="fmr"><input type="checkbox" data-fmv="${id}" value="${esc(v)}" ${on.has(String(v))?'checked':''}>${c?`<i class="sw" style="background:${c}"></i>`:''}<span>${esc(l)}</span></label>`).join('')}${o.links?'':`<div class="fmf"><button type="button" class="lnk" data-fmclear="${id}">Clear</button><button type="button" class="btn red" data-fmdone="${id}">Done</button></div>`}</div></div>`}
function fmPaint(id){const m=FM.meta[id],t=$(`[data-fmt="${id}"]`);if(!t)return;t.firstElementChild.innerHTML=fmLabel(id);const sel=m.show?m.show():[...fmSet(id)],c=m.opts.find(o=>sel.length&&String(o[0])===String(sel[0]))?.[2];t.classList.toggle('has',!!sel.length);t.style.borderColor=sel.length&&t.dataset.tint&&c&&sel.length===1?c:''}
function fmOpen(id){FM.open=id;$$('.fm').forEach(x=>{const on=x.dataset.fm===id;x.classList.toggle('open',on);$('.fmm',x).hidden=!on;$('.fmt',x).setAttribute('aria-expanded',on)})}
function fmClose(focus){const id=FM.open;if(!id)return;FM.open='';$$('.fm').forEach(x=>{x.classList.remove('open');$('.fmm',x).hidden=true;$('.fmt',x).setAttribute('aria-expanded','false')});if(focus)$(`[data-fmt="${id}"]`)?.focus()}
function fmChanged(id){fmPaint(id);FM.cb[id]?.()}
document.addEventListener('click',e=>{const t=e.target,tr=t.closest('[data-fmt]'),cl=t.closest('[data-fmclear]');
if(tr){const id=tr.dataset.fmt;FM.open===id?fmClose(false):fmOpen(id);return}
if(cl){const id=cl.dataset.fmclear;fmSet(id).clear();$$(`[data-fmv="${id}"]`).forEach(c=>c.checked=false);fmChanged(id);return}
if(t.closest('[data-fmdone]')){fmClose(true);return}
if(FM.open&&(t.closest('.fmm a')||!t.closest('.fm')))fmClose(false)});
document.addEventListener('change',e=>{const c=e.target.closest?.('[data-fmv]');if(!c)return;const id=c.dataset.fmv,m=FM.meta[id];
if(m?.show){S[c.value]=c.checked;touch('s:'+c.value);save();document.body.classList.toggle('nopy',!S.py);document.body.classList.toggle('noen',!S.en)}else{c.checked?fmSet(id).add(c.value):fmSet(id).delete(c.value)}fmChanged(id)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&FM.open)fmClose(true)});
document.addEventListener('pointerdown',e=>{const x=e.target.closest?.('.sortlnk select');if(x){x.dataset.ptr='';x.addEventListener('blur',()=>delete x.dataset.ptr,{once:true})}});
document.addEventListener('click',e=>{if(e.target.closest('[data-exclear]')){clearAllFm(EXG);exRefresh()}if(e.target.closest('[data-aclear]')){clearAllFm(['a-th','a-lv','a-ty']);artRefresh()}});
const clearAllFm=ids=>{ids.forEach(id=>{fmSet(id).clear();$$(`[data-fmv="${id}"]`).forEach(c=>c.checked=false);fmPaint(id)})};
let F={sort:'new'};const fth=()=>fmSet('f-th');FM.cb['f-th']=()=>{INF.cur=null;route()};
const lvNum=x=>{const m=String(x.level||'').match(/\d/g);return m?+m[0]+(m[1]?(+m[1]-+m[0])*.1:0):9},minsOf=x=>parseInt(x.mins)||0;
const SORTS=[['new','Newest First'],['old','Oldest First'],['theme','Theme'],['easy','Easiest First'],['hard','Hardest First'],['short','Shortest First'],['long','Longest First'],['az','Title A–Z'],['unread','Unread First']];
function sortedStories(){const by={new:(a,b)=>b.id-a.id,old:(a,b)=>a.id-b.id,theme:(a,b)=>a.edx-b.edx||a.id-b.id,easy:(a,b)=>lvNum(a)-lvNum(b)||a.id-b.id,hard:(a,b)=>lvNum(b)-lvNum(a)||a.id-b.id,short:(a,b)=>minsOf(a)-minsOf(b)||a.id-b.id,long:(a,b)=>minsOf(b)-minsOf(a)||a.id-b.id,az:(a,b)=>a.en.localeCompare(b.en),unread:(a,b)=>S.read.includes(a.id)-S.read.includes(b.id)||a.id-b.id};const th=fmSet('a-th'),lv=fmSet('a-lv'),ty=fmSet('a-ty');return ST.filter(x=>(!th.size||th.has(String(x.edx)))&&(!lv.size||lv.has(lvLabel(x)))&&(!ty.size||ty.has(x.typeEn))).sort(by[F.sort]||by.new)}
const lvLabel=s=>String(s.level||'HSK 3–4').split(/[，,]/)[0];
const metaLine=s=>`${esc(s.typeEn)} · ${esc(lvLabel(s))} · ${esc(s.mins)}`;
const storyTags=s=>`<span class="tag">${esc(s.typeEn)}</span><span class="tag lv">${esc(String(s.level||'HSK 3–4').split(/[，,]/)[0])}</span><span class="tag">${esc(s.mins)}</span>${thTag(s.edx)}${s.themeEn.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}`;
function paraHTML(id,i,x){const sw=(S.swaps[id+':'+i]||[]).slice().sort((a,b)=>a[0]-b[0]);let o='',p=0;for(const[at,w,n]of sw){if(at<p||!x.startsWith(w,at))continue;o+=esc(x.slice(p,at))+`<span class="swp" data-o="${esc(w)}" data-sw="${id}:${i}:${at}" title="Click to undo this swap">${esc(n)}</span>`;p=at+w.length}return o+esc(x.slice(p))}
const bodyOf=k=>{const[id,i]=k.split(':');return ST.find(x=>x.id==id)?.body?.[+i]?.[1]||''};
const redrawPara=k=>$$(`[data-sp="${k}"]`).forEach(P=>{P.innerHTML=paraHTML(...k.split(':').slice(0,2).map((v,j)=>j?+v:v),bodyOf(k))});
function origOffset(P,node,off){let t=0;for(const c of P.childNodes){if(c===node)return t+off;t+=c.nodeType===3?c.data.length:(c.dataset?.o||'').length}return -1}
function storyHTML(s,inf){if(!s.body){lazy('s'+s.id,getPack('stories/'+s.id,s.h),d=>Object.assign(s,d));return `<h2>${esc(s.en)}</h2><p class="zt" lang="zh-Hans">${esc(s.title)}</p>`+loadingHTML('s'+s.id)}
return `<article class="story" id="s-${s.id}" data-id="${s.id}" data-ctx="Article: ${esc(s.en)}" style="--ac:${COL[s.edx-1]}"><div style="display:flex;justify-content:space-between;gap:.5rem"><h2>${esc(s.en)}</h2>${star('s:'+s.id)}</div><p class="zt" lang="zh-Hans">${esc(s.title)}</p><div>${storyTags(s)}</div>
<div class="read" lang="zh-Hans">${s.body.map(([t,x],i)=>t==='h'?`<h4>${esc(x)}</h4>`:`<p data-sp="${s.id}:${i}">${paraHTML(s.id,i,x)}</p>`).join('')}</div>
<div class="tools"><button class="btn small ${S.read.includes(s.id)?'on':''}" data-done="${s.id}">${S.read.includes(s.id)?'Read ✓':'Mark as Read'}</button><a class="btn small" href="#exercises/${s.sub||'t'+s.edx}">Practise This ${s.sub?'Sub-Theme':'Theme'}</a></div>
${s.qa.length?`<details><summary>Comprehension questions</summary>${s.qa.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</details>`:''}${s.patterns?.length?`<details><summary>Key patterns</summary>${s.patterns.map(([p,py,en])=>`<p><b lang="zh">${esc(p)}</b> <span class="py">${esc(py)}</span><br><small>${esc(en)}</small></p>`).join('')}</details>`:''}${s.vocab?.length?`<details><summary>Vocabulary (${s.vocab.length})</summary><button class="btn small red" data-addvocab="${s.id}">Add all to my bank</button><table class="vt">${s.vocab.map(([c,p,e])=>`<tr><td lang="zh-Hans">${esc(c)}<br><small class="py" lang="zh-Latn">${esc(p)}</small></td><td>${esc(e)}</td></tr>`).join('')}</table></details>`:''}${note('s:'+s.id,'Notes on This Article')}
${inf?`<button class="next-liquid" data-inext><b class="gl"></b><span>Next Article</span></button>`:''}</article>`}
const artRows=()=>sortedStories().map(s=>`<a class="row" href="#articles/${s.id}"><span class="rt"><b style="color:${COL[s.edx-1]}">${esc(s.en)}</b> <span lang="zh-Hans" class="dim">${esc(s.title)}</span>${S.read.includes(s.id)?' <span class="mark">Read</span>':''}</span><span class="meta">${metaLine(s)}</span></a>`).join('');
function artRefresh(){const n=sortedStories().length;$('#alist').innerHTML=artRows();$('#acount').textContent=n+' of '+ST.length+' shown';$('#aclear').hidden=!['a-th','a-lv','a-ty'].some(i=>fmSet(i).size)}
FM.cb['a-th']=FM.cb['a-lv']=FM.cb['a-ty']=artRefresh;
routes.articles=id=>{if(id)return storyHTML(ST.find(s=>s.id==id)||ST[0]);FM.open='';
const lvs=[...new Set(ST.map(lvLabel))].sort(),tys=[...new Set(ST.map(s=>s.typeEn))].sort();
return `<h1>Article Library</h1><p class="dim">${ST.length} articles. Tap a title to read; highlight any Chinese to translate, swap or save it.</p><p><a class="next-liquid start" href="#infinite"><b class="gl"></b><span>Infinite Reading</span></a></p><div class="fmrow">${fmHTML('a-th','Theme',[1,2,3,4].map(n=>[n,'Theme '+n,COL[n-1]]),{tint:1})}${fmHTML('a-lv','Level',lvs.map(l=>[l,l]))}${fmHTML('a-ty','Type',tys.map(t=>[t,t]))}</div>
<div class="fmbar"><small id="acount" class="dim"></small><button type="button" class="lnk" id="aclear" data-aclear hidden>Clear All</button><label class="sortlnk">Sort: <select id="sortsel" aria-label="Sort by">${SORTS.map(([k,l])=>`<option value="${k}" ${F.sort===k?'selected':''}>${l}</option>`).join('')}</select>${CHEV}</label></div><div class="rows" id="alist">${artRows()}</div>`.replace('<small id="acount" class="dim"></small>',`<small id="acount" class="dim">${sortedStories().length} of ${ST.length} shown</small>`).replace(' hidden>Clear All',['a-th','a-lv','a-ty'].some(i=>fmSet(i).size)?'>Clear All':' hidden>Clear All')};
/* Infinite Reading: one article at a time, random order (shuffled once per visit), never a completed article, no repeats until all have been shown. */
let INF={order:null,shown:new Set(),cur:null};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const infPool=()=>ST.filter(s=>(!fth().size||fth().has(String(s.edx)))&&!S.read.includes(s.id));
function infNext(){const pool=infPool();if(!pool.length){INF.cur=null;return null}if(!INF.order)INF.order=shuffle(ST.map(s=>s.id));
let id=INF.order.find(i=>pool.some(s=>s.id===i)&&!INF.shown.has(i));if(id==null){INF.shown=new Set();INF.order=shuffle(INF.order);id=INF.order.find(i=>pool.some(s=>s.id===i)&&(pool.length<2||i!==INF.cur))}
INF.shown.add(id);INF.cur=id;return ST.find(s=>s.id===id)}
routes.infinite=()=>{let s=INF.cur&&infPool().some(x=>x.id===INF.cur)?ST.find(x=>x.id===INF.cur):infNext();const left=infPool().length;
const head=`<h1>Infinite Reading</h1><p class="dim">One random article at a time, never one you have marked as read.${left?` ${left} left${fth().size?' in these themes':''}.`:''}</p><div class="fmrow">${fmHTML('f-th','Theme',[1,2,3,4].map(n=>[n,'Theme '+n,COL[n-1]]),{tint:1})}</div>`;
if(!s){const any=ST.some(x=>!S.read.includes(x.id));return head+(any?`<section class="done"><b>Nothing Unread in This Theme</b><p class="dim">You have finished every article here. Try another theme.</p><button class="btn red" data-fmclear="f-th">All Themes</button></section>`:`<section class="done"><b>You Have Read Every Article</b><p class="dim">Brilliant work. Reset your read marks to go round again, or browse the library.</p><button class="btn red" data-act="resetread">Reset Read Marks</button> <a class="btn" href="#articles">Browse the Library</a></section>`)}
return head+storyHTML(s,true)};
/* ---------- vocab bank (lives under Account) ---------- */
const cf=x=>/[",\r\n]/.test(x)?'"'+String(x).replace(/"/g,'""')+'"':String(x);
/* Anki: no header row, no BOM, RFC 4180 quoting only where needed. en: english,chinese,pinyin  zh: chinese,pinyin,english */
function csv(mode,rows){return rows.map(v=>(mode==='en'?[v.e,v.c,v.p]:[v.c,v.p,v.e]).map(x=>cf(x??'')).join(',')).join('\n')}
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){r.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;r.push(f);f='';if(r.some(x=>x.trim()))rows.push(r);r=[]}else f+=c}r.push(f);if(r.some(x=>x.trim()))rows.push(r);return rows}
function importCSV(t){let n=0,skip=0;for(let r of parseCSV(t.replace(/^\ufeff/,''))){r=r.map(x=>x.trim());const zi=r.findIndex(x=>ZH.test(x));if(zi<0){skip++;continue}
let c=r[zi],p='',e='';const m=c.match(/^([\u4e00-\u9fff，。、·\s]+?)\s+([A-Za-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ'\s]+)$/);if(m){c=m[1].trim();p=m[2].trim()}
const rest=r.filter((_,i)=>i!==zi);if(!p&&rest.length>1){p=zi===0?rest[0]:rest[1];e=zi===0?rest[1]:rest[0]}else e=rest[0]||'';
if(addWordQuiet(c,p,e,'','Imported'))n++;else skip++}
return [n,skip]}
function addWordQuiet(c,p,e,x,ctx,tag){if(!c||bankHas(c))return false;bankInsert({c,p,e,x,ctx,tag});return true}
const vTheme=v=>(/^(?:Speaking|Theme deck) (\d)/.exec(v.ctx||'')||[])[1]||'';
const lvBand=v=>!v.lv||v.lv>7?'0':v.lv<=2?'1':v.lv<=4?'3':v.lv<=6?'5':'7';
/* Bank order. Ties (and words with no date) fall back to the order they were added; words outside HSK always go last. */
const BSORTS=[['new','Recent to Old'],['old','Old to Recent'],['az','Pinyin A–Z'],['za','Pinyin Z–A'],['easy','HSK Low to High'],['hard','HSK High to Low']];
const pyKey=v=>String(v.p||'').normalize('NFD').replace(/[^a-z]/gi,'').toLowerCase();
function bankSort(l){const k=S.vf.sort||'new',age=([a,i],[b,j])=>(a.t||0)-(b.t||0)||i-j,py=([a],[b])=>pyKey(a).localeCompare(pyKey(b));
const hsk=dir=>(x,y)=>{const a=+x[0].lv||0,b=+y[0].lv||0;return (!a)-(!b)||dir*(a-b)||age(y,x)};
return l.sort({new:(a,b)=>age(b,a),old:age,az:(a,b)=>py(a,b)||age(b,a),za:(a,b)=>py(b,a)||age(b,a),easy:hsk(1),hard:hsk(-1)}[k]||((a,b)=>age(b,a)))}
const bankFiltered=()=>{const f=S.vf,q=(f.q||'').toLowerCase(),th=fmSet('b-th'),lv=fmSet('b-lv'),tg=fmSet('b-tg');return bankSort(S.vocab.map((v,i)=>[v,i]).filter(([v])=>(!q||(v.c+v.p+v.e+v.x+(v.n||'')+v.tag).toLowerCase().includes(q))&&(!tg.size||tg.has(v.tag))&&(!lv.size||lv.has(lvBand(v)))&&(!th.size||th.has(vTheme(v)))&&(!f.bank||(f.bank==='u'?bkUnsorted(v):(v.bk||[]).includes(f.bank)))))};
FM.cb['b-th']=FM.cb['b-lv']=FM.cb['b-tg']=()=>{$('#vlist').innerHTML=bankList();selUpdate()};
const vRow=(v,i)=>S.edit===i?`<section><input data-ef="c" value="${esc(v.c)}" size="8"> <input data-ef="p" value="${esc(v.p)}" size="10"> <input data-ef="e" value="${esc(v.e)}" size="16"><br><input data-ef="x" value="${esc(v.x)}" placeholder="Example sentence" style="width:100%;margin:.3rem 0"><input data-ef="n" value="${esc(v.n||'')}" placeholder="Your note" style="width:100%;margin:.3rem 0"><input data-ef="tag" value="${esc(v.tag)}" placeholder="Tag (topic, grammar type)"> <button class="btn small red" data-saveedit="${i}">Save</button> <button class="btn small" data-edit="-1">Cancel</button></section>`:`<section><input type="checkbox" data-sel="${i}" aria-label="Select for export"> <span class="zh" lang="zh-Hans" style="font-size:1.3rem">${esc(v.c)}</span> <span class="py">${esc(v.p)}</span> <span class="gl">${esc(v.e)}</span> ${lvTag(v.lv)}${vTheme(v)?thTag(vTheme(v)):''}${v.tag?`<span class="tag">${esc(v.tag)}</span>`:''}${bkOf(v).map(id=>`<span class="tag bk" style="--bc:${bkCol(id)}">${esc(S.banks[id].name)}</span>`).join('')}<br>${v.x?`<small lang="zh-Hans">${esc(v.x)}</small>${v.xe?` <small>${esc(v.xe)}</small>`:''}<br>`:''}${v.n?`<small>Note: ${esc(v.n)}</small><br>`:''}${v.ctx?`<small>From: ${esc(v.ctx)}</small><br>`:''}<button class="btn small" data-edit="${i}">Edit</button> <button class="btn small" data-del="${i}">Delete</button></section>`;
const bankList=()=>{const l=bankFiltered();return `<p class="dim">${l.length} of ${S.vocab.length} words shown.</p>`+(l.map(([v,i])=>vRow(v,i)).join('')||'<p>Nothing here yet. <a href="#decks">Start with a ready-made theme deck</a>, or highlight Chinese in an article or tap <b>+ Bank</b> on a question.</p>')};
const sel=(id,cur,opts)=>`<select class="vfsel" id="${id}" aria-label="${id}">${opts.map(([v,l])=>`<option value="${v}" ${String(cur||'')===String(v)?'selected':''}>${l}</option>`).join('')}</select>`;
const bkTabs=()=>{const f=S.vf.bank||'',tab=(k,l,n)=>`<button class="btn small ${k&&k!=='u'?'bkc':''} ${f===k?'on':''}" ${k&&k!=='u'?`style="--bc:${bkCol(k)}"`:''} data-act="bkgo" data-bkid="${k}">${esc(l)} <span class="dim">${n}</span></button>`;
return `<div class="tools bkt">${tab('','All',S.vocab.length)}${tab('u','Unsorted',S.vocab.filter(bkUnsorted).length)}${Object.entries(S.banks).map(([id,b])=>tab(id,b.name,S.vocab.filter(v=>(v.bk||[]).includes(id)).length)).join('')}<button class="btn small red" data-act="newbank">+ New Bank</button>${Object.values(S.banks).some(b=>b.col)?'<button class="btn small" data-act="bkauto">Autocolour All</button>':''}</div>`+(S.banks[f]?`<div class="tools"><button class="btn small" data-act="bkstudy">Study This Bank</button><button class="btn small" data-act="bkcol">Colour</button><button class="btn small" data-act="bkren">Rename</button><button class="btn small" data-act="bkdel">Delete Bank</button></div>`:'')};
function bankHTML(){FM.open='';if(S.vf.bank&&S.vf.bank!=='u'&&!S.banks[S.vf.bank])S.vf.bank='';const tags=[...new Set(S.vocab.map(v=>v.tag).filter(Boolean))].sort(),f=S.vf;
return `<p class="dim">${S.vocab.length} words. Highlight Chinese anywhere to add more.</p><section><b>Add a word</b><br><input id="vc" placeholder="Chinese" size="8"> <input id="vp" placeholder="Pinyin" size="10"> <input id="ve" placeholder="English" size="16"> <input id="vt" placeholder="Tag" size="10"> <input id="vx" placeholder="Example sentence" style="width:100%;margin:.3rem 0"><button class="btn small red" data-act="add">Add word</button></section>
<section><b>Export to Anki</b> <small>(CSV, no header row. Tick words to export, or leave none ticked to export everything.)</small><br><button class="btn small" data-act="ankimode">${S.ankiMode==='en'?'English → Chinese, pinyin':'Chinese, pinyin → English'}</button> <button class="btn" data-act="anki">Download CSV</button> <button class="btn small" data-act="copycsv">Copy CSV</button><br><small>${S.ankiMode==='en'?'Columns: english, chinese, pinyin':'Columns: chinese, pinyin, english'}</small></section>
<section><b>Import and back up</b><br><label class="btn small">Import CSV or backup <input type="file" id="imp" accept=".csv,.txt,.json" hidden></label> <button class="btn small" data-act="export">Back up (JSON)</button> <small>CSV: english, chinese, pinyin or chinese, pinyin, english.</small></section>
${bkTabs()}<input id="vq" type="search" placeholder="Search your bank" value="${esc(f.q||'')}" aria-label="Search your bank" class="wide"><div class="fmrow">${fmHTML('b-th','Theme',[1,2,3,4].map(n=>[n,'Theme '+n,COL[n-1]]),{tint:1})}${fmHTML('b-lv','Level',[['1','HSK 1–2'],['3','HSK 3–4'],['5','HSK 5–6'],['7','HSK 7–9'],['0','Not in HSK']])}${fmHTML('b-tg','Tag',tags.map(t=>[t,t]))}</div><div class="tools bsel"><button class="btn small" data-act="selall">Tick shown</button> <button class="btn small" data-act="selnone">Untick all</button><label class="sortlnk">Sort: <select id="banksort" aria-label="Sort your bank by">${BSORTS.map(([k,l])=>`<option value="${k}" ${(f.sort||'new')===k?'selected':''}>${l}</option>`).join('')}</select>${CHEV}</label></div><div id="vlist">${bankList()}</div>`}
let CARD={flip:false,dir:'zh',deck:'',notice:''};
/* Spaced repetition (SM-2 style). S.srs[word] = {d: due ms, i: interval days, e: ease, n: successful reviews in a row, l: lapses}. New cards: 20 a day. */
const DAY=864e5,fresh=()=>({d:0,i:0,e:2.5,n:0,l:0});
function nextInterval(c,g){const e=Math.max(1.3,c.e+(g===1?-.2:g===2?-.15:g===4?.15:0));if(g===1)return{d:Date.now()+6e5,i:0,e,n:0,l:c.l+1,m:10};
const i=g===2?Math.max(1,Math.round((c.i||1)*1.2)):c.n===0?(g===4?4:1):c.n===1?(g===4?7:3):Math.round(c.i*e*(g===4?1.3:1));return{d:Date.now()+i*DAY,i,e,n:c.n+1,l:c.l,m:0}}
const ivLabel=r=>r.m?r.m+' min':r.i===1?'1 day':r.i+' days';
function rateCard(g){const v=cardNow();if(!v)return;const c=S.srs[v.c]||fresh(),r=nextInterval(c,g);if(!S.srs[v.c]){const t=new Date().toDateString();S.nd=S.nd&&S.nd.t===t?S.nd:{t,n:0};S.nd.n++}delete r.m;S.srs[v.c]=r;touch('c:'+v.c);CARD.flip=false;save();route()}
const deckSet=id=>new Set((DK.find(d=>d.id===id)?.words||[]).map(w=>w.c));
function cardQueue(){const now=Date.now(),t=new Date().toDateString(),used=S.nd&&S.nd.t===t?S.nd.n:0,ds=CARD.set?new Set(CARD.set):CARD.deck?deckSet(CARD.deck):null,pool=ds?S.vocab.filter(v=>ds.has(v.c)):S.vocab;const due=pool.filter(v=>S.srs[v.c]&&S.srs[v.c].d<=now).sort((a,b)=>S.srs[a.c].d-S.srs[b.c].d),nw=pool.filter(v=>!S.srs[v.c]).slice(0,Math.max(0,20-used));return{due,nw}}
const cardNow=()=>{const q=cardQueue();return q.due[0]||q.nw[0]||null};
function cardsHTML(){if(!S.vocab.length)return '<section><p>Your bank is empty. <a href="#decks">Add a ready-made theme deck</a> to start, or highlight Chinese in an article or a speaking question and choose Add to Bank.</p></section>';
const dk=CARD.deck?DK.find(d=>d.id===CARD.deck):null,banner=CARD.set?`<section><b>Studying ${CARD.set.length} selected word${CARD.set.length>1?'s':''}</b> <button class="btn small" data-f="alldeck">All Cards</button></section>`:dk?`<section><b>Studying deck ${esc(dk.id)}: ${esc(dk.name)}</b> <button class="btn small" data-f="alldeck">All Cards</button>${CARD.notice?`<br><small>${esc(CARD.notice)}</small>`:''}<br><small class="dim">New cards are introduced 20 a day across all your cards, so a big deck is spread over several days.</small></section>`:'';
const q=cardQueue(),v=q.due[0]||q.nw[0],stat=banner+`<p class="dim"><b>${q.due.length}</b> due · <b>${q.nw.length}</b> new today · ${S.vocab.length} in your bank · <button class="btn small" data-f="dir">${CARD.dir==='zh'?'Chinese → English':'English → Chinese'}</button></p>`;
if(!v){const next=Math.min(...Object.values(S.srs).map(c=>c.d)),w=isFinite(next)?new Date(next).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'';return stat+`<section style="text-align:center;padding:2rem"><b>All Caught Up</b><p class="dim">${w?'Next card due '+w+'.':'No cards waiting.'} Add more words to your bank to keep going.</p></section>`}
const c=S.srs[v.c]||fresh(),front=CARD.dir==='zh'?`<span lang="zh-Hans" style="font-size:2.6rem">${esc(v.c)}</span>`:`<span style="font-size:1.5rem">${esc(v.e)}</span>`,back=CARD.dir==='zh'?`<span class="py" style="font-size:1rem">${esc(v.p)}</span><br>${esc(v.e)}`:`<span lang="zh-Hans" style="font-size:2rem">${esc(v.c)}</span><br><span class="py" style="font-size:1rem">${esc(v.p)}</span>`;
return stat+`<section class="fc" style="text-align:center;padding:2rem"><p>${front}</p>${CARD.flip?`<p>${back}</p>${v.x?`<p class="dim" lang="zh-Hans">${esc(v.x)}</p>`:''}`:''}</section>`+(CARD.flip?`<div class="tools rate">${[[1,'Again'],[2,'Hard'],[3,'Good'],[4,'Easy']].map(([g,l])=>`<button class="btn ${g===3?'red':''}" data-rate="${g}">${l}<small>${ivLabel(nextInterval(c,g))}</small></button>`).join('')}</div><small class="dim">Keys: 1 Again, 2 Hard, 3 Good, 4 Easy</small>`:`<button class="btn red" data-f="flip">Show Answer</button> <small class="dim">Space to flip</small>`)}
/* ---------- other pages ---------- */
/* One phrase per visit: random, never the same as last time (the last index is remembered in this browser). */
const HOMEPH=D.ph100||[['随着科技的发展，人们的生活方式发生了很大的变化。','With the development of technology, the way people live has changed greatly.']];
const PHR=(()=>{let last=-1;try{last=+localStorage.getItem('hzPh')}catch{}let i=Math.floor(Math.random()*HOMEPH.length);if(HOMEPH.length>1&&i===last)i=(i+1+Math.floor(Math.random()*(HOMEPH.length-1)))%HOMEPH.length;try{localStorage.setItem('hzPh',i)}catch{}return HOMEPH[i]})();
routes.home=()=>{const mins=Math.round(Object.values(S.time).reduce((a,b)=>a+b,0)/60);
return `<div class="hero"><h1>Aim for the <span class="gd">A*</span>, one sentence at a time.</h1><p>Practice for <span class="rd">A-Level Chinese</span>: speaking questions with answer structures, graded reading and your own word bank. <span class="rd">Highlight any Chinese</span> to translate it, swap it or save it.</p></div>
<div class="sq">${sq('speaking','Speaking','158 questions with answer plans.',COL[0])}${sq('listening','Listening','Clips with English questions.',COL[1],'listening')}${sq('reading','Reading','Articles and comprehension.',COL[2],'articles')}${sq('setworks','Writing','Set works, notes and essay help.',COL[3],'setworks')}</div>
<h2>Your progress</h2><section class="stats"><span><b>${S.read.length}</b> of ${ST.length} articles read</span><span><b>${mins}</b> minutes reading</span><span><b>${S.vocab.length}</b> words in your bank</span><span><b>${S.marks.length}</b> bookmarks</span></section>
<h2>The four themes</h2><div class="cards two">${THEME_INFO.map(([n,d],i)=>card('speaking/'+(i+1),n,d,COL[i])).join('')}</div>
<h2>Set works</h2><div class="cards">${card('pigeon',PIGEON.en,`<span lang="zh-Hans">《${PIGEON.zh}》</span><br>Novel by Cao Wenxuan`,COL[2])}${card('bicycle',BICYCLE.en,`<span lang="zh-Hans">《${BICYCLE.zh}》</span><br>Film by Wang Xiaoshuai`,COL[3])}</div>
<h2>Phrase to try</h2><section id="phr">${zhp(PHR[0])}<p class="dim">${esc(PHR[1])}</p></section>`};
const ESS_SW=[PIGEON,BICYCLE];
routes.setworks=()=>`<h1>Set Works</h1><p class="dim">Notes in my own words, plus the story, exam questions and quotations for the novel.</p><div class="cards two">${card('pigeon',PIGEON.en,'Study page for the set work.',COL[2])}${card('bicycle',BICYCLE.en,'Study page for the set film.',COL[3])}</div>`;
const trBlock=(k,t)=>`<h2>${t}</h2>`+TR[k].map(([a,b],i)=>`<section><p ${k==='zh'?'lang="zh-Hans"':''}>${a}</p>${note('tr:'+k+i,'Your translation')}<details><summary>Model answer</summary><p ${k==='en'?'lang="zh-Hans"':''}>${b}</p></details></section>`).join('');

/* ---------- exercises: gap fill and sentence ordering (content/exercises.json) ---------- */
const SUBN={'1A':'Family','1B':'Education and Work','2A':'Traditions','2B':'Cultural Activities','3A':'Communication and Technology','3B':'Economy and Environment','4A':'Change','4B':'China–UK Relations'};
const GFS=D.ex.gapFillSets.map(x=>({...x,kind:'gap'}));
const SOS=(()=>{const by={},len=r=>[...r.fullSentence].length,all=D.ex.reorderings.map(len).sort((a,b)=>a-b),c1=all[Math.floor(all.length/3)],c2=all[Math.floor(all.length*2/3)],dif=r=>len(r)<=c1?1:len(r)<=c2?2:3,out=[];
D.ex.reorderings.forEach(r=>(by[r.subTheme||'mix']??=[]).push({...r,difficulty:dif(r)}));
Object.entries(by).forEach(([k,l])=>{l.sort((a,b)=>len(a)-len(b));for(let i=0;i<l.length;i+=6){const items=l.slice(i,i+6);out.push({id:'so-'+k+'-'+(i/6+1),kind:'order',subTheme:k==='mix'?null:k,topicEn:items[0].topicEn,topicZh:items[0].topicZh,setNumber:i/6+1,difficulty:Math.round(items.reduce((a,x)=>a+x.difficulty,0)/items.length),items})}});return out})();
const EXI={};[...GFS,...SOS].forEach(st=>st.items.forEach(it=>EXI[it.id]={it,kind:st.kind,set:st}));
const exSets=k=>k==='gap'?GFS:SOS;
let EXS=null;const EXG=['e-th','e-sub','e-df'];
const nz=t=>String(t).normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const gapOk=(it,v)=>nz(v)!==''&&it.accepted.some(a=>nz(a)===nz(v));
const ordOk=(r,ids)=>{const j=nz(ids.map(i=>r.chunks[i]).join(''));return r.accepted.some(a=>nz(a.join(''))===j)};
const exFilter=k=>{const th=fmSet('e-th'),sb=fmSet('e-sub'),df=fmSet('e-df');return exSets(k).filter(st=>(!sb.size||sb.has(st.subTheme||'mixed'))&&(!th.size||(st.subTheme&&th.has(st.subTheme[0])))&&(!df.size||df.has(String(st.difficulty))))};
const exWrong=k=>Object.keys(S.exw).filter(id=>EXI[id]&&EXI[id].kind===k);
const exStat=k=>{const sets=exSets(k),done=sets.filter(x=>S.exd[x.id]).length;return `<small>${done} of ${sets.length} sets done.</small>`};
/* link a grammar tag to its card in the Grammar Patterns reference */
const gn=t=>String(t).replace(/\([^)]*\)|（[^）]*）/g,'').replace(/[a-z]+/gi,'').replace(/[…⋯.·，,？?+\s、\/]+/g,'…').replace(/^…|…$/g,'');
let GLM=null;
function gramLink(tag){if(!GLM){GLM=[];D.gram.filter(g=>g.level<5).forEach(g=>String(g.pattern).split(/\s*[\/、]\s*/).forEach(p=>{const k=gn(p);if(k.replace(/…/g,'').length>=1)GLM.push([k,g.id])}))}
const k=gn(tag);if(!k)return null;const ex=GLM.find(x=>x[0]===k);if(ex)return ex[1];
let best=null,bl=0;for(const[x,id]of GLM){const L=x.replace(/…/g,'').length;if(L<2)continue;const parts=x.split('…').filter(Boolean),hit=parts.length>1?parts.every(q=>k.includes(q)):k.split('…').includes(x)||(L>1&&k.includes(x));if(hit&&L>bl){bl=L;best=id}}return best}
const gramLine=tag=>{const id=gramLink(tag);return `<p class="dim">Grammar: <b>${esc(tag)}</b>${id?` · <a href="#grammar/${id}">View Pattern</a>`:''}</p>`};
function exParse(kind,f){if(!f)return;const set=(id,v)=>{clearAllFm(EXG);v&&fmSet(id).add(v)};if(f==='all')set();else if(/^t[1-4]$/.test(f))set('e-th',f[1]);else if(/^[1-4][AB]$/i.test(f))set('e-sub',f.toUpperCase());else if(f==='mixed')set('e-sub','mixed')}
const stars=n=>'●'.repeat(n)+'○'.repeat(3-n);
const setCard=st=>{const r=S.exd[st.id];return `<a class="card setc" style="--c:${st.kind==='gap'?COL[0]:COL[1]}" href="#exercise/${st.kind}/${st.id}"><b>${st.subTheme?(st.subTheme==='GL'?'Grammar List':st.subTheme)+' · ':''}${esc(st.topicEn)} · Set ${st.setNumber}</b><span class="tag" title="Difficulty ${st.difficulty} of 3">Level ${st.difficulty}</span><span class="tag">${st.items.length} Questions</span>${r?`<span class="tag ok">Best ${r.s}/${r.t}</span>`:''}</a>`};
let EXK=['gap','order'];
const exSubs=()=>[...new Set([...GFS,...SOS].map(x=>x.subTheme||'mixed'))].sort((a,b)=>a==='mixed'?1:b==='mixed'?-1:a<b?-1:1);
const exLab=k=>k==='mixed'?'Mixed Grammar':k==='GL'?'Edexcel Grammar List (Teacher Booklet)':k+' '+(([...GFS,...SOS].find(x=>x.subTheme===k)||{}).topicEn||'');
const exResults=()=>EXK.map(k=>{const sets=exFilter(k),w=exWrong(k).length,pool=sets.flatMap(x=>x.items).length;return `<h2>${k==='gap'?'Gap Fill':'Sentence Ordering'}</h2><div class="tools"><button class="btn red" data-exmix="${k}" ${pool?'':'disabled'}>Random Mix (${Math.min(10,pool)})</button><button class="btn" data-exretry="${k}" ${w?'':'disabled'}>Retry Mistakes (${w})</button></div><div class="cards">${sets.map(setCard).join('')||'<p class="dim">No sets match these filters.</p>'}</div>`}).join('');
function exRefresh(){const r=$('#exres');if(!r)return;r.innerHTML=exResults();tcPass(r);$('#exclear').hidden=!EXG.some(i=>fmSet(i).size)}
EXG.forEach(i=>FM.cb[i]=exRefresh);
routes.exercises=(kind,f)=>{exParse(kind,f);FM.open='';EXK=kind==='gap'||kind==='order'?[kind]:['gap','order'];
return `<h1>Exercises</h1><p class="dim">Short sets of five or six questions. Your scores and mistakes are saved${ME?' to your account':' in this browser'}.</p>
<div class="fmrow"><a class="btn ${kind?'':'red'}" href="#exercises">Both</a><a class="btn ${kind==='gap'?'red':''}" href="#exercises/gap">Gap Fill</a><a class="btn ${kind==='order'?'red':''}" href="#exercises/order">Sentence Ordering</a></div>
<div class="fmrow">${fmHTML('e-th','Theme',[1,2,3,4].map(n=>[n,'Theme '+n,COL[n-1]]),{tint:1})}${fmHTML('e-sub','Topic',exSubs().map(k=>[k,exLab(k)]))}${fmHTML('e-df','Difficulty',[[1,'Level 1 (Easier)'],[2,'Level 2'],[3,'Level 3 (Harder)']])}<button type="button" class="lnk" id="exclear" data-exclear ${EXG.some(i=>fmSet(i).size)?'':'hidden'}>Clear All</button></div>
<div id="exres">${exResults()}</div>`};
function exStart(kind,id,items,title){EXS={kind,id,title,items,i:0,score:0,log:[],state:'ask',placed:[],val:'',last:null}}
routes.exercise=(kind,id)=>{if(!['gap','order'].includes(kind)){location.replace('#exercises');return ''}
if(id==='mix'||id==='retry'){if(!EXS||EXS.kind!==kind||EXS.id!==id){location.replace('#exercises/'+kind);return ''}}
else{const st=exSets(kind).find(x=>x.id===id);if(!st){location.replace('#exercises/'+kind);return ''}if(!EXS||EXS.id!==id)exStart(kind,id,st.items.slice(),(st.subTheme?st.subTheme+' ':'')+st.topicEn+' · Set '+st.setNumber)}
return `<h1>${esc(EXS.title)}</h1><div id="exarea">${exBody()}</div>`};
function exBody(){const E=EXS;if(E.state==='done')return exDone();const it=E.items[E.i],head=`<p class="dim">${E.kind==='gap'?'Gap Fill':'Sentence Ordering'} · Question ${E.i+1} of ${E.items.length} · Score ${E.score}</p><div class="bar" style="--c:${COL[1]};margin-bottom:.8rem"><i style="width:${Math.round(100*E.i/E.items.length)}%"></i></div>`;
return head+(E.kind==='gap'?gapBody(it):ordBody(it))}
function gapBody(it){const E=EXS,[a,b]=it.prompt.split('__'),w=Math.max(3,[...it.answer].length*1.5+1);
if(E.state==='ask')return `<section class="exq"><p class="dim">Type the missing word.</p><p class="gp" lang="zh-Hans">${esc(a)}<input id="gin" class="gin" lang="zh-Hans" style="width:${w}em" value="${esc(E.val)}" autocomplete="off" autocapitalize="off" aria-label="Missing word">${esc(b)}</p><button class="btn red" data-exact="check">Check Answer</button></section>`;
const ok=E.last.ok;return `<section class="exq ${ok?'right':'wrong'}"><p class="gp" lang="zh-Hans">${esc(a)}<mark class="${ok?'okm':'nom'}">${esc(it.answer)}</mark>${esc(b)}</p><p class="res-h">${ok?'Correct ✓':'Not Quite'}</p>${ok?'':`<p>Your answer: <b lang="zh-Hans">${esc(E.val)||'(blank)'}</b></p>`}<p>Answer: <b lang="zh-Hans">${esc(it.answer)}</b> <span class="py">${esc(it.answerPinyin)}</span></p><p lang="zh-Hans" class="gp">${esc(it.fullSentence)}</p><p class="en">${esc(it.english)}</p>${gramLine(it.grammar)}<button class="btn red" data-exact="next">${E.i+1<E.items.length?'Next Question':'See Score'}</button></section>`}
function ordBody(it){const E=EXS,bank=it.chunks.map((c,i)=>i).filter(i=>!E.placed.includes(i));
if(E.state==='ask')return `<section class="exq"><p class="dim">Tap the chunks in order. Tap a placed chunk to take it back${matchMedia('(hover:hover)').matches?', or drag them':''}.</p><div class="ozone" id="ozone" data-zone="ans">${E.placed.map((i,pos)=>`<button class="btn och" lang="zh-Hans" draggable="true" data-ox="ans:${i}" data-pos="${pos}">${esc(it.chunks[i])}</button>`).join('')||'<span class="dim">Your sentence appears here.</span>'}</div><div class="ozone bank" data-zone="bank">${bank.map(i=>`<button class="btn och" lang="zh-Hans" draggable="true" data-ox="bank:${i}">${esc(it.chunks[i])}</button>`).join('')}</div><div class="tools"><button class="btn red" data-exact="check" ${E.placed.length===it.chunks.length?'':'disabled'}>Check Answer</button><button class="btn small" data-exact="reset">Reset</button></div></section>`;
const ok=E.last.ok;return `<section class="exq ${ok?'right':'wrong'}"><p class="res-h">${ok?'Correct ✓':'Not Quite'}</p>${ok?'':`<p>Your order: <b lang="zh-Hans">${esc(E.last.mine)}</b></p>`}<p class="gp" lang="zh-Hans">${esc(it.fullSentence)}</p><p class="en">${esc(it.english)}</p>${gramLine(it.grammar)}<button class="btn red" data-exact="next">${E.i+1<E.items.length?'Next Question':'See Score'}</button></section>`}
function exDone(){const E=EXS,t=E.items.length,wrong=E.log.filter(x=>!x.ok).map(x=>x.id),again=S.exd[E.id]&&E.id!=='mix'&&E.id!=='retry';
return `<section style="text-align:center;padding:1.6rem"><p class="dim">Set Complete</p><p style="font-size:3rem;font-weight:800;margin:.2rem 0">${E.score} / ${t}</p><p class="dim">${E.score===t?'Perfect!':E.score>=t*.6?'Good work. Review the ones you missed.':'Keep going: mistakes are how it sticks.'}</p></section>
${E.log.map(x=>{const q=EXI[x.id];return `<section style="border-left-color:${x.ok?'#4cc38a':'#f08790'}"><span class="${x.ok?'ok':'no'}">${x.ok?'✓':'✗'}</span> <span lang="zh-Hans">${esc(q.it.fullSentence)}</span><br><small>${esc(q.it.english)}</small></section>`}).join('')}
<div class="tools">${wrong.length?`<button class="btn red" data-exact="retrythis">Retry Mistakes (${wrong.length})</button>`:''}<button class="btn" data-exact="again">Try Again</button><a class="btn" href="#exercises/${E.kind}">Back to Exercises</a></div>`}
function exDraw(){const a=$('#exarea');if(!a)return;a.innerHTML=exBody();tcPass(a);const g=$('#gin');if(g)g.focus({preventScroll:true})}
function exRecord(id,ok){if(ok){if(S.exw[id]){delete S.exw[id];tomb('y:'+id)}}else{S.exw[id]=1;touch('y:'+id)}}
function exCheck(){const E=EXS,it=E.items[E.i];let ok;if(E.kind==='gap'){E.val=($('#gin')||{}).value||'';ok=gapOk(it,E.val);E.last={ok}}else{if(E.placed.length<it.chunks.length)return;ok=ordOk(it,E.placed);E.last={ok,mine:E.placed.map(i=>it.chunks[i]).join('')}}
if(ok)E.score++;E.log.push({id:it.id,ok});exRecord(it.id,ok);E.state='fb';save();exDraw()}
function exNext(){const E=EXS;E.i++;E.val='';E.placed=[];E.last=null;if(E.i>=E.items.length){E.state='done';if(!['mix','retry'].includes(E.id)||true){if(!['mix','retry'].includes(E.id)){S.exd[E.id]={s:E.score,t:E.items.length,d:Date.now()};touch('x:'+E.id);save()}}}else E.state='ask';exDraw();scrollTo(0,0)}
const exQuestionOf=ids=>ids.map(id=>EXI[id].it);

const WIP=(h,t,d)=>`<a class="card wip" style="--c:${COL[1]}" href="#${h}"><b>${t}</b><span class="tag">In Development</span><br>${d}</a>`;

/* ---------- theme decks ---------- */
const DK=D.decks||[];
const inBank=c=>S.vocab.some(v=>v.c===c),deckTag=d=>d.id+' '+d.name;
let DKOPEN='';
/* Adds the words that are not in the bank yet. Existing entries and their flashcard progress (S.srs) are never touched. */
function addDeckWords(d,words){const bid=bankNew(d.name);if(S.banks[bid]&&!S.banks[bid].th){S.banks[bid].th=d.theme;touch('k:'+bid)}let n=0;for(const w of words){const i=S.vocab.findIndex(v=>v.c===w.c);if(i>=0){bankAddWords([i],[bid]);continue}bankInsert({c:w.c,p:w.p,e:w.e,x:w.x,xe:w.xe,ctx:'Theme deck '+d.id,tag:deckTag(d),lv:w.lv,bk:[bid]});n++}save();return n}
function deckHTML(d){const have=d.words.filter(w=>inBank(w.c)).length,c=COL[d.theme-1];
return `<details class="q deck" id="deck-${d.id}" style="--ac:${c}" ${DKOPEN===d.id?'open':''}><summary><span class="qid">${d.id}</span><span class="zh" style="font-family:var(--lat)">${esc(d.name)}</span><span class="dim" style="grid-column:2">${d.words.length} words · ${have} already in your bank</span></summary><div class="body">
<div class="tools"><button class="btn red" data-act="deckall" data-id="${d.id}">Add All</button><button class="btn" data-act="decksel" data-id="${d.id}">Add Selected</button><button class="btn" data-act="deckstudy" data-id="${d.id}">Study This Deck</button><button class="btn small" data-act="decktick" data-id="${d.id}">Tick All New</button></div>
<small class="dim">Words already in your bank are skipped and keep their review progress.</small>
${d.words.map(w=>`<section class="dw"><label><input type="checkbox" data-dsel="${d.id}|${esc(w.c)}" ${inBank(w.c)?'checked disabled':''} aria-label="Select ${esc(w.c)}"> <span class="zh" lang="zh-Hans" style="font-size:1.3rem">${esc(w.c)}</span> <span class="py">${esc(w.p)}</span> <span class="gl">${esc(w.e)}</span> ${lvTag(w.lv)}${inBank(w.c)?'<span class="tag">In your bank</span>':''}</label><br><small lang="zh-Hans">${esc(w.x)}</small> <small>${esc(w.xe)}</small></section>`).join('')}</div></details>`}
routes.decks=()=>`<h1>Theme Decks</h1><p class="dim">${DK.length} ready-made decks, one for each sub-theme, with exam topic words and an example sentence for each. Open a deck to preview it.</p><section><b>New cards: 20 a day</b><p class="dim">However many words you add, flashcards introduce 20 new cards a day, so reviews do not pile up. Adding a deck twice does not create duplicates and never resets your progress.</p></section>`+DK.map(deckHTML).join('');
routes.practice=()=>`<h1>Practice</h1><div class="cards"><a class="card" style="--c:${COL[2]}" href="#articles"><b>Reading Comprehension</b>Articles with English questions.</a><a class="card" style="--c:${COL[0]}" href="#decks"><b>Theme Decks</b>Ready-made flashcards for each sub-theme.</a><a class="card" style="--c:${COL[0]}" href="#exercises/gap"><b>Gap Fill</b>Type the missing word. ${exStat('gap')}</a><a class="card" style="--c:${COL[1]}" href="#exercises/order"><b>Sentence Ordering</b>Put the chunks in order. ${exStat('order')}</a><a class="card" style="--c:${COL[1]}" href="#listening"><b>Listening</b>Short clips with English questions.</a><a class="card" style="--c:${COL[3]}" href="#translate"><b>Translation</b>English to Chinese and back.</a></div>
<h2>Reference</h2><div class="cards">${card('grammar','Grammar Patterns','HSK 1 to 4 structures with examples.',COL[3])}${card('idioms','Idioms and Four-Character Phrases','Set phrases with meanings and examples.',COL[3])}${card('phrases','Useful Phrases','Linking words, essay phrases and answer frames.',COL[3])}${card('topicnotes','Topic Notes','For and against points, model answers and speaking questions.',COL[3])}${card('setnotes','Essay Toolkit','Literature and film vocabulary, method and essay questions.',COL[3])}</div>
<h2>In Development</h2><p class="dim">These still work, but they are not finished yet.</p><div class="cards">${WIP('paper1','Timed Paper 1 Mini-Set','Ten minutes, three tasks.')}</div>`;
let TF={dir:'en'};FM.cb['t-tp']=FM.cb['t-lv']=()=>{const r=$('#trres');if(r){r.innerHTML=trBody();tcPass(r)}};
const lvl3={1:'Level 1',2:'Level 2',3:'Level 3'};
const trBody=()=>{const T=D.trn,tp=T.topics,tt=fmSet('t-tp'),tl=fmSet('t-lv'),items=(TF.dir==='en'?T.en_to_zh:T.zh_to_en).filter(x=>(!tt.size||tt.has(x.topic))&&(!tl.size||tl.has(String(x.level)))),shown=items.slice(0,40);
return `<p class="dim">${items.length} translations${items.length>shown.length?`, showing the first ${shown.length}. Choose a topic or level to narrow down.`:'.'}</p>`+
shown.map(x=>`<section data-ctx="Translation"><p class="dim"><small>${esc(tp[x.topic]?.en||x.topic)} · ${x.level===4?'A-Level Passage':'Level '+x.level}</small></p><p ${TF.dir==='zh'?'lang="zh-Hans"':''}>${esc(x.prompt)}</p>${note('tr:'+x.id,'Your translation')}<details><summary>Model answer</summary><p ${TF.dir==='en'?'lang="zh-Hans"':''}>${esc(x.answer)}</p>${x.focus?`<p class="dim"><small>Focus: <span lang="zh-Hans">${esc(x.focus)}</span></small></p>`:''}</details></section>`).join('')||'<p>Nothing matches.</p>'};
routes.translate=()=>{const T=D.trn,tp=T.topics;
return `<h1>Translation Practice</h1><p class="dim">${T.en_to_zh.length+T.zh_to_en.length} sentences and A-level passages in both directions. Write your own version, then compare with the model answer. Other translations can be correct.</p>
<div class="fmrow"><span class="seg" role="group" aria-label="Direction">${[['en','English to Chinese'],['zh','Chinese to English']].map(([k,l])=>`<button class="btn small ${TF.dir===k?'on':''}" data-tf="dir:${k}">${l}</button>`).join('')}</span>${fmHTML('t-tp','Topic',Object.entries(tp).map(([k,v])=>[k,v.en]))}${fmHTML('t-lv','Level',[[1,'Level 1'],[2,'Level 2'],[3,'Level 3']])}</div>
<div id="trres">${trBody()}</div>`};
const LVC={1:'#8fd4c0',2:'#8ab6f5',3:'#f2b38a',4:'#d78fd0',5:'#b3b0aa'},GL=n=>n===5?'A-Level Extra':'HSK '+n;
const lvlTag=(n,l)=>`<span class="tag hl" style="--c:${LVC[n]||'#b3b0aa'}">${l}</span>`;
const exHTML=e=>`<p class="ex"><span lang="zh-Hans">${esc(e.zh)}</span><br><span class="py">${esc(e.py)}</span><br><span class="en">${esc(e.en)}</span></p>`;
const hasEn=t=>/[A-Za-z]{3}/.test(t);
const gCard=g=>`<article class="gc" id="g-${g.id}" style="--c:${LVC[g.level]}" data-ctx="Grammar: ${esc(g.pattern)}"><div class="gh"><h3 lang="${hasEn(g.pattern)?'en':'zh-Hans'}">${esc(g.pattern)}</h3>${lvlTag(g.level,GL(g.level))}</div>${g.pinyin?`<p class="py">${esc(g.pinyin)}</p>`:''}<p class="mean">${esc(g.meaning)}</p><p class="dim">${esc(g.explanation)}</p>${g.examples.map(exHTML).join('')}</article>`;
const iCard=i=>`<article class="gc" style="--c:${LVC[i.level]||'#b3b0aa'}" data-ctx="Idiom: ${esc(i.idiom)}"><div class="gh"><h3 lang="zh-Hans">${esc(i.idiom)}</h3>${lvlTag(i.level,esc(i.list))}</div><p class="py">${esc(i.pinyin)}</p><p class="mean">${esc(i.meaning)}</p><p class="dim">Literally: ${esc(i.literal)}.</p>${i.usage?`<p class="dim">${esc(i.usage)}</p>`:''}${i.example?exHTML(i.example):''}</article>`;
let GF={q:''},IF={q:''};FM.cb['g-lv']=()=>{const r=$('#glist');if(r){r.innerHTML=grammarList();tcPass(r)}};FM.cb['i-lv']=()=>{const r=$('#ilist');if(r){r.innerHTML=idiomList();tcPass(r)}};
const hit=(o,q)=>!q||JSON.stringify(o).toLowerCase().includes(q);
function grammarList(){const q=GF.q.trim().toLowerCase(),gl=fmSet('g-lv'),l=D.gram.filter(g=>(!gl.size||gl.has(String(g.level)))&&hit(g,q));return `<p class="dim">${l.length} of ${D.gram.length} patterns.</p>`+[1,2,3,4,5].map(n=>{const x=l.filter(g=>g.level===n);return x.length?`<h2 style="color:${LVC[n]}">${GL(n)}</h2>`+x.map(gCard).join(''):''}).join('')||'<p>No patterns match. Try fewer letters, or search in pinyin or English.</p>'}
routes.grammar=id=>{if(id){GF={q:''};fmSet('g-lv').clear()}return `<h1>Grammar Patterns</h1><p class="dim">HSK 1 to 4 plus extra A-level patterns, each with an explanation and examples. Levels follow HSK 2.0 where the two lists differ.</p><div class="fmrow">${fmHTML('g-lv','Level',[[1,'HSK 1'],[2,'HSK 2'],[3,'HSK 3'],[4,'HSK 4'],[5,'A-Level Extra']])}</div><input id="gq" type="search" placeholder="Filter patterns" aria-label="Filter patterns" value="${esc(GF.q)}"><div id="glist">${grammarList()}</div>`};
function idiomList(){const q=IF.q.trim().toLowerCase(),f=fmSet('i-lv'),ok=i=>hit(i,q)&&(!f.size||(i.group==='beyond'?f.has('b'):i.group==='alevel'?f.has('a'):f.has(String(i.level)))),core=D.idioms.filter(i=>i.group==='core'&&ok(i)),bey=D.idioms.filter(i=>i.group==='beyond'&&ok(i)),al=D.idioms.filter(i=>i.group==='alevel'&&ok(i));
return `<p class="dim">${core.length+bey.length+al.length} of ${D.idioms.length} phrases.</p>`+core.map(iCard).join('')+(bey.length?`<details class="as" ${f.has('b')||q?'open':''}><summary>Beyond HSK 4 (${bey.length})</summary><p class="dim">Useful for A-level essays, but above HSK 4 or missing from the HSK 3.0 list.</p><div class="gl">${bey.map(iCard).join('')}</div></details>`:'')+(al.length?`<details class="as" ${f.has('a')||q?'open':''}><summary>Classic Idioms for A Level (${al.length})</summary><p class="dim">Four-character idioms, many from old stories, with the literal picture and the real meaning.</p><div class="gl">${al.map(iCard).join('')}</div></details>`:'')||'<p>No phrases match.</p>'}
routes.idioms=()=>`<h1>Idioms and Four-Character Phrases</h1><p class="dim">Levels are from the HSK 3.0 word list. Very few true idioms appear before HSK 5, so most are grouped under Beyond HSK 4.</p><div class="fmrow">${fmHTML('i-lv','Level',[['2','HSK 2'],['3','HSK 3'],['4','HSK 4'],['b','Beyond HSK 4'],['a','Classic Idioms']])}</div><input id="iq" type="search" placeholder="Filter phrases" aria-label="Filter phrases" value="${esc(IF.q)}"><div id="ilist">${idiomList()}</div>`;const SN=D.notes||{phraseGroups:[],frames:[],topics:[],mindmap:[],models:[],research:[],toolkit:{vocab:[],film:[],method:[],pigeonQs:[],pigeonPast:[],sample:{paras:[],why:[]},bicycle:[],links:[]}};
const pairRow=([z,e,p])=>`<p><span lang="zh-Hans" style="font-size:1.15rem">${esc(z)}</span> ${p?`<span class="py">${esc(p)}</span> `:''}<span class="gl">${esc(e)}</span></p>`;
const frameHTML=f=>`<h3>${esc(f.title)}</h3><p class="dim">${esc(f.intro)}</p>`+f.rows.map(r=>`<section><h4>${esc(r.q)}</h4><ul>${r.frames.map(x=>`<li lang="zh-Hans">${esc(x)}</li>`).join('')}</ul></section>`).join('');
const jumpMenu=(id,l)=>`<div class="fmrow">${fmHTML(id,'Jump to Section',l.map(([i,t])=>['#'+id.split('-')[0],t,i]),{links:1})}</div>`;
routes.phrases=()=>{FM.open='';const secs=[['ph-core','Core Phrases'],...SN.phraseGroups.map((g,i)=>['ph-'+i,g.title]),['ph-frames','Frames for Answers']];
return '<h1>Useful Phrases</h1><p class="dim">Grouped by purpose. Tap any Chinese word to translate it or add it to your bank.</p>'+jumpMenu('phrases-j',secs)+`<div data-ctx="Phrase bank"><h2 id="ph-core">Core Phrases</h2>`+PHRASES.map(([t,l])=>`<section><h3>${t}</h3>${l.map(([z,e])=>`<p><span lang="zh-Hans" style="font-size:1.15rem">${z}</span> <span class="gl">${e}</span></p>`).join('')}</section>`).join('')+SN.phraseGroups.map((g,i)=>`<h2 id="ph-${i}">${esc(g.title)}</h2><p class="dim">${esc(g.intro)}</p>`+g.groups.map(gr=>`<section><h3>${esc(gr.title)}</h3>${gr.items.map(pairRow).join('')}</section>`).join('')).join('')+`<h2 id="ph-frames">Frames for Answers</h2>`+SN.frames.map(frameHTML).join('')+'</div>'};
const lst=a=>a&&a.length?`<ul class="bl">${a.map(([z,e,p])=>`<li><span lang="zh-Hans">${esc(z)}</span><span class="py">${esc(p||'')}</span><span class="gl">${esc(e)}</span></li>`).join('')}</ul>`:'';
routes.topicnotes=()=>{FM.open='';const secs=[['tn-exp','Topic Explanations'],['tn-map','Topic Map'],['tn-models','Model Answers']];
return '<h1>Topic Notes</h1><p class="dim">Teacher notes for the education and family topics, a map of topic keywords and model answers. Each point has pinyin and an English translation. Tap any Chinese to translate it, or tap a topic-map box to look it up.</p>'+jumpMenu('topicnotes-j',secs)+'<div data-ctx="Topic notes">'
+'<h2 id="tn-exp">Topic Explanations</h2>'+SN.topics.flatMap(t=>t.rows).map(r=>`<section><h4>${esc(r.en)} <span lang="zh-Hans" class="dim">${esc(r.name)}</span></h4><p class="lab">${esc(r.labels[0])}</p>${lst(r.a)}${r.b.length?`<p class="lab">${esc(r.labels[1])}</p>${lst(r.b)}`:''}</section>`).join('')
+`<h2 id="tn-map">Topic Map</h2><p class="dim">Keywords from the teacher revision mind-map. Tap a box to see its meaning. Pick three or four per topic and be ready to explain each in one sentence.</p>`+SN.mindmap.map(([t,w])=>`<section><h3>${esc(t)}</h3><p lang="zh-Hans" class="kw">${w.map(x=>`<button type="button" class="tag kwb" data-w="${esc(x)}">${esc(x)}</button>`).join(' ')}</p></section>`).join('')
+`<h2 id="tn-models">Model Answers</h2>`+SN.models.map(m=>`<details class="as"><summary>${esc(m.title)}</summary>${m.paras.map(zhp).join('')}</details>`).join('')+'</div>'};
const pairTable=a=>`<section>${a.map(pairRow).join('')}</section>`;
const sec=(id,t,body)=>`<details class="sec" id="${id}" open><summary><h2>${t}</h2></summary>${body}</details>`;
routes.setnotes=()=>{FM.open='';const T=SN.toolkit,secs=[['sn-method','How to Analyse'],['sn-vocab','Essay Vocabulary'],['sn-film','Film Vocabulary'],['sn-pig','A Pigeon Called Feng'],['sn-bike','Beijing Bicycle'],['sn-more','Further Reading']];
return '<h1>Essay Toolkit</h1><p class="dim">Vocabulary and method for the Paper 2 essays. Everything here is analysis and language help in my own words or from teacher notes. It contains no text from the set works themselves. Tap a heading to fold or open its section.</p>'+jumpMenu('setnotes-j',secs)+'<div data-ctx="Essay toolkit">'
+sec('sn-method','How to Analyse',`<section><ul>${T.method.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`)
+sec('sn-vocab','Essay Vocabulary',pairTable(T.vocab))+sec('sn-film','Film Vocabulary',pairTable(T.film))
+sec('sn-pig','A Pigeon Called Feng',`<section><h3>Practice questions</h3>${lst(T.pigeonQs.map(x=>[x,'']))}<h3>Past exam questions (teacher record)</h3>${T.pigeonPast.map(([y,q])=>`<p><b>${y}</b> <span lang="zh-Hans">${esc(q)}</span></p>`).join('')}</section><details class="as"><summary>High-mark sample essay, with why it works</summary><p lang="zh-Hans"><b>${esc(T.sample.q)}</b></p>${T.sample.paras.map(zhp).join('')}<h4>Why it scores well</h4><ul>${T.sample.why.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`)
+sec('sn-bike','Beijing Bicycle',`<section><h3>Points to build an essay on</h3><ul>${T.bicycle.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`)
+(T.links.length?sec('sn-more','Further Reading',T.links.map(([t,u])=>`<section><a href="${u}" target="_blank" rel="noopener">${esc(t)} ↗</a></section>`).join('')):'')+'</div>'};
const essayBox=(a,k,q,plan,para)=>`<details class="q" style="--ac:${COL[2]}" data-ctx="Essay"><summary><span class="qid">✎</span><span class="zh" style="font-family:inherit;font-size:1.05rem">${q}</span></summary><div class="body"><p class="dim" lang="zh-Hans">${a}</p><ol class="steps">${plan.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>${para?'<h4>Model paragraph</h4>'+zhp(para):''}<textarea rows="8" data-note="e:${k}" data-count placeholder="Write your essay here">${esc(S.notes['e:'+k]||'')}</textarea><small class="cnt">${(S.notes['e:'+k]||'').length} characters</small></div></details>`;
function work(W,k,extra=''){return `<h1>${W.en}</h1><p class="dim"><span lang="zh-Hans">《${W.zh}》</span> · ${W.by}</p>`+W.blocks.map(([t,l])=>t==='Quotations'&&k==='pigeon'&&PQ?pgQuotes():`<details class="sec wk"><summary><h2>${t}</h2></summary><ul>${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')+`<details class="sec wk"><summary><h2>More Help</h2></summary><p><a class="btn small" href="#setnotes">Essay Toolkit</a> <a class="btn small" href="#phrases">Useful Phrases</a></p></details>`+extra+`<h2>Your notes</h2>`+note('w:'+k)}
routes.bicycle=()=>work(BICYCLE,'bicycle');
/* The story, Chinese with English beside it. Click a sentence: it is marked gold and its English appears under the paragraph. */
const PG=D.pigeon;let PGB=-1;
const pgHTML=()=>{if(!PG)return'';return `<p class="credit">${esc(PG.credit)}</p><p class="credit">${esc(PG.notice)}</p><details class="sec" id="pgtext" data-ctx="Set work: ${PIGEON.en}"><summary><h2>Read the Story</h2></summary><p class="dim">Chinese text with the English translation. Tap or click a sentence to mark it and see the matching English. Sentences are paired automatically, so a few pairs may sit a line off where the translator reordered a conversation.</p><div class="novel read" lang="zh-Hans">${PG.sections.map((sec,i)=>`<details class="chap" open><summary>Chapter ${i+1}</summary>`+sec.map(p=>`<p>${p.map(([t,b])=>`<span class="ps" data-b="${b}">${esc(t)}</span>`).join('')}</p>`).join('')+`</details>`).join('')}</div></details>`};
function pgPick(span){const b=+span.dataset.b,same=PGB===b;$$('.ps.on').forEach(x=>x.classList.remove('on'));$('#pgtr')?.remove();closePop();if(same){PGB=-1;return}PGB=b;const sp=$$(`.ps[data-b="${b}"]`);sp.forEach(x=>x.classList.add('on'));const last=sp[sp.length-1],p=last.closest('p'),d=document.createElement('div');d.id='pgtr';d.className='pgtr';d.lang='en';d.innerHTML=`<p>${esc(PG.en[b]||'(No separate English sentence for this line.)')}</p><button type="button" class="btn small" data-pgw="${b}">Look Up Words</button> <button type="button" class="btn small" data-pgx="1">Close</button>`;p.after(d)}
/* Exam questions and the quotation bank. Quote Chinese is read from the story text, English is the published translation of the same line. */
const PQ=D.pigq,BZH={};if(PG)PG.sections.forEach(sc=>sc.forEach(p=>p.forEach(([t,b])=>{BZH[b]=(BZH[b]||'')+t})));
const pgQz=q=>q.b.map(b=>BZH[b]).join(''),pgQe=q=>q.b.map(b=>PG.en[b]).join(' ');
const pgQt=id=>{const q=PQ.quotes.find(x=>x.id===id);return `<div class="qtw"><span class="qn">${id}</span><div class="qt" tabindex="0" role="button" lang="zh-Hans">${esc(pgQz(q))}</div><div class="qten" hidden lang="en"><p>${esc(pgQe(q))}</p><button type="button" class="btn small" data-qwl="1">Look Up Words</button></div></div>`};
const pgQuotes=()=>!PQ?'':`<details class="sec wk" id="pgqt"><summary><h2>Quotations</h2></summary><p class="dim">Twenty-five quotations cover all fifteen questions below. Tap a quotation to see the published English. The tags show which questions it answers.</p>${PQ.quotes.map(q=>{const u=[...PQ.past,...PQ.pred].filter(x=>x.q.includes(q.id)).map(x=>x.id);return pgQt(q.id).replace('class="qtw"','class="qtw" data-ctx="Set work: '+PIGEON.en+'"')+`<p class="qtags">${u.join(' · ')}</p>`}).join('')}</details>`;
const pgQCard=x=>`<div class="qcard"><p class="qid">${x.id}${x.year?` · ${x.year} paper`:''}</p><p class="qzh" lang="zh-Hans">${esc(x.zh)}</p><p class="qen">${esc(x.en)}</p><div>${x.q.map(pgQt).join('')}</div></div>`;
const pgQs=()=>!PQ?'':`<details class="sec" id="pgq"><summary><h2>Exam Questions</h2></summary><p class="dim">Questions are 50 marks each, set in Chinese for a 250 to 350 character answer. The English lines are my own renderings, not Pearson's wording. The question codes (P1, X1 and so on) match the tags in the Quotations list.</p><h3>Past Questions</h3><p class="dim">Question 2 in Section B, 2021 to 2025. Earlier series were not available to check.</p>${PQ.past.map(pgQCard).join('')}<h3>Predicted Questions</h3><p class="dim">Ten likely titles, built from the themes in the specification and the past questions. These are predictions, not leaked papers.</p>${PQ.pred.map(pgQCard).join('')}</details>`;
routes.pigeon=()=>work(PIGEON,'pigeon',pgQs()+pgHTML());
routes.irp=()=>'<h1>Independent Research Project</h1><p class="dim">Task 2 of the speaking exam: present your research question and two sources, then discuss.</p>'+IRP_BLOCKS.map(([t,l])=>`<section><h3>${t}</h3>${l.map(x=>ZH.test(x)&&!/[a-z]/i.test(x)?zhp(x):`<p lang="${ZH.test(x)?'zh-Hans':'en'}">${esc(x)}</p>`).join('')}</section>`).join('')+`<section><h3>Starter Topics</h3><p class="dim">Cultural questions to research when you are choosing a topic.</p>${SN.research.map(r=>`<h4>${esc(r.title)}</h4><ul>${r.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</section>`+note('w:irp','Your research question and notes');
let CL=0;
/* Slow listening: many Chinese voices (notably Google's network voices in Chrome) ignore `rate`, so prefer an on-device voice, which honours it, and for Slow also speak clause by clause with short gaps. */
function zhVoice(){const v=speechSynthesis.getVoices().filter(x=>/^zh/i.test(x.lang)||/chinese|mandarin|中文|普通话/i.test(x.name));return v.find(x=>x.localService&&/zh[-_]CN/i.test(x.lang))||v.find(x=>x.localService)||v.find(x=>/zh[-_]CN/i.test(x.lang))||v[0]||null}
if(window.speechSynthesis)speechSynthesis.onvoiceschanged=()=>{};
let AU=null;
/* Real recordings (audio/*.mp3, fetched only when played). Pressing the playing clip again stops it. Slow uses a gentler playback speed. */
function playAudio(src){window.speechSynthesis?.cancel();if(AU&&!AU.paused&&AU.dataset.src===src){AU.pause();return}AU?.pause();AU=new Audio(src);AU.dataset.src=src;AU.playbackRate=S.slow?.75:1;AU.play().catch(()=>toast('Could not play the recording. Check your signal and try again.'))}
function say(t){AU?.pause();if(!window.speechSynthesis)return toast('Audio is not supported in this browser');speechSynthesis.cancel();const v=zhVoice(),parts=S.slow?(String(t).match(/[^，。！？；、,.!?;\n]+[，。！？；、,.!?;]?/g)||[t]):[t];parts.forEach(x=>{const u=new SpeechSynthesisUtterance(x.trim());u.lang='zh-CN';if(v)u.voice=v;u.rate=S.slow?.5:.85;speechSynthesis.speak(u)});toast('Playing. No sound? Your device may lack a Chinese voice.')}
const spd=()=>`<span class="seg" role="group" aria-label="Playback speed"><button class="btn small ${S.slow?'':'on'}" data-spd="0">Normal</button><button class="btn small ${S.slow?'on':''}" data-spd="1">Slow</button></span>`;
FM.cb['l-th']=FM.cb['l-lv']=()=>{const r=$('#lres');if(r){r.innerHTML=lisBody();tcPass(r)}};
const LCL=()=>D.lis.clips;
const lisBody=()=>{const L=D.lis,th=fmSet('l-th'),lv=fmSet('l-lv'),sel=L.clips.filter(c=>(!th.size||th.has(String(c.theme)))&&(!lv.size||lv.has(String(c.level)))),topics=[];L.themes.forEach(t=>t.topics.forEach(p=>topics.push([t,p])));
return `<p class="dim">${sel.length} clips shown.</p>`+topics.map(([t,p])=>{const cs=sel.filter(c=>c.topic===p.id);return cs.length?`<h2 style="color:${COL[t.id-1]}">${esc(p.en)}</h2>`+cs.map((c,i)=>`<section><button class="btn" ${c.audio?`data-aud="${esc(c.audio)}"`:`data-say="c:${c.id}"`}>${ic('listening')} Play ${c.title?esc(c.title):'Clip '+(i+1)}</button> <span class="tag">${c.level===4?'A-Level Passage':'Level '+c.level}</span> ${c.audio?'<span class="tag">Real Recording</span>':`${c.skill?`<span class="tag">${esc(c.skill)}</span>`:''}`}${c.qa?c.qa.map(([q])=>`<p>${esc(q)}</p>`).join(''):`<p>${esc(c.question)}</p>`}<details><summary>Answer and transcript</summary>${c.qa?c.qa.map(([q,a],j)=>`<p><b>${j+1}.</b> ${esc(a)}</p>`).join(''):`<p>${esc(c.answer)}</p>`}${String(c.transcript).split('\n').map(zhp).join('')}</details></section>`).join(''):''}).join('')+'<p><a class="btn" href="#paper1">Timed Paper 1 mini-set</a></p>'};
routes.listening=()=>{if(!D.lis){lazy('lis',getPack('listening',D.lisH),d=>D.lis=d);return '<h1>Listening</h1>'+loadingHTML('lis')}const L=D.lis;
return `<h1>Listening</h1><p class="dim">${L.clips.length} clips. Press play, answer the English questions, then reveal the answers and transcript. A-Level Passages are longer; those tagged Real Recording play a recorded speaker, and everything else uses your device's Chinese voice.</p>
<div class="fmrow">${fmHTML('l-th','Theme',L.themes.map(t=>[t.id,'Theme '+t.id,COL[t.id-1]]),{tint:1})}${fmHTML('l-lv','Level',[[1,'Level 1'],[2,'Level 2'],[3,'Level 3'],[4,'A-Level Passage']])}${spd()}</div><div id="lres">${lisBody()}</div>`};
routes.paper1=()=>`<h1>Timed Paper 1 mini-set</h1><p class="dim">A short practice set, not a full paper.</p><button class="btn red" data-act="timer">Start 10 minutes</button> <b id="clock">10:00</b>
<section><h3>Listening</h3><button class="btn" data-say="L">${ic('listening')} Play audio</button> ${spd()}${LISTEN_Q.map(([q,a])=>`<p>${q}</p><textarea rows="2"></textarea><details><summary>Answer</summary>${a}</details>`).join('')}<details><summary>Transcript</summary>${zhp(LISTEN)}</details></section>
<section><h3>Reading</h3>${zhp(READ_TEXT)}${READ_Q.map(([q,a])=>`<p>${q}</p><textarea rows="2"></textarea><details><summary>Answer</summary>${a}</details>`).join('')}</section>${trBlock('zh','Translation into English')}`;

/* ---------- account: profile, dashboard, bank, bookmarks, notes, history, settings ---------- */
const initials=n=>(n||'?').trim().slice(0,2).toUpperCase();
const avatarHTML=(m,sz=64)=>m?.avatar?`<img class="av" width="${sz}" height="${sz}" src="${m.avatar}" alt="Your profile picture">`:`<span class="av" style="width:${sz}px;height:${sz}px">${esc(initials(m?.username||m?.name))}</span>`;
const nextAt=t=>t&&t>Date.now()?new Date(t).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'';
function profileHTML(){if(!CFG)return '<section><b>Profile</b><p class="dim">Checking sign-in…</p></section>';
if(!CFG.configured)return '<section><b>Guest mode</b><p class="dim">Sign-in is not configured on this site yet, so nothing is synced. Everything works and is saved in this browser only. Use Back up in the vocabulary bank to keep a copy.</p></section>';
if(!ME)return '<section class="signin"><b>Sign in to sync</b><div id="gbtn"></div></section>';
const un=nextAt(ME.usernameNext),av=nextAt(ME.avatarNext);
const unBtn=un?`<button class="btn small" disabled>Change Username</button> <span class="lock" tabindex="0" role="img" aria-label="Username locked. You can change it again after ${un}" data-tip="You can change your username again after ${un}">${ic('lock')}</span>`:UNE?'':'<button class="btn small" data-act="unedit">Change Username</button>';
return `<section class="prof"><div class="pf-top"><div class="pf-who">${avatarHTML(ME)}<div><b>${esc(ME.username||'Choose a username')}</b><br><small>${SYNC.msg||'Signed in'}</small></div></div>
<div class="pf-acts"><div>${unBtn}</div><label class="btn small ${av?'dim':''}">Change picture <input type="file" id="avf" accept="image/*" hidden ${av?'disabled':''}></label></div></div>
${!un&&UNE?`<p><label>Username <input id="un" value="${esc(ME.username||'')}" maxlength="20" autocomplete="off"></label> <button class="btn small red" data-act="saveun">Save username</button> <button class="btn small" data-act="uncancel">Cancel</button></p>`:''}
<p><small id="unmsg">${un?'You can change your username again after '+un+'.':'Username: 3 to 20 letters, numbers or underscores, once every 24 hours.'}</small><br><small>${av?'You can change your picture again after '+av+'.':'Picture: cropped to a small square, once every 24 hours.'}</small></p>
<div id="avedit" hidden><canvas id="avc" width="160" height="160" class="avc"></canvas><br><label>Zoom <input type="range" id="avz" min="1" max="3" step=".05" value="1"></label> <label>Left/right <input type="range" id="avx" min="-50" max="50" value="0"></label> <label>Up/down <input type="range" id="avy" min="-50" max="50" value="0"></label><br><button class="btn small red" data-act="avsave">Use this picture</button> <button class="btn small" data-act="avcancel">Cancel</button></div>
<div class="pf-foot"><button class="btn small" data-act="syncnow">Sync now</button> <button class="btn small redglass" data-act="logout">Sign out</button></div></section>`}
/* Browser extension. STORE_URL: paste the Chrome Web Store link here once it is approved; until then the button downloads the zip. */
const STORE_URL='';
const extHTML=()=>`<section><b>Browser Extension</b><p class="dim">Highlight Chinese on any website to translate it, swap it or add it to your bank. For Chrome and Edge on a computer.</p>${STORE_URL?`<a class="next-liquid start getext" href="${STORE_URL}" target="_blank" rel="noopener"><b class="gl"></b><span>Install Extension</span></a>`:`<a class="next-liquid start getext" href="hanzi-extension.zip" download><b class="gl"></b><span>Install Extension</span></a><details><summary>How to install</summary><ol><li>Unzip the downloaded file into a folder you will keep.</li><li>Open <code>chrome://extensions</code> (or <code>edge://extensions</code>).</li><li>Turn on Developer mode.</li><li>Choose Load unpacked and pick that folder.</li></ol></details>`}</section>`;
const bar=(n,t,c)=>`<div class="bar" style="--c:${c}"><i style="width:${t?Math.round(100*n/t):0}%"></i></div>`;
function dashHTML(){
const st=[1,2,3,4].map(n=>{const l=ST.filter(x=>x.edx===n),r=l.filter(x=>S.read.includes(x.id)).length;return `<div class="dr"><span>Theme ${n} articles</span><b>${r} of ${l.length}</b>${bar(r,l.length,COL[n-1])}</div>`}).join('');
const sp=[1,2,3,4].map(n=>{const l=SPK.qs.filter(q=>q.th===n),d=l.filter(q=>S.marks.includes('q:'+q.id)||(S.notes['q:'+q.id]||'').trim()).length;return `<div class="dr"><span>Theme ${n} speaking questions worked on</span><b>${d} of ${l.length}</b>${bar(d,l.length,COL[n-1])}</div>`}).join('');
const lv=[[1,2],[3,4],[5,6]].map(([a,b])=>`HSK ${a}–${b}: ${S.vocab.filter(v=>v.lv>=a&&v.lv<=b).length}`).concat('other: '+S.vocab.filter(v=>!v.lv||v.lv>6).length).join(' · ');
return `<h2>Your progress</h2><section class="stats"><span><b>${S.read.length}</b> of ${ST.length} articles read</span><span><b>${S.vocab.length}</b> words in your bank</span><span><b>${S.marks.length}</b> bookmarks</span></section><section>${st}</section><section>${sp}</section><section><b>Vocabulary by level</b><p class="dim">${lv}</p></section>`}
const noteLink=k=>{const[t,id]=[k.split(':')[0],k.slice(k.indexOf(':')+1)];if(t==='q'){const q=SPK.qs.find(x=>x.id===id);return q?[`#speaking/${q.th}/${q.id}`,'Speaking '+q.id]:null}if(t==='s'){const s=ST.find(x=>x.id==id);return s?['#articles/'+s.id,s.en]:null}if(t==='w')return [{pigeon:'#pigeon',bicycle:'#bicycle',irp:'#irp'}[id]||'#setworks','Notes: '+id];if(t==='e')return ['#setworks','Essay draft'];if(t==='tr')return ['#translate','Translation'];return null};
const ankiHTML=()=>`<h2>Anki</h2><section><b>Option 1: Push Cards Straight Into Anki (Best)</b><p class="dim">Uses the free AnkiConnect add-on, so new words arrive in Anki with one click and nothing is imported by hand. Anki must be open on the same computer. It works in Chrome, Edge and Firefox (not Safari).</p><ol><li>In Anki: Tools, Add-ons, Get Add-ons, paste the code <b>2055492159</b>, then restart Anki.</li><li>Tools, Add-ons, select AnkiConnect, Config. Add this site to <code>webCorsOriginList</code>:<br><code>"${location.origin}"</code><br>so it reads <code>"webCorsOriginList": ["http://localhost", "${location.origin}"]</code>. Save and restart Anki.</li><li>Keep Anki open and press the button below.</li></ol><button class="btn red" data-act="ankipush">Send ${S.vocab.length} Words to Anki</button> <button class="btn small" data-act="ankitest">Test Connection</button><p id="ankimsg" class="dim" role="status">Words already in Anki are skipped, so you can press this as often as you like. Cards go to the deck “HA-NZI”, note type “HA-NZI Vocab” (Chinese to English and English to Chinese).</p></section>
<section><b>Option 2: CSV File</b><p class="dim">If Anki is on another device, download a CSV from the <a href="#account/bank">Vocabulary Bank</a> and use File, Import in Anki. Tick words there to export only some. In Anki set the field separator to comma and allow HTML off.</p></section>`;
const ACC={
overview:()=>profileHTML()+extHTML()+dashHTML(),
bank:()=>bankHTML(),
cards:()=>cardsHTML()+ankiHTML(),
bookmarks:()=>{const items=S.marks.map(k=>{const[t,id]=k.split(':');if(t==='q'){const q=SPK.qs.find(x=>x.id===id);return q?`<section><a href="#speaking/${q.th}/${q.id}"><b>${q.id}</b> <span lang="zh-Hans">${esc(q.zh)}</span></a><br><small>${esc(q.en)}</small></section>`:''}const s=ST.find(x=>x.id==id);return s?`<section><a href="#articles/${s.id}"><b>${esc(s.en)}</b> <span lang="zh-Hans" class="dim">${esc(s.title)}</span></a></section>`:''}).join('');
const ps=S.passages.map((p,i)=>[p,i]).sort((a,b)=>!!b[0].hard-!!a[0].hard);
return `<h2>Bookmarks</h2>${items||'<p>Tap ☆ next to a question or article to keep it here.</p>'}<h2>Favourite passages</h2>${ps.map(([p,i])=>`<section><p lang="zh-Hans">${esc(p.t)}</p><small>${esc(p.ctx||'')}</small> <button class="btn small ${p.hard?'on':''}" data-act="hard" data-i="${i}">${p.hard?'Difficult ✓':'Mark as difficult'}</button> <button class="btn small" data-delp="${i}">Remove</button></section>`).join('')||'<p>Highlight Chinese and choose Save passage.</p>'}`},
notes:()=>{const l=Object.entries(S.notes).filter(([k,v])=>v&&v.trim());return `<h2>Your notes</h2>`+(l.map(([k,v])=>{const lk=noteLink(k);return `<section>${lk?`<a href="${lk[0]}"><b>${esc(lk[1])}</b></a>`:`<small>${esc(k)}</small>`}<p>${esc(v.slice(0,300))}${v.length>300?'…':''}</p></section>`}).join('')||'<p>Notes you write on questions, articles and set works appear here. Vocabulary notes are in the bank.</p>')},
recent:()=>{const l=Object.values(S.hist).sort((a,b)=>b.at-a.at).slice(0,HIST_MAX);return `<h2>History</h2><p class="dim">Your last ${HIST_MAX} learning pages, newest first. ${ME?'Synced to your account.':'Saved in this browser; sign in to sync it across devices.'}</p>`+(l.length?`<div class="rows">${l.map(h=>`<a class="row" href="${esc(h.u)}"><span class="rt"><b>${esc(h.t)}</b></span><span class="meta">${h.k==='article'?'Article':'Lesson'} · ${ago(h.at)}</span></a>`).join('')}</div><p><button class="btn" data-act="histclear">Clear history</button></p>`:'<p>Pages you study will be listed here.</p>')},
settings:()=>`<h2>Settings</h2>${tools()}<section><b>Theme</b><p class="dim">Dark only for now.</p><b>Character style</b><p class="dim">Simplified only for now.</p></section><section><b>Your data</b><p class="dim">Everything is stored in this browser${ME?' and synced to your account':''}. Back up and restore in the vocabulary bank.</p><button class="btn" data-act="reset">Clear all my data on this device</button></section>`};
const ATABS=[['overview','Overview'],['bank','Vocabulary Bank'],['cards','Flashcards'],['bookmarks','Bookmarks'],['notes','Notes'],['recent','History'],['settings','Settings']];
routes.account=(t='overview')=>{if(t==='anki')t='cards';if(!ACC[t])t='overview';return `<h1>Account</h1><div class="tools tabs">${ATABS.map(([k,l])=>`<a class="btn small ${k===t?'on':''}" href="#account/${k}">${l}</a>`).join('')}</div>`+ACC[t]()};
/* ---- header / tab bar profile icon: custom picture, else Google picture, else first letter; generic icon when signed out ---- */
function renderAcct(){const src=ME&&(ME.avatar||S.gpic),ini=esc(((ME?.name||ME?.username||'?').trim()[0]||'?').toUpperCase());
$$('.acct').forEach(a=>{a.innerHTML=!ME?ic('account'):src?`<img class="pf" src="${esc(src)}" alt="" referrerpolicy="no-referrer" width="38" height="38">`:`<span class="pl">${ini}</span>`;a.setAttribute('aria-label',ME?'Account for '+(ME.username||ME.name||'you'):'Account')})}
document.addEventListener('error',e=>{if(e.target.matches?.('img.pf'))e.target.closest('.acct').innerHTML=ic('account')},true);
const jwtPic=c=>{try{const b=c.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(decodeURIComponent(escape(atob(b)))).picture||''}catch{return ''}};
/* ---- cloud sync (Cloudflare Pages Functions + D1). Optional: guests keep everything locally. ---- */
let ME=null,CFG=null,syncT,syncing=false;const SYNC={msg:''};
const ankiCall=async(action,params={})=>{const r=await fetch('http://127.0.0.1:8765',{method:'POST',body:JSON.stringify({action,version:6,params})}),j=await r.json();if(j.error)throw new Error(j.error);return j.result};
const ankiMsg=t=>{const m=$('#ankimsg');if(m)m.textContent=t};
const ankiFail=e=>ankiMsg(e instanceof TypeError?'Could not reach Anki. Check that Anki is open, AnkiConnect is installed, and this site is in its webCorsOriginList (see the steps above).':'Anki said: '+e.message);
async function ankiSetup(){const ms=await ankiCall('modelNames');if(!ms.includes('HA-NZI Vocab'))await ankiCall('createModel',{modelName:'HA-NZI Vocab',inOrderFields:['Chinese','Pinyin','English'],css:'.card{font-family:system-ui,sans-serif;font-size:24px;text-align:center}.py{font-size:16px;color:#888}',cardTemplates:[{Name:'Chinese to English',Front:'{{Chinese}}',Back:'{{FrontSide}}<hr id=answer><div class=py>{{Pinyin}}</div>{{English}}'},{Name:'English to Chinese',Front:'{{English}}',Back:'{{FrontSide}}<hr id=answer>{{Chinese}}<div class=py>{{Pinyin}}</div>'}]});await ankiCall('createDeck',{deck:'HA-NZI'})}
async function ankiPush(){if(!S.vocab.length)return ankiMsg('Your bank is empty.');ankiMsg('Connecting to Anki…');try{await ankiSetup();const notes=S.vocab.map(v=>({deckName:'HA-NZI',modelName:'HA-NZI Vocab',fields:{Chinese:v.c,Pinyin:v.p||pinyinOf(v.c),English:v.e||''},options:{allowDuplicate:false},tags:['hanzi']})),res=await ankiCall('addNotes',{notes}),added=res.filter(Boolean).length;ankiMsg(added+' new word'+(added===1?'':'s')+' sent to Anki, '+(res.length-added)+' already there.')}catch(e){ankiFail(e)}}
async function api(path,body){const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin'});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Request failed'),{status:r.status});return j}
async function initAuth(){try{CFG=await api('config');if(CFG.configured){ME=(await api('me')).me;if(ME)queueSync(400)}}catch{CFG={configured:false}}renderAcct();if(location.hash.startsWith('#account'))route()}
function queueSync(ms=8000){if(!ME)return;clearTimeout(syncT);syncT=setTimeout(doSync,ms)}
function records(){const o=[];S.vocab.forEach(v=>o.push(['v:'+v.c,v]));Object.entries(S.banks).forEach(([k,v])=>o.push(['k:'+k,v]));Object.entries(S.notes).forEach(([k,v])=>o.push(['n:'+k,v]));S.marks.forEach(k=>o.push(['m:'+k,true]));S.passages.forEach(p=>o.push(['p:'+ph(p),p]));S.read.forEach(i=>o.push(['r:'+i,true]));Object.entries(S.time).forEach(([i,t])=>o.push(['t:'+i,t]));Object.entries(S.swaps).forEach(([k,v])=>o.push(['w:'+k,v]));Object.entries(S.srs).forEach(([k,v])=>o.push(['c:'+k,v]));Object.entries(S.exd).forEach(([k,v])=>o.push(['x:'+k,v]));Object.entries(S.hist).forEach(([k,v])=>o.push(['h:'+k,v]));Object.keys(S.exw).forEach(k=>o.push(['y:'+k,true]));o.push(['s:py',S.py],['s:en',S.en],['s:slow',!!S.slow],['s:ankiMode',S.ankiMode]);if(S.gpic)o.push(['s:gpic',S.gpic]);
return o.map(([k,d])=>({k,d,u:S.ts[k]||1})).concat(Object.entries(S.del).map(([k,u])=>({k,d:null,u,x:1})))}
function applyRec(r){const k=r.k,t=k[0],id=k.slice(2);if(r.u<=Math.max(S.ts[k]||0,S.del[k]||0))return false;const del=!!r.x;
if(t==='v'){S.vocab=S.vocab.filter(v=>v.c!==id);if(!del)S.vocab.push(r.d)}else if(t==='n'){if(del)delete S.notes[id];else S.notes[id]=r.d}else if(t==='m'){S.marks=S.marks.filter(x=>x!==id);if(!del)S.marks.push(id)}else if(t==='p'){S.passages=S.passages.filter(p=>ph(p)!==id);if(!del)S.passages.push(r.d)}else if(t==='r'){S.read=S.read.filter(x=>String(x)!==id);if(!del)S.read.push(+id)}else if(t==='t'){S.time[id]=Math.max(S.time[id]||0,r.d||0)}else if(t==='w'){if(del)delete S.swaps[id];else S.swaps[id]=r.d;$$(`[data-sp="${id}"]`).length&&redrawPara(id)}else if(t==='c'){if(del)delete S.srs[id];else S.srs[id]=r.d}else if(t==='x'){if(del)delete S.exd[id];else S.exd[id]=r.d}else if(t==='y'){if(del)delete S.exw[id];else S.exw[id]=1}else if(t==='h'){if(del)delete S.hist[id];else S.hist[id]=r.d}else if(t==='k'){if(del)delete S.banks[id];else S.banks[id]=r.d}else if(t==='s'){S[id]=id==='gpic'?String(r.d||''):id==='ankiMode'?(r.d==='zh'?'zh':'en'):!!r.d}else return false;
if(del){S.del[k]=r.u;delete S.ts[k]}else{S.ts[k]=r.u;delete S.del[k]}return true}
async function doSync(){if(!ME||syncing||!navigator.onLine)return;syncing=true;let changed=0;try{const start=Date.now(),items=records().filter(r=>r.u>S.sentAt);let since=S.syncAt,res;
for(let i=0;i===0||i<items.length;i+=200){res=await api('sync',{since,items:items.slice(i,i+200)});res.items.forEach(r=>{if(applyRec(r))changed++})}
S.syncAt=res.now;S.sentAt=start;persist();SYNC.msg='Synced '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}catch(e){SYNC.msg=e.status===401?'Signed out':'Could not sync. Will retry.';if(e.status===401)ME=null}
syncing=false;renderAcct();if(location.hash.startsWith('#account')&&!document.activeElement?.closest('input,textarea,select'))route()}
addEventListener('online',()=>queueSync(500));setInterval(()=>queueSync(100),120000);
function accountInit(){if(CFG?.configured&&!ME&&$('#gbtn')){const go=()=>{google.accounts.id.initialize({client_id:CFG.clientId,callback:async r=>{try{ME=(await api('auth/google',{credential:r.credential})).me;const pic=jwtPic(r.credential);if(pic){S.gpic=pic;touch('s:gpic');persist()}renderAcct();toast('Signed in');await doSync();route()}catch(e){toast(e.message)}}});google.accounts.id.renderButton($('#gbtn'),{theme:'filled_black',shape:'pill',size:'large',text:'signin_with',logo_alignment:'left'})};if(window.google?.accounts)go();else{const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=go;document.head.append(sc)}}}
/* ---- avatar: crop and resize to a small WebP in the browser ---- */
let AV=null;
function drawAv(c=$('#avc'),size=160){const g=c.getContext('2d'),{img,z,x,y}=AV,sc=Math.max(size/img.width,size/img.height)*z;g.fillStyle='#202020';g.fillRect(0,0,size,size);g.drawImage(img,(size-img.width*sc)/2+x*size/100,(size-img.height*sc)/2+y*size/100,img.width*sc,img.height*sc)}
async function saveAv(){const c=document.createElement('canvas');c.width=c.height=128;drawAv(c,128);let q=.85,b;do{b=await new Promise(r=>c.toBlob(r,'image/webp',q));q-=.1}while(b&&b.size>55000&&q>.2);if(!b||b.type!=='image/webp')return toast('This browser cannot make WebP pictures');
const url=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});try{ME=(await api('profile',{avatar:url})).me;toast('Picture updated');route()}catch(e){toast(e.message)}}
let unT;
routes.resources=()=>'<h1>Resources and credits</h1><p class="dim">Official Pearson Edexcel documents for A level Chinese (9CN0).</p>'+RESOURCES.map(([u,t])=>`<section><a href="${u}" target="_blank" rel="noopener">${esc(t)} ↗</a></section>`).join('')+'<h2>Credits</h2><section><p><b>CC-CEDICT</b> supplies the full dictionary used by Translate and Swap. It is published by MDBG and maintained by its community, under the <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">Creative Commons Attribution-ShareAlike 4.0</a> licence. The files in <code>dict/</code> are adapted from it (pinyin converted to tone marks, long entries shortened) and are shared under the same licence.</p><p><b>HSK word lists</b> come from the open-source complete-hsk-vocabulary project. HSK levels show the easier of the 2.0 and 3.0 lists. The licence of that data has not been checked yet.</p><p><b>Swap suggestions</b> are generated by matching English meanings. They are suggestions only, not a guarantee of correct grammar or nuance. The curated swaps are written by hand.</p></section>';
/* ---------- search ---------- */
let SX=null;   // article text for search, fetched on the first search
const storyText=s=>s.body?s.body.map(b=>b[1]).join(''):SX?.[s.id]||'';
function search(q){q=q.trim();if(!q)return route();const L=q.toLowerCase(),out=[];
const sec=(t,items)=>items.length?`<h2>${t} (${items.length})</h2>`+items.join(''):'';
const sp=SPK.qs.filter(x=>(x.zh+x.py+x.en+x.logic).toLowerCase().includes(L)).slice(0,15).map(x=>`<section><a href="#speaking/${x.th}/${x.id}"><b>${x.id}</b> <span lang="zh-Hans">${esc(x.zh)}</span></a><br><small>${esc(x.en)}</small></section>`);
const stt=ST.filter(s=>(s.en+s.title+storyText(s)).toLowerCase().includes(L)).slice(0,10).map(s=>{const t=storyText(s);const i=t.toLowerCase().indexOf(L);return `<section><a href="#articles/${s.id}"><b>${esc(s.en)}</b> <span lang="zh-Hans" class="dim">${esc(s.title)}</span></a>${i>=0?`<br><small lang="zh-Hans">…${esc(t.slice(Math.max(0,i-18),i+30))}…</small>`:''}</section>`});
let dict=[];if(ZH.test(q)){dict=Object.keys(DICT).filter(w=>w.startsWith(q)).slice(0,8)}else{dict=Object.keys(DICT).filter(w=>DICT[w][0].replace(/\s/g,'')===L.replace(/\s/g,'')||DICT[w][1].toLowerCase().includes(L)).slice(0,8)}
const dc=dict.map(w=>`<section><span lang="zh-Hans" style="font-size:1.2rem">${w}</span> <span class="py">${esc(DICT[w][0])}</span> <span class="gl">${esc(DICT[w][1])}</span> ${lvTag(DICT[w][2])} <button class="btn small" data-addt="${w}|Search">+ Bank</button></section>`);
const vb=S.vocab.filter(v=>(v.c+v.p+v.e+v.x).toLowerCase().includes(L)).map(v=>`<section><span lang="zh-Hans">${esc(v.c)}</span> ${esc(v.p)} ${esc(v.e)}</section>`);
const nt=Object.entries(S.notes).filter(([k,v])=>v.toLowerCase().includes(L)).map(([k,v])=>`<section><small>${esc(k)}</small><br>${esc(v.slice(0,160))}</section>`);
const gr=D.gram.filter(g=>hit(g,L)).slice(0,15).map(g=>`<section><a href="#grammar" lang="zh-Hans">${esc(g.pattern)}</a> ${lvlTag(g.level,GL(g.level))} <span class="dim">${esc(g.meaning)}</span></section>`).concat(D.idioms.filter(i=>hit(i,L)).slice(0,10).map(i=>`<section><a href="#idioms" lang="zh-Hans">${esc(i.idiom)}</a> ${lvlTag(i.level,esc(i.list))} <span class="dim">${esc(i.meaning)}</span></section>`));
const need=!SX&&ST.some(s=>!s.body);
/* a failure only rewrites the note (re-running the search here would retry for ever); the next search tries again */
if(need)getPack('search',D.searchH).then(d=>{SX=d;if($('#sxn')&&$$('#q,#mq').some(i=>i.value.trim()===q))search(q)},()=>{const n=$('#sxn');if(n)n.textContent='Article text could not be loaded, so only article titles are searched.'});
main.innerHTML=`<h1>Results for “${esc(q)}”</h1>`+(need?'<p class="dim" id="sxn" role="status">Searching article text…</p>':'')+(sec('Speaking questions',sp)+sec('Articles',stt)+sec('Dictionary',dc)+sec('My vocabulary',vb)+sec('My notes',nt)+sec('Grammar and Idioms',gr)||'<p>No matches. Try fewer words, or search in pinyin or English.</p>')}
/* ---------- router ---------- */
const PARENT={exercises:'practice',exercise:'exercises',pigeon:'setworks',bicycle:'setworks',irp:'speaking',infinite:'articles',grammar:'practice',idioms:'practice',phrases:'practice',topicnotes:'practice',setnotes:'practice',exercises:'practice',translate:'practice',listening:'practice',paper1:'practice',resources:'account'};
const NAMES={exercises:'Exercises',home:'Home',speaking:'Speaking',setworks:'Set Works',articles:'Articles',practice:'Practice',account:'Account',search:'Search'};
/* Re-rendering the page you are already on (a filter, a delete, a tick) keeps your scroll position; going to another page starts at the top. */
let ROUTED='';const NOKEEP=/^#?\/?(exercises|infinite)(\/|$)/;
function route(){const KEEPY=ROUTED===location.hash&&!NOKEEP.test(location.hash)?scrollY:null;ROUTED=location.hash;$('#selbar')?.remove();SELP=0;SELB.clear();const h0=location.hash.replace(/^#\/?/,'');if(/^stories(\/|$)/.test(h0)){location.replace('#articles'+h0.slice(7));return}if(h0==='essays'){location.replace('#setworks');return}if(h0==='reference'||h0==='words'){location.replace('#practice');return}closePop();clearInterval(timer);const h=location.hash.replace(/^#\/?/,'')||'home',[r,...a]=h.split('/');$$('#q,#mq').forEach(i=>i.value='');const fn=routes[r]||routes.home;const rootOf=k=>{while(PARENT[k])k=PARENT[k];return k};const top=(PARENT[r]&&rootOf(r))||(r==='articles'&&a[0]?'articles':(r==='speaking'&&a[0]?'speaking':r));let crumb='';
if(PARENT[r]||a[0])crumb=`<nav class="crumb" aria-label="Breadcrumb"><a href="#${PARENT[r]||r}">${NAMES[PARENT[r]||r]}</a></nav>`;
const DECO={home:'汉',speaking:'说',setworks:'书',articles:'读',practice:'练',account:'我'},dz=r==='speaking'&&a[0]?['','家','文','网','改'][+a[0]]:DECO[top]||'汉';document.documentElement.classList.toggle('home',fn===routes.home);main.innerHTML=`<div class="deco" lang="zh-Hans" aria-hidden="true" style="--ac:${COL[(r==='speaking'&&+a[0]?+a[0]:(({home:1,speaking:1,setworks:3,articles:3,practice:2,account:1})[top]||1))-1]}">${dz}</div>`+crumb+fn(...a);
$$('.tab a,.ib[data-nav],.menu a').forEach(x=>x.classList.toggle('on',x.dataset.nav===(NAMES[top]?top:'home')));$('#mb,#mb2')&&$$('#mb,#mb2').forEach(b=>b.classList.toggle('on',!!$('.menu a.on')));closeMenu();
if(r==='account')accountInit();if(r==='grammar'&&a[0]){const e=document.getElementById('g-'+a[0]);if(e){e.classList.add('flash');setTimeout(()=>e.scrollIntoView({block:'center'}),60)}}
if(r==='speaking'&&a[1]){const d=document.getElementById('q-'+a[1]);if(d){d.open=true;setTimeout(()=>d.scrollIntoView({block:'start'}),50)}}else if(KEEPY!==null)scrollTo(0,KEEPY);else scrollTo(0,0);
tcPass(main);placeGlow();recHist(r,a);document.body.classList.toggle('nopy',!S.py);document.body.classList.toggle('noen',!S.en)}
let timer;
/* ---------- selection popup ---------- */
let pop=null,cur=null,selT;
const COARSE=matchMedia('(pointer:coarse)'),MOVED={on:false,x:0,y:0};
let GB=[],lastPT='';
function goldBox(range){clearGold();if(!range)return;const sx=scrollX,sy=scrollY;GB=[...range.getClientRects()].filter(r=>r.width>1).map(r=>{const d=document.createElement('div');d.className='gbox';d.style.cssText=`left:${r.left+sx-2}px;top:${r.top+sy-1}px;width:${r.width+4}px;height:${r.height+2}px`;document.body.append(d);return d})}
let PICKED=null;const clearGold=()=>{GB.forEach(d=>d.remove());GB=[];PICKED?.classList.remove('picked');PICKED=null};
function closePop(keep){pop?.remove();pop=null;cur=null;clearGold();if(!keep)MOVED.on=false}
function sentenceOf(node,t){const el=(node.nodeType===3?node.parentElement:node).closest('p,li,h4,.zh,summary,td,textarea')||node.parentElement;const txt=el.textContent;const parts=txt.match(/[^。！？\n]+[。！？”]?/g)||[txt];return (parts.find(x=>x.includes(t))||txt).trim().slice(0,200)}
const ctxOf=n=>(n.nodeType===3?n.parentElement:n).closest('[data-ctx]')?.dataset.ctx||'';
const popRect=()=>{const a=cur?.range||cur?.el;if(!a||(cur.range&&!cur.range.startContainer.isConnected))return null;return a.getBoundingClientRect()};
/* The box is position:fixed. Default: below the selection, or above it when there is no room, never covering it, always inside the viewport. Once dragged it stays where the user put it. */
function placePop(){if(!pop)return;const W=document.documentElement.clientWidth,H=innerHeight,m=6;pop.style.maxHeight=(H-2*m)+'px';const w=pop.offsetWidth;let h=pop.offsetHeight,x,y;
if(MOVED.on){x=MOVED.x;y=MOVED.y}else{const r=popRect();if(!r){x=(W-w)/2;y=H-h-m}else{x=r.left;const sb=H-r.bottom-8-m,sa=r.top-8-m;
if(h<=sb)y=r.bottom+8;else if(h<=sa)y=r.top-h-8;else{const below=sb>=sa,sp=Math.max(sb,sa);if(sp>=180){pop.style.maxHeight=sp+'px';h=pop.offsetHeight;y=below?r.bottom+8:r.top-h-8}else{pop.style.maxHeight=Math.min(h,H*.55)+'px';h=pop.offsetHeight;y=below?H-h-m:m}}}}
x=Math.max(m,Math.min(x,W-w-m));y=Math.max(m,Math.min(y,H-h-m));if(MOVED.on){MOVED.x=x;MOVED.y=y}pop.style.left=x+'px';pop.style.top=y+'px'}
function openPop(text,rect,node,range,el,gold){closePop(true);if(gold&&range)goldBox(range);const chip=!!(node.nodeType===3?node.parentElement:node).closest('.chip,.kwb');cur={text,sent:chip?'':sentenceOf(node,text),ctx:ctxOf(node),range,el:range?null:el||node,tab:'tr'};pop=document.createElement('div');pop.className='pop';
pop.innerHTML=`<div class="grip" title="Drag to move" aria-label="Drag to move"><i></i></div><b lang="zh-Hans" style="font-size:1.15rem">${esc(text)}</b> <span class="py">${esc(pinyinOf(text))}</span><div class="row"><button class="btn small" data-p="sw" title="Swap for an easier word">Swap</button><button class="btn small red" data-p="add">Add to Bank</button><button class="btn small" data-p="save">Save</button><button class="btn small ext" data-p="ext" title="Add the next word to the phrase" aria-label="Add the next word">+</button></div><div class="res"></div>`;
document.body.append(pop);tcPass(pop);placePop();
pop.addEventListener('mousedown',e=>{if(!e.target.closest('input,textarea'))e.preventDefault()});
const g=$('.grip',pop);let dr=null;
g.addEventListener('pointerdown',e=>{e.preventDefault();g.setPointerCapture(e.pointerId);const b=pop.getBoundingClientRect();dr={dx:e.clientX-b.left,dy:e.clientY-b.top}});
g.addEventListener('pointermove',e=>{if(!dr)return;e.preventDefault();MOVED.on=true;MOVED.x=e.clientX-dr.dx;MOVED.y=e.clientY-dr.dy;placePop()});
const end=()=>{dr=null};g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
g.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});g.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
showTr();const c0=cur;needDict(text+c0.sent).then(()=>{if(cur!==c0||!pop)return;$('.py',pop).textContent=pinyinOf(text);c0.tab==='sw'?showSw():showTr();placePop()})}
let pRaf=0;const rePlace=()=>{if(!pop||pRaf)return;pRaf=requestAnimationFrame(()=>{pRaf=0;placePop()})};
addEventListener('scroll',rePlace,{passive:true});addEventListener('resize',rePlace);addEventListener('orientationchange',()=>setTimeout(rePlace,200));
const res=h=>{if(pop){$('.res',pop).innerHTML=h;tcPass(pop);placePop()}};
const relOf=w=>!!(SPK.gloss[w]||CORE_FLAT[w]);
const relTag=w=>relOf(w)?'<span class="tag rel">Edexcel theme word</span>':'';
function showTr(){cur.tab='tr';const ws=zhWords(cur.text);let list=ws;if(ws.length>8)list=ws.filter(w=>(E_(w)?.[2]||9)>=4).slice(0,10);
let h=(ws.length>8?'<small>Longer selection: showing the harder words.</small>':'')+list.map(w=>{const e=E_(w),more=CE[w]&&!DICT[w]&&CE[w].length>2?`<br><small>also ${esc(CE[w][2])}: ${esc(CE[w][3])}</small>`:'';return `<div class="w"><b lang="zh-Hans">${w}</b><span><span class="py">${esc(e?e[0]:'')}</span> ${e&&e[1]?esc(e[1]):'<span class="dim">not found in the dictionary</span>'} ${e?(e[2]?lvTag(e[2]):'<span class="tag">not in HSK</span>'):''} ${relTag(w)}${more}</span></div>`}).join('');
if(!CEOK)h+='<small>Full dictionary not available here: showing the built-in word list only.</small>';
if(ws.length>1&&cur.sent&&cur.sent!==cur.text)h+=`<p class="dim" style="margin:.5rem 0 .2rem">In this sentence:</p><p lang="zh-Hans">${esc(cur.sent).replace(esc(cur.text),m=>`<mark class="sel">${m}</mark>`)}</p>`;
h+=`<a class="gt" target="_blank" rel="noopener" href="https://translate.google.com/?sl=zh-CN&tl=en&text=${encodeURIComponent(cur.sent||cur.text)}">Translate the full sentence ↗</a>`;res(h)}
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
const repBtn=(w,a,py,en,l,rel)=>`<button class="btn small" lang="zh-Hans" data-rep="${w}|${a}">${a}</button><small> <span class="py">${esc(py)}</span> ${esc(en)} ${l?lvl(l):''}${rel?' · Edexcel theme':''}</small><br>`;
function showSw(){cur.tab='sw';const ws=zhWords(cur.text).filter(w=>E_(w)).slice(0,6);let h='';
for(const w of ws){const cu=SW[w],cd=candidates(w).filter(x=>!cu||!cu[0].includes(x.c)),l=E_(w)[2]||0;
h+=`<div class="w"><b lang="zh-Hans">${w}</b><span>${l?lvTag(l):'<span class="tag">not in HSK</span>'} ${relTag(w)}${cu?`<br><small>Curated: ${esc(cu[1])}</small><br>${cu[0].map(a=>{const d=E_(a);return repBtn(w,a,d?.[0]||'',(d?.[1]||'').split(';')[0],levelOf(a),relOf(a))}).join('')}`:''}${cd.length?`<br><small>Suggestions (matched by English meaning):</small><br>${cd.map(x=>repBtn(w,x.c,x.py,x.en,x.lv,x.rel)).join('')}`:''}${!cu&&!cd.length?'<br><small class="dim">No simpler alternative found.</small>':''}</span></div>`}
res((h||'<p class="dim">No words found to swap.</p>')+'<small>Suggestions are not guaranteed to fit the grammar or the nuance. Check before you swap.</small>')}
function doRep(w,a){const r=cur?.range;if(!r||r.startContainer!==r.endContainer||r.startContainer.nodeType!==3){toast('Select just the word in the text to swap it');return}
const n=r.startContainer,s=n.data.slice(r.startOffset,r.endOffset);if(!s.includes(w))return toast('Select the word itself to swap it');
const P=n.parentElement.closest('[data-sp]');if(!P){n.data=n.data.slice(0,r.startOffset)+s.replace(w,a)+n.data.slice(r.endOffset);closePop();getSelection().removeAllRanges();toast('Swapped to '+a);return}
if(n.parentElement!==P)return toast('That word is already swapped. Click the gold word to undo it first');
const key=P.dataset.sp,at=origOffset(P,n,r.startOffset)+s.indexOf(w);if(at<0)return toast('Could not place the swap');
(S.swaps[key]||=[]).push([at,w,a]);touch('w:'+key);save();redrawPara(key);closePop();getSelection().removeAllRanges();toast('Swapped to '+a+'. Click the gold word to undo')}
function undoSwap(el){const k=el.dataset.sw,i=k.lastIndexOf(':'),key=k.slice(0,i),at=+k.slice(i+1),l=(S.swaps[key]||[]).filter(x=>x[0]!==at);if(l.length){S.swaps[key]=l;touch('w:'+key)}else{delete S.swaps[key];tomb('w:'+key)}save();redrawPara(key);toast('Swap undone')}
const zhSel=()=>{const s=getSelection();if(!s||s.isCollapsed||!s.rangeCount)return null;const t=s.toString().trim();if(!ZH.test(t)||t.length>80||!main.contains(s.anchorNode)||s.anchorNode.parentElement?.closest('textarea,input,.pop'))return null;return{t,node:s.anchorNode,r:s.getRangeAt(0).cloneRange()}};
document.addEventListener('selectionchange',()=>{clearTimeout(selT);selT=setTimeout(()=>{const z=zhSel();if(!z)return;if(COARSE.matches)return;if(pop&&cur&&cur.text===z.t)return;openPop(z.t,z.r.getBoundingClientRect(),z.node,z.r)},500)});
/* Touch: the box opens only when the user taps a Chinese word, or taps inside the current selection. The selection is remembered at pointerdown because the tap itself may clear it. */
let tapAt=null;
const onZh=t=>!!t.closest('.q>summary .zh');
document.addEventListener('pointerdown',e=>{lastPT=e.pointerType;tapAt=e.pointerType==='touch'||onZh(e.target)?{x:e.clientX,y:e.clientY}:null},{passive:true});
function charAt(x,y){const cp=document.caretPositionFromPoint?document.caretPositionFromPoint(x,y):(()=>{const r=document.caretRangeFromPoint?.(x,y);return r&&{offsetNode:r.startContainer,offset:r.startOffset}})();if(!cp||cp.offsetNode.nodeType!==3||!main.contains(cp.offsetNode))return null;const n=cp.offsetNode,tx=n.data;
for(const o of [cp.offset,cp.offset-1,cp.offset+1]){if(o<0||o>=tx.length||!ZH.test(tx[o]))continue;const r=document.createRange();r.setStart(n,o);r.setEnd(n,o+1);const c=r.getBoundingClientRect();if(x>=c.left-3&&x<=c.right+3&&y>=c.top-4&&y<=c.bottom+4)return{n,o}}return null}
function wordAt(x,y){const c=charAt(x,y);if(!c)return null;const{n,o}=c,tx=n.data;let a=o,b=o+1;while(a>0&&ZH.test(tx[a-1]))a--;while(b<tx.length&&ZH.test(tx[b]))b++;let at=a;for(const w of seg(tx.slice(a,b))){if(o>=at&&o<at+w.length){const r=document.createRange();r.setStart(n,at);r.setEnd(n,at+w.length);return{w,r,n}}at+=w.length}return null}
/* Touch has no native text selection in the reading text (see style.css): a tap marks the phrase under the finger with a gold box and opens the toolbar. On speaking question headings a mouse click on the Chinese does the same, and never expands the question. */
document.addEventListener('pointerup',e=>{if(!tapAt)return;const dx=e.clientX-tapAt.x,dy=e.clientY-tapAt.y;tapAt=null;if(Math.hypot(dx,dy)>10)return;const t=e.target;
if(e.pointerType!=='touch'&&!onZh(t))return;
if(t.closest('.pop,.chip,[data-w],.fm,.dlg,.ps,.pgtr,.qt,.qten'))return;
if(!main.contains(t))return;
const hit=!t.closest('button,a,input,textarea,select,.swp')&&(!t.closest('summary')||onZh(t));
if(!hit){if(pop&&e.pointerType==='touch')closePop();return}
needDict(((t.closest('p,li,h4,td,.zh,summary')||t).textContent||'').slice(0,600)).then(()=>{const w=wordAt(e.clientX,e.clientY);if(w)openPop(w.w,w.r.getBoundingClientRect(),w.n,w.r,null,true);else if(pop)closePop()})});
function extendPhrase(){const r=cur?.range;if(!r||r.endContainer.nodeType!==3)return;const n=r.endContainer,off=r.endOffset,tx=n.data;if(!ZH.test(tx[off]||''))return toast('End of this passage');let b=off;while(b<tx.length&&ZH.test(tx[b]))b++;const w=seg(tx.slice(off,b))[0];r.setEnd(n,off+w.length);openPop(n.data.slice(r.startOffset,r.endOffset),r.getBoundingClientRect(),n,r,null,true)}
/* Words and passages queued by the HA*NZI browser extension (extension/site.js). Duplicates are skipped; nothing existing is changed. */
addEventListener('message',e=>{if(e.source!==window||e.origin!==location.origin||e.data?.hanziExt!=='add'||!Array.isArray(e.data.items))return;let n=0;
for(const it of e.data.items){if(it.kind==='word'){if(addWordQuiet(String(it.c||''),it.p,it.e,it.x,it.ctx))n++}else if(it.t&&!S.passages.some(p=>p.t===it.t&&p.ctx===it.ctx)){const ps={t:String(it.t),ctx:it.ctx};S.passages.push(ps);touch('p:'+ph(ps));n++}}
if(n){save();route();toast('Added '+n+' from the extension')}postMessage({hanziExt:'added',ids:e.data.items.map(x=>x.id)},location.origin)});
/* ---------- events ---------- */
document.addEventListener('click',e=>{const t=e.target,d=t.closest('[data-w],[data-p],[data-rep],[data-star],[data-set],[data-done],[data-del],[data-edit],[data-saveedit],[data-act],[data-addt],[data-addall],[data-addvocab],[data-aud],[data-f],[data-rate],[data-fth],[data-say],[data-tf],[data-lf],[data-delp],[data-jump],[data-inext],[data-gl],[data-il],[data-spd],[data-exmix],[data-exretry],[data-exact],[data-ox]');
if(pop&&lastPT!=='touch'&&!pop.contains(t)&&!t.closest('.chip')&&getSelection().isCollapsed)closePop();
if(onZh(t)&&charAt(e.clientX,e.clientY)){e.preventDefault();return}
const qt=t.closest('.qt');if(qt){const en=qt.parentNode.querySelector('.qten');en.hidden=!en.hidden;qt.classList.toggle('on',!en.hidden);return}
const ml=t.closest('a[href^="mailto:"]');if(ml){navigator.clipboard?.writeText(ml.getAttribute('href').slice(7)).then(()=>toast('Email address copied'),()=>{});return}
const ql=t.closest('[data-qwl]');if(ql){const q=ql.closest('.qtw').querySelector('.qt'),r=document.createRange();r.selectNodeContents(q);openPop(q.textContent,r.getBoundingClientRect(),q.firstChild,r);return}
const ps=t.closest('.ps');if(ps&&getSelection().isCollapsed){pgPick(ps);return}
if(t.closest('[data-pgx]')){$$('.ps.on').forEach(x=>x.classList.remove('on'));$('#pgtr')?.remove();PGB=-1;return}
const pw=t.closest('[data-pgw]');if(pw){const sp=$$(`.ps[data-b="${pw.dataset.pgw}"]`),r=document.createRange();r.setStartBefore(sp[0]);r.setEndAfter(sp[sp.length-1]);openPop(sp.map(x=>x.textContent).join(''),r.getBoundingClientRect(),sp[0].firstChild,r);return}
const sw=t.closest('.swp');if(sw&&getSelection().isCollapsed){undoSwap(sw);return}
if(!d)return;const D_=d.dataset;
if(D_.w){const r=d.getBoundingClientRect();openPop(D_.w,r,d,null);if(d.classList.contains('kwb')){d.classList.add('picked');PICKED=d}}
if(D_.p==='ext'){extendPhrase();return}if(D_.p==='sw'){if(cur.tab==='sw'){showTr();return}showSw();needDict(cur.text).then(()=>cur&&cur.tab==='sw'&&showSw())}
if(D_.p==='add'){if(addWord(cur.text,'','',cur.sent,cur.ctx))toast('Added “'+cur.text+'” to your bank','#account/bank')}
if(D_.p==='save'){const ps={t:cur.text,ctx:cur.ctx};S.passages.push(ps);touch('p:'+ph(ps));save();toast('Passage saved')}
if(D_.rep){const[w,a]=D_.rep.split('|');doRep(w,a)}
if(D_.star){e.preventDefault();const k=D_.star;S.marks=S.marks.includes(k)?S.marks.filter(x=>x!==k):[...S.marks,k];S.marks.includes(k)?touch('m:'+k):tomb('m:'+k);save();$$(`[data-star="${k}"]`).forEach(b=>b.textContent=S.marks.includes(k)?'★':'☆')}
if(D_.set){S[D_.set]=!S[D_.set];touch('s:'+D_.set);save();route()}
if(D_.done){const id=+D_.done;S.read=S.read.includes(id)?S.read.filter(x=>x!==id):[...S.read,id];S.read.includes(id)?touch('r:'+id):tomb('r:'+id);save();$$(`[data-done="${id}"]`).forEach(b=>{const on=S.read.includes(id);b.textContent=on?'Read ✓':'Mark as Read';b.classList.toggle('on',on)})}
if(D_.exmix){const k=D_.exmix,pool=exFilter(k).flatMap(x=>x.items);exStart(k,'mix',shuffle(pool).slice(0,10),'Random Mix');location.hash='exercise/'+k+'/mix';return}
if(D_.exretry){const k=D_.exretry;exStart(k,'retry',shuffle(exWrong(k)).slice(0,20).map(id=>EXI[id].it),'Retry Mistakes');location.hash='exercise/'+k+'/retry';return}
if(D_.exact&&EXS){const a=D_.exact;if(a==='check')exCheck();else if(a==='next')exNext();else if(a==='reset'){EXS.placed=[];exDraw()}else if(a==='again'){const st=exSets(EXS.kind).find(x=>x.id===EXS.id);const k=EXS.kind,id=EXS.id,ti=EXS.title;exStart(k,id,st?st.items.slice():EXS.items,ti);route()}else if(a==='retrythis'){const k=EXS.kind,w=EXS.log.filter(x=>!x.ok).map(x=>EXI[x.id].it);exStart(k,'retry',w,'Retry Mistakes');location.hash='exercise/'+k+'/retry';route()}return}
if(D_.ox&&EXS){const[from,i]=D_.ox.split(':');if(from==='bank')EXS.placed.push(+i);else EXS.placed=EXS.placed.filter(x=>x!==+i);exDraw();return}
if(D_.tf){const[k,v]=D_.tf.split(':');TF[k]=v;route();return}



if(D_.spd!==undefined){S.slow=D_.spd==='1';touch('s:slow');save();$$('[data-spd]').forEach(b=>b.classList.toggle('on',(b.dataset.spd==='1')===S.slow));return}
if(d.hasAttribute('data-inext')){infNext();route();return}
if(D_.act==='histclear'){Object.keys(S.hist).forEach(k=>tomb('h:'+k));S.hist={};save();route();return}
if(D_.act==='resetread'){S.read.forEach(i=>tomb('r:'+i));S.read=[];INF.shown=new Set();INF.cur=null;save();route();return}

if(D_.jump){const n=$('#'+D_.jump);if(n){if(n.tagName==='DETAILS')n.open=true;e.preventDefault();n.scrollIntoView({block:'start'})}}
if(D_.addt){const[c,src]=D_.addt.split('|');const g=SPK.gloss[c]||(CORE_FLAT[c]);const e1=g?[g[0],g[1]]:[DICT[c]?.[0],DICT[c]?.[1]?.split(';')[0]];if(addWord(c,e1[0],e1[1],'','Speaking '+src))toast('Added “'+c+'”','#account/bank')}
if(D_.aud!==undefined){playAudio(D_.aud);return}
if(D_.addvocab){const s=ST.find(x=>x.id==D_.addvocab);let n=0;(s?.vocab||[]).forEach(([c,p,e])=>{if(addWordQuiet(c,p,e,'','Article: '+s.en))n++});toast(n?n+' words added':'Already in your bank','#account/bank');return}
if(D_.addall){const q=SPK.qs.find(x=>x.id===D_.addall);let n=0;[...q.keys,...q.qw].forEach(c=>{const g=SPK.gloss[c];if(addWordQuiet(c,g?g[0]:DICT[c][0],g?g[1]:DICT[c][1].split(';')[0],'','Speaking '+q.id))n++});toast(n+' words added','#account/bank')}
if(D_.edit!==undefined){S.edit=+D_.edit;route()}
if(D_.saveedit!==undefined){const i=+D_.saveedit,old=S.vocab[i].c;$$('[data-ef]').forEach(x=>S.vocab[i][x.dataset.ef]=x.value);if(S.vocab[i].c!==old)tomb('v:'+old);touch('v:'+S.vocab[i].c);S.edit=-1;save();route()}
if(D_.del){const[v]=S.vocab.splice(+D_.del,1);tomb('v:'+v.c);if(S.srs[v.c]){delete S.srs[v.c];tomb('c:'+v.c)}save();route()}
if(D_.delp){const[p]=S.passages.splice(+D_.delp,1);tomb('p:'+ph(p));save();route()}
if(D_.f==='alldeck'){CARD.deck='';CARD.set=null;CARD.notice='';CARD.flip=false;route();return}
if(D_.f){if(D_.f==='flip')CARD.flip=true;else{CARD.dir=CARD.dir==='zh'?'en':'zh';CARD.flip=false}route()}
if(D_.rate)rateCard(+D_.rate);
if(D_.say!==undefined){const v=D_.say;say(v==='L'?LISTEN:v.startsWith('c:')?D.lis.clips.find(c=>c.id===v.slice(2)).transcript:CLIPS[+v][0])}
if(D_.act==='add'){const c=$('#vc').value.trim();if(!c)return toast('Enter the Chinese first');if(addWord(c,$('#vp').value,$('#ve').value,$('#vx').value,'Added by hand',$('#vt').value.trim()))route()}
if(D_.act==='ankipush')ankiPush();if(D_.act==='ankitest')ankiCall('version').then(v=>ankiMsg('Connected to AnkiConnect (version '+v+').'),ankiFail);
if(D_.act==='deckall'||D_.act==='decksel'||D_.act==='deckstudy'||D_.act==='decktick'){const d=DK.find(x=>x.id===D_.id);DKOPEN=d.id;
 if(D_.act==='decktick'){$$(`[data-dsel^="${d.id}|"]:not(:disabled)`).forEach(x=>x.checked=true);return}
 if(D_.act==='deckstudy'){const n=addDeckWords(d,d.words);CARD.deck=d.id;CARD.set=null;CARD.flip=false;CARD.notice=n?`Added ${n} new word${n>1?'s':''} from this deck to your bank so you can study them.`:'';if(n)toast(CARD.notice,'#account/bank');location.hash='#account/cards';return}
 const pick=D_.act==='deckall'?d.words:$$(`[data-dsel^="${d.id}|"]:checked:not(:disabled)`).map(x=>d.words.find(w=>w.c===x.dataset.dsel.split('|')[1]));
 if(!pick.length){toast('Tick the words you want to add first');return}
 const n=addDeckWords(d,pick);toast(n?`Added ${n} word${n>1?'s':''} to your bank`+(pick.length>n?`, ${pick.length-n} already there`:''):'All of those are already in your bank','#account/bank');route();return}
if(D_.act==='bkgo'){S.vf.bank=D_.bkid;persist();route();return}
if(D_.act==='newbank'){askDlg('New bank','Bank name','','Create',nm=>{const id=bankNew(nm);S.vf.bank=id;persist();route()});return}
if(D_.act==='bkcol'){colourDlg(S.vf.bank);return}
if(D_.act==='bkauto'){Object.entries(S.banks).forEach(([id,b])=>{if(b.col){b.col='';touch('k:'+id)}});save();route();return}
if(D_.act==='bkren'){const b=S.banks[S.vf.bank];if(b)askDlg('Rename bank','Bank name',b.name,'Save',nm=>{b.name=nm.slice(0,40);touch('k:'+S.vf.bank);save();route()});return}
if(D_.act==='bkdel'){const id=S.vf.bank,b=S.banks[id];if(b)sureDlg('Delete the bank “'+b.name+'”? The words stay in your bank and go back to Unsorted if they are in no other bank.','Delete Bank',()=>{S.vocab.forEach(v=>{if((v.bk||[]).includes(id)){v.bk=v.bk.filter(x=>x!==id);touch('v:'+v.c)}});delete S.banks[id];tomb('k:'+id);S.vf.bank='';save();route()});return}
if(D_.act==='bkstudy'){const ws=S.vocab.filter(v=>(v.bk||[]).includes(S.vf.bank)).map(v=>v.c);if(!ws.length)return toast('This bank is empty');CARD.set=ws;CARD.deck='';CARD.flip=false;CARD.notice='';location.hash='#account/cards';return}
if(D_.act==='selbk'){SELP=SELP?0:1;selUpdate();return}
if(D_.act==='selpx'){SELP=0;selUpdate();return}
if(D_.act==='selcreate'){const id=bankNew($('#selnew')?.value);if(!id)return toast('Type a bank name first');SELB.add(id);selUpdate();return}
if(D_.act==='selpa'){if(!SELB.size)return toast('Tick at least one bank');const names=[...SELB].map(id=>S.banks[id]?.name).filter(Boolean),n=bankAddWords(selIdx(),[...SELB]);toast('Added '+n+' word'+(n===1?'':'s')+' to '+names.join(', '));route();return}
if(D_.act==='seldel'){const idx=selIdx();sureDlg('Delete '+idx.length+' word'+(idx.length===1?'':'s')+' from your bank? Their flashcard progress goes too.','Delete',()=>{idx.sort((a,b)=>b-a).forEach(i=>{const[v]=S.vocab.splice(i,1);if(!v)return;tomb('v:'+v.c);if(S.srs[v.c]){delete S.srs[v.c];tomb('c:'+v.c)}});save();route()});return}
if(D_.act==='selstudy'){const ws=selIdx().map(i=>S.vocab[i].c);CARD.set=ws;CARD.deck='';CARD.flip=false;CARD.notice='';location.hash='#account/cards';return}
if(D_.act==='ankimode'){S.ankiMode=S.ankiMode==='en'?'zh':'en';touch('s:ankiMode');save();route()}
if(D_.act==='selall'||D_.act==='selnone'){$$('[data-sel]').forEach(x=>x.checked=D_.act==='selall');selUpdate()}
if(D_.act==='anki'||D_.act==='copycsv'||D_.act==='selcsv'){const ticked=$$('[data-sel]:checked').map(b=>S.vocab[b.dataset.sel]),rows=ticked.length?ticked:S.vocab;if(!rows.length)return toast('Your bank is empty');const txt=csv(S.ankiMode,rows);
if(D_.act==='copycsv'){navigator.clipboard?.writeText(txt).then(()=>toast('CSV copied ('+rows.length+' words)'),()=>toast('Copy blocked in this view'));return}
try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download='hanzi-vocab-'+(S.ankiMode==='en'?'en-zh':'zh-en')+'.csv';a.click();toast('Downloaded '+rows.length+' words')}catch{toast('Download blocked here. Use Copy CSV instead.')}}
if(D_.act==='hard'){const p=S.passages[+D_.i];p.hard=!p.hard;touch('p:'+ph(p));save();route()}
if(D_.act==='unedit'){UNE=true;route();setTimeout(()=>$('#un')?.focus(),0);return}
if(D_.act==='uncancel'){UNE=false;route();return}
if(D_.act==='saveun'){api('profile',{username:$('#un').value.trim()}).then(r=>{UNE=false;ME=r.me;toast('Username saved');route()},e=>$('#unmsg').textContent=e.message)}
if(D_.act==='avsave')saveAv();if(D_.act==='avcancel')$('#avedit').hidden=true;
if(D_.act==='logout'){api('auth/logout',{}).catch(()=>{}).then(()=>{ME=null;SYNC.msg='';delete S.gpic;delete S.ts['s:gpic'];persist();renderAcct();route()})}
if(D_.act==='syncnow')doSync().then(()=>toast(SYNC.msg));
if(D_.act==='export'){try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='hanzi-backup.json';a.click()}catch{toast('Download blocked here')}}

if(D_.act==='timer'){clearInterval(timer);const end=Date.now()+6e5;timer=setInterval(()=>{const s=Math.max(0,Math.round((end-Date.now())/1000));$('#clock').textContent=s?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'Time is up';if(!s)clearInterval(timer)},500)}
if(D_.act==='reset'){if(d.dataset.sure){localStorage.removeItem('hanzi3');location.reload()}else{d.dataset.sure=1;d.textContent='Click again to confirm'}}
if(d.dataset.feed!==undefined)route()});
document.addEventListener('input',e=>{const t=e.target;
if(t.id==='gq'){GF.q=t.value;$('#glist').innerHTML=grammarList();tcPass($('#glist'))}
if(t.id==='iq'){IF.q=t.value;$('#ilist').innerHTML=idiomList();tcPass($('#ilist'))}
if(t.id==='vq'){S.vf.q=t.value;persist();$('#vlist').innerHTML=bankList();tcPass($('#vlist'));selUpdate()}
if(t.matches?.('[data-sel]'))selUpdate();if(t.matches?.('[data-selbk]')){t.checked?SELB.add(t.dataset.selbk):SELB.delete(t.dataset.selbk)}
if(t.id==='un'){clearTimeout(unT);const v=t.value.trim();unT=setTimeout(()=>{if(v.length<3)return $('#unmsg').textContent='At least 3 characters.';api('username?name='+encodeURIComponent(v)).then(r=>$('#unmsg').textContent=r.available?'Available':r.reason||'Not available',()=>{})},350)}
if(AV&&(t.id==='avz'||t.id==='avx'||t.id==='avy')){AV.z=+$('#avz').value;AV.x=+$('#avx').value;AV.y=+$('#avy').value;drawAv()}
if(t.dataset.note!==undefined){S.notes[t.dataset.note]=t.value;touch('n:'+t.dataset.note);save();if('count' in t.dataset)t.nextElementSibling.textContent=t.value.length+' characters'}});
document.addEventListener('change',async e=>{const t=e.target;
if(t.id==='imp'){const f=t.files[0];if(!f)return;const txt=await f.text();if(/\.json$/i.test(f.name)){try{const d=JSON.parse(txt);if(!Array.isArray(d.vocab))throw 0;Object.assign(S,d);S.banks=S.banks&&typeof S.banks==='object'?S.banks:{};Object.keys(S.banks).forEach(k=>touch('k:'+k));S.vocab.forEach(v=>touch('v:'+v.c));save();route();toast('Backup restored')}catch{toast('That file is not a HA*NZI backup')}}else{const[n,k]=importCSV(txt);save();route();toast(n+' words imported'+(k?', '+k+' skipped':''))}}
if(t.id==='banksort'){S.vf.sort=t.value;persist();$('#vlist').innerHTML=bankList();tcPass($('#vlist'));selUpdate();return}
if(t.id==='sortsel'){F.sort=t.value;route();return}

if(t.id==='avf'&&t.files[0]){const img=new Image();img.onload=()=>{AV={img,z:1,x:0,y:0};$('#avedit').hidden=false;$('#avz').value=1;$('#avx').value=0;$('#avy').value=0;drawAv()};img.src=URL.createObjectURL(t.files[0])}});
let sT;$$('#q,#mq').forEach(i=>i.addEventListener('input',e=>{clearTimeout(sT);sT=setTimeout(()=>search(e.target.value),180)}));
$('#sb').addEventListener('click',()=>{const m=$('.mfind');m.hidden=!m.hidden;if(!m.hidden)$('#mq').focus()});
/* ---- dropdown menu ---- */
function closeMenu(){const m=$('#menu');if(!m||m.hidden)return;m.hidden=true;$$('#mb,#mb2').forEach(b=>b.setAttribute('aria-expanded','false'))}
function toggleMenu(b){const m=$('#menu');if(!m.hidden){closeMenu();return}m.hidden=false;b.setAttribute('aria-expanded','true');const r=b.getBoundingClientRect(),mob=b.id==='mb2',up=mob&&r.top>innerHeight/2;m.classList.toggle('up',up);
const w=m.offsetWidth;m.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,innerWidth-w-8))+'px';if(up){m.style.top='auto';m.style.bottom=innerHeight-r.top+10+'px'}else{m.style.bottom='auto';m.style.top=r.bottom+10+'px'}m.querySelector('a')?.focus({preventScroll:true})}
$$('#mb,#mb2').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();toggleMenu(b)}));
document.addEventListener('click',e=>{if(!e.target.closest('#menu,#mb,#mb2'))closeMenu();else if(e.target.closest('#menu a'))closeMenu()});
addEventListener('resize',closeMenu);
/* the mobile bar leaves the top of the home page once it is scrolled */
function barPos(){const d=document.documentElement,s=scrollY>8;if(d.classList.contains('scrolled')===s)return;d.classList.toggle('scrolled',s);if(innerWidth<=640)closeMenu()}
addEventListener('scroll',barPos,{passive:true});barPos();
document.addEventListener('keydown',e=>{if(EXS&&location.hash.startsWith('#exercise/')&&e.key==='Enter'&&!e.target.closest('a,.och')){if(EXS.state==='ask'&&(EXS.kind==='gap'||EXS.placed.length===EXS.items[EXS.i].chunks.length)){e.preventDefault();exCheck()}else if(EXS.state==='fb'&&!e.target.closest('button')){e.preventDefault();exNext()}}
if(location.hash.startsWith('#account/cards')&&!e.target.closest('input,textarea,select,button,a')&&!e.metaKey&&!e.ctrlKey){if(e.key===' '&&!CARD.flip){e.preventDefault();CARD.flip=true;route()}else if(CARD.flip&&'1234'.includes(e.key)&&e.key.length===1)rateCard(+e.key)}
if(e.key==='Escape'){const o=!$('#menu').hidden;closeMenu();if(o)(innerWidth<=640?$('#mb2'):$('#mb')).focus();closePop();$$('#q,#mq').forEach(i=>{i.value=''});0}});
const CORE_FLAT={};Object.values(CORE).forEach(s=>s.split(';').forEach(w=>{const[c,p,en]=w.split('|');CORE_FLAT[c]=[p,en]}));
/* reading time */
setInterval(()=>{if(document.visibilityState!=='visible')return;$$('.story').forEach(a=>{const r=a.getBoundingClientRect();if(r.top<innerHeight*.6&&r.bottom>innerHeight*.4){S.time[a.dataset.id]=(S.time[a.dataset.id]||0)+5;touch('t:'+a.dataset.id)}});save()},5000);
/* ---- title case for headings, tags, buttons and nav labels (data-driven ones too). Chinese and body copy are left alone. ---- */
const SMALL=new Set('a an the and but or of in on to for with at by'.split(' '));
function tcStr(t){const ws=[...t.matchAll(/\S+/g)];if(!ws.length)return t;const o=t.split('');
ws.forEach((m,k)=>{const w=m[0],i=w.search(/[A-Za-z]/);if(i<0||i>1)return;const first=k===0||/[:–—]$/.test(ws[k-1][0]),last=k===ws.length-1,core=w.slice(i).replace(/[^A-Za-z']+$/,''),c=w[i];
if(!first&&!last&&SMALL.has(core.toLowerCase())){if(c!==c.toLowerCase()&&core===core[0]+core.slice(1).toLowerCase()&&core.length>1)o[m.index+i]=c.toLowerCase();return}
if(c!==c.toUpperCase())o[m.index+i]=c.toUpperCase()});return o.join('')}
const TC_SEL='h1,h2,h3,h4,.btn,button:not(.star),.tag,.card b,.crumb a,.menu a span,details:not(.q)>summary,th,option,main section>b,footer a,.pop .w .tag';
function tcPass(root=document){root.querySelectorAll(TC_SEL).forEach(el=>{if(el.closest('[lang|=zh],textarea,.deco,.read')||(el.tagName==='SUMMARY'&&/[?？]$/.test(el.textContent.trim())))return;
const nodes=[],w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let n;n=w.nextNode();)if(!n.parentElement.closest('[lang|=zh]')&&n.data.trim())nodes.push(n);if(!nodes.length)return;
const all=nodes.map(n=>n.data).join(''),out=tcStr(all);if(out===all)return;let p=0;nodes.forEach(n=>{n.data=out.slice(p,p+n.data.length);p+=n.data.length})})}
function placeGlow(){const d=$('.deco'),r=document.documentElement.style;if(!d){r.setProperty('--dr','0px');return}const b=d.getBoundingClientRect();r.setProperty('--dx',b.left+scrollX+b.width/2+'px');r.setProperty('--dy',b.top+scrollY+b.height/2+'px');r.setProperty('--dr',Math.max(b.width,b.height)*.62+'px')}
addEventListener('resize',placeGlow);document.fonts?.ready.then(placeGlow);addEventListener('load',placeGlow);
addEventListener('hashchange',route);route();initAuth();

/* drag and drop for sentence ordering (desktop); taps work everywhere */
document.addEventListener('dragstart',e=>{const b=e.target.closest?.('[data-ox]');if(!b)return;e.dataTransfer.setData('text/plain',b.dataset.ox);e.dataTransfer.effectAllowed='move'});
document.addEventListener('dragover',e=>{if(e.target.closest?.('[data-zone]')&&EXS?.kind==='order'){e.preventDefault();e.dataTransfer.dropEffect='move'}});
document.addEventListener('drop',e=>{const z=e.target.closest?.('[data-zone]');if(!z||EXS?.kind!=='order')return;e.preventDefault();const[from,i]=(e.dataTransfer.getData('text/plain')||'').split(':'),n=+i;if(isNaN(n))return;
EXS.placed=EXS.placed.filter(x=>x!==n);if(z.dataset.zone==='ans'){const t=e.target.closest('[data-pos]'),pos=t?Math.min(+t.dataset.pos,EXS.placed.length):EXS.placed.length;EXS.placed.splice(pos,0,n)}exDraw()});
/* Colour wash behind the page: three blurred splashes drift on their own and ease toward the pointer at a medium pace. */
(()=>{const o=[...document.querySelectorAll('.sky i')];if(!o.length)return;const base=[[-6,-10],[56,6],[26,56]],sp=[[.00031,.00022],[.00025,.00034],[.00036,.0002]],k=[.011,.007,.005],m={x:.5,y:.5},p=o.map(()=>({x:.5,y:.5}));
if(matchMedia('(prefers-reduced-motion:reduce)').matches){o.forEach((e,i)=>e.style.transform=`translate(${base[i][0]}vw,${base[i][1]}vh)`);return}
addEventListener('pointermove',e=>{m.x=e.clientX/innerWidth;m.y=e.clientY/innerHeight},{passive:true});
(function f(t){o.forEach((e,i)=>{p[i].x+=(m.x-p[i].x)*k[i];p[i].y+=(m.y-p[i].y)*k[i];const x=base[i][0]+Math.sin(t*sp[i][0]+i*2)*7+(p[i].x-.5)*26,y=base[i][1]+Math.cos(t*sp[i][1]+i)*7+(p[i].y-.5)*26;e.style.transform=`translate(${x}vw,${y}vh)`});requestAnimationFrame(f)})(0)})();
