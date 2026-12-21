/* Holds the dictionary, fetches the full CC-CEDICT shards from learnhanzi.uk, and keeps the queue of words waiting for the site. */
let data;
const shards = {};
const getData = () => data || (data = fetch(chrome.runtime.getURL('dict.json')).then(r => r.json()));
async function getShard(n) {
  const key = 'cedict-' + n, hit = (await chrome.storage.local.get(key))[key];
  if (hit) return hit;
  const r = await fetch('https://learnhanzi.uk/dict/' + String(n).padStart(2, '0') + '.json');
  if (!r.ok) throw new Error(r.status);
  const d = await r.json();
  chrome.storage.local.set({ [key]: d }).catch(() => {});   // over quota: just fetch again next time
  return d;
}
let chain = Promise.resolve();   // one queue write at a time
const edit = fn => (chain = chain.then(async () => {
  const q = (await chrome.storage.local.get('queue')).queue || [], next = fn(q);
  await chrome.storage.local.set({ queue: next });
  chrome.action.setBadgeText({ text: next.length ? String(next.length) : '' });
}));
chrome.action.setBadgeBackgroundColor({ color: '#AB2330' });
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const job = m.type === 'data' ? getData()
    : m.type === 'shard' ? (shards[m.n] || (shards[m.n] = getShard(m.n).catch(e => { delete shards[m.n]; throw e; })))
    : m.type === 'queue' ? edit(q => q.some(x => x.id === m.item.id) ? q : [...q, m.item])
    : m.type === 'delivered' ? edit(q => q.filter(x => !m.ids.includes(x.id)))
    : null;
  if (!job) return;
  job.then(v => reply({ ok: true, v }), () => reply({ ok: false }));
  return true;
});
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: 'https://learnhanzi.uk/#account/bank' }));
