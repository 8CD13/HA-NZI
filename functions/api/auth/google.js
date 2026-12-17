import { json, fail, configured, sameOrigin, verifyGoogle, randomToken, sha256, sessionCookie, publicUser } from '../../_lib.js';
const MONTH = 30 * 24 * 60 * 60;
export async function onRequestPost({ request, env }) {
  if (!configured(env)) return fail('Sign-in is not configured.', 503);
  if (!sameOrigin(request)) return fail('Bad origin', 403);
  let claims;
  try { claims = await verifyGoogle((await request.json()).credential, env.GOOGLE_CLIENT_ID); }
  catch { return fail('Google sign-in could not be verified.', 401); }
  const name = String(claims.name || '').slice(0, 80);
  const user = await env.DB.prepare(
    'INSERT INTO users (google_sub, name, created_at) VALUES (?1, ?2, ?3) ON CONFLICT(google_sub) DO UPDATE SET name = excluded.name RETURNING *'
  ).bind(claims.sub, name, Date.now()).first();
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(Date.now()),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)').bind(await sha256(token), user.id, Date.now() + MONTH * 1000),
  ]);
  return json({ me: publicUser(user) }, 200, { 'set-cookie': sessionCookie(token, MONTH) });
}
