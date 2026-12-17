const $=s=>document.querySelector(s),main=$('main'),pop=$('#pop');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let S={vocab:[],notes:{},done:[],secs:0,py:true,en:true};
try{Object.assign(S,JSON.parse(localStorage.getItem('hanzi')||'{}'))}catch{}
const save=()=>{try{localStorage.setItem('hanzi',JSON.stringify(S))}catch{alert('Could not save in this browser.')}};
const zh=t=>`<p lang="zh">${esc(t)}</p>`;
const note=k=>`<textarea data-note="${esc(k)}" placeholder="Your notes">${esc(S.notes[k]||'')}</textarea>`;
$('nav').innerHTML=[['t0','社会'],['t1','文化'],['t2','发展'],['t3','改革'],['pigeon','鸽子'],['bicycle','单车'],['irp','IRP'],['stories','Stories'],['vocab','Vocab'],['grammar','Grammar']].map(([h,n])=>`<a href="#${h}">${n}</a>`).join('');
const views={
home:()=>`<h1>Your progress</h1><p>${S.vocab.length} words saved · ${S.done.length}/${STORIES.length} stories read · ${Math.round(S.secs/60)} min reading</p><button data-set="py">Pinyin: ${S.py?'on':'off'}</button> <button data-set="en">English: ${S.en?'on':'off'}</button><p>Highlight any Chinese to translate, swap or save it.</p>`,
vocab:()=>`<h1>Vocabulary bank</h1><p><input id="vc" placeholder="Chinese"> <input id="vp" placeholder="pinyin"> <input id="ve" placeholder="English"> <button data-act="add">Add word</button></p>
<p><select id="mode"><option value="en">English → Chinese</option><option value="zh">Chinese → English</option></select> <button data-act="anki">Download Anki CSV</button> <button data-act="export">Back up</button> <label>Restore <input type="file" id="imp" accept=".json"></label></p>
${S.vocab.map((v,i)=>`<section><input type="checkbox" data-i="${i}" checked aria-label="Include in export"> <span lang="zh">${esc(v.c)}</span> <span class="py">${esc(v.p)}</span> <span class="en">${esc(v.e)}</span> <button data-edit="${i}">Edit</button> <button data-del="${i}">Delete</button><br><small>${esc(v.x||'')}</small></section>`).join('')||'<p>No words yet. Highlight some Chinese anywhere to add it.</p>'}`,
grammar:()=>'<h1>Grammar</h1>'+GRAMMAR.map(([a,b])=>`<section><h3>${a}</h3>${zh(b)}</section>`).join(''),
stories:()=>'<h1>Stories</h1>'+STORIES.map((s,i)=>`<details data-story="${i}"><summary><span lang="zh">${s.t}</span> ${s.level} ${S.done.includes(i)?'✓':''}</summary>${s.x.map(zh).join('')}${s.qs.map(([q,a])=>`<details><summary>${q}</summary>${a}</details>`).join('')}<button data-done="${i}">Mark as read</button>${note('story'+i)}</details>`).join('')
};
THEMES.forEach(([name,subs],i)=>views['t'+i]=()=>`<h1>${name}</h1>`+subs.map(s=>`<h2>${s}</h2>`+QUESTIONS[s].map(x=>`<details><summary lang="zh">${x.q}</summary>${x.a?x.a.map(zh).join('')+'<p lang="zh">词汇：'+x.v+'</p>':'<p>Model answer not written yet. Plan: 引言 → 解释 → 例子 → 反驳 → 评价 → 结论</p>'}${note(x.q)}</details>`).join('')).join(''));
for(const[k,[t,l]]of Object.entries(PAGES))views[k]=()=>`<h1>${t}</h1>${l.map(p=>`<section>${esc(p)}</section>`).join('')}${note(k)}`;
function render(){document.body.className=(S.py?'':'nopy ')+(S.en?'':'noen');main.innerHTML=(views[location.hash.slice(1)]||views.home)();pop.hidden=true}
$('#q').oninput=e=>{const q=e.target.value.trim().toLowerCase();if(!q)return render();
const pool=[...Object.values(QUESTIONS).flat().map(x=>x.q+' '+(x.a||[]).join('')),...STORIES.map(s=>s.t+' '+s.x.join('')),...VOCAB.map(v=>v.join(' ')),...S.vocab.map(v=>v.c+' '+v.p+' '+v.e),...Object.values(S.notes),...GRAMMAR.map(g=>g.join(' ')),...Object.values(PAGES).flatMap(p=>p[1])];
const hits=pool.filter(t=>t.toLowerCase().includes(q));main.innerHTML=`<h1>${hits.length} results</h1>`+hits.map(h=>`<section>${esc(h)}</section>`).join('')};
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
function add(c,p='',e='',x=''){if(!c||S.vocab.some(v=>v.c===c))return;S.vocab.push({c,p,e,x});save()}
document.addEventListener('click',ev=>{const d=ev.target.dataset;
if(d.set){S[d.set]=!S[d.set];save();render()}
if(d.done){const i=+d.done;if(!S.done.includes(i))S.done.push(i);save();ev.target.textContent='Read ✓'}
if(d.del){S.vocab.splice(d.del,1);save();render()}
if(d.edit){const v=S.vocab[d.edit];for(const[k,n]of[['c','Chinese'],['p','Pinyin'],['e','English']]){const r=prompt(n,v[k]);if(r!==null)v[k]=r}save();render()}
if(d.act==='add'){add($('#vc').value.trim(),$('#vp').value,$('#ve').value);render()}
if(d.act==='export')download('hanzi-backup.json',JSON.stringify(S),'application/json');
if(d.act==='anki'){const f=s=>'"'+String(s).replace(/"/g,'""')+'"',rows=[...document.querySelectorAll('[data-i]:checked')].map(b=>S.vocab[b.dataset.i]);
if(!rows.length)return alert('Tick at least one word.');
download('anki.csv','\ufeff'+rows.map(v=>($('#mode').value==='en'?[v.e,`${v.c} ${v.p}`]:[`${v.c} ${v.p}`,v.e]).map(f).join(',')).join('\n'),'text/csv')}});
document.addEventListener('input',e=>{const k=e.target.dataset.note;if(k){S.notes[k]=e.target.value;save()}});
document.addEventListener('change',async e=>{if(e.target.id!=='imp')return;try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.vocab))throw 0;Object.assign(S,d);save();render()}catch{alert('That file is not a HA*NZI backup.')}});
document.addEventListener('mouseup',select);document.addEventListener('touchend',()=>setTimeout(select,300));
function select(ev){if(ev&&pop.contains(ev.target))return;const s=getSelection(),t=s.toString().trim();if(!/[\u4e00-\u9fff]/.test(t)||t.length>60){pop.hidden=true;return}
const ctx=s.anchorNode.textContent,sent=(ctx.match(/[^。！？]+[。！？]?/g)||[ctx]).find(x=>x.includes(t))||ctx,hit=VOCAB.find(v=>v[0]===t),r=s.getRangeAt(0).getBoundingClientRect();
pop.innerHTML=`<b lang="zh">${esc(t)}</b><br><button id="pt">Translate</button> <button id="ps">Swap</button> <button id="pa">Add to Bank</button><div id="po"></div>`;
pop.hidden=false;pop.style.top=r.bottom+scrollY+8+'px';pop.style.left=Math.max(8,Math.min(r.left,innerWidth-330))+'px';
const out=h=>$('#po').innerHTML=h,link=x=>`<a target="_blank" href="https://translate.google.com/?sl=zh-CN&tl=en&text=${encodeURIComponent(x)}">`;
$('#pt').onclick=()=>out((hit?`${hit[1]}: ${hit[2]}<br>`:'')+link(t)+'Translate phrase</a> · '+link(sent)+'Translate sentence</a>');
$('#ps').onclick=()=>out(SWAPS[t]?SWAPS[t].join('、'):'No alternative listed yet.');
$('#pa').onclick=()=>{add(t,hit?.[1],hit?.[2],sent);out('In your bank.')}}
setInterval(()=>{if(!document.hidden&&document.querySelector('details[data-story][open]')){S.secs+=10;save()}},10000);
addEventListener('hashchange',render);render();
