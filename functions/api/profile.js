import { json, fail, currentUser, publicUser, checkUsername, checkAvatar, sameOrigin, DAY } from '../_lib.js';
// Username and picture can each be changed once every 24 hours; the first time each is set is free.
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail('Bad origin', 403);
  const me = await currentUser(request, env);
  if (!me) return fail('Sign in first.', 401);
  const body = await request.json().catch(() => ({})), now = Date.now();
  if (body.username !== undefined) {
    const bad = checkUsername(body.username);
    if (bad) return fail(bad);
    if (me.username !== body.username) {
      if (me.username_changed_at && now - me.username_changed_at < DAY) return fail('You can change your username once every 24 hours.', 429);
      try { await env.DB.prepare('UPDATE users SET username = ?1, username_changed_at = ?2 WHERE id = ?3').bind(body.username, now, me.id).run(); }
      catch (e) { if (/UNIQUE/i.test(String(e.message))) return fail('That username is taken.', 409); throw e; }
    }
  }
  if (body.avatar !== undefined) {
    const bad = checkAvatar(body.avatar);
    if (bad) return fail(bad);
    if (me.avatar_changed_at && now - me.avatar_changed_at < DAY) return fail('You can change your picture once every 24 hours.', 429);
    await env.DB.prepare('UPDATE users SET avatar = ?1, avatar_changed_at = ?2 WHERE id = ?3').bind(body.avatar, now, me.id).run();
  }
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(me.id).first();
  return json({ me: publicUser(u) });
}
