import { json, currentUser, checkUsername, configured } from '../_lib.js';
export async function onRequestGet({ request, env }) {
  if (!configured(env)) return json({ available: false, reason: 'Sign-in is not configured.' });
  const name = new URL(request.url).searchParams.get('name') || '';
  const bad = checkUsername(name);
  if (bad) return json({ available: false, reason: bad });
  const me = await currentUser(request, env);
  const row = await env.DB.prepare('SELECT id FROM users WHERE username = ?1 COLLATE NOCASE').bind(name).first();
  return json({ available: !row || (me && row.id === me.id), reason: row && !(me && row.id === me.id) ? 'That username is taken.' : '' });
}
