// GET ?code=&state=: swaps Forever Hub's single-use code for a session here.
import { getCookie, redeem, signIn, claim, configured } from '../../_lib.js';
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, code = q.get('code'), state = q.get('state'), sent = getCookie(request, 'hz_oauth');
  const back = (result, session) => {
    const headers = new Headers({ location: `/?signin=${result}#account`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
    headers.append('set-cookie', 'hz_oauth=; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    if (session) headers.append('set-cookie', session);
    return new Response(null, { status: 302, headers });
  };
  if (!configured(env) || !/^[0-9a-f]{32}$/.test(sent) || state !== sent) return back('failed');
  if (q.get('error')) return back('cancelled');
  const from = code && await redeem(env, code);
  if (!from) return back('failed');
  // A problem here must not stop the sign-in; the next one tries again.
  try { await claim(env, from.user_id); } catch (e) { console.error('Could not carry an old account over:', e); }
  return back('ok', await signIn(env, from));
}
