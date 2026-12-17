import { json, getCookie, sha256, sessionCookie, sameOrigin } from '../../_lib.js';
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Bad origin' }, 403);
  const t = getCookie(request, 'hz_session');
  if (t && env.DB) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(t)).run();
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}
