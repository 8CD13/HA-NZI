/* On learnhanzi.uk only: hands queued words and passages to the site, which adds them to the bank and confirms. */
const deliver = async () => {
  const { queue } = await chrome.storage.local.get('queue');
  if (queue?.length) window.postMessage({ hanziExt: 'add', items: queue }, location.origin);
};
addEventListener('message', e => {
  if (e.source === window && e.origin === location.origin && e.data?.hanziExt === 'added')
    chrome.runtime.sendMessage({ type: 'delivered', ids: e.data.ids });
});
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.queue) deliver(); });
deliver();
