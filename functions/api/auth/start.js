// GET: asks Forever Hub (8cd.org) who this is. The answer comes back to ./callback.js, always on learnhanzi.uk, so www and pages.dev go there first.
import { random } from '../../_lib.js';
export function onRequestGet({ request }) {
  const host = new URL(request.url).hostname;
  if (host !== 'learnhanzi.uk' && host !== 'localhost') return new Response(null, { status: 302, headers: { location: 'https://learnhanzi.uk/api/auth/start', 'cache-control': 'no-store' } });
  const state = random(16);
  return new Response(null, { status: 302, headers: {
    location: 'https://8cd.org/authorize?app=hanzi&state=' + state, 'cache-control': 'no-store',
    'set-cookie': `hz_oauth=${state}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
  } });
}
