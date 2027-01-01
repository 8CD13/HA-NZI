// Shared helpers for the account API (Cloudflare Pages Functions + D1). Not a route: no onRequest export.
// Accounts are Forever Accounts, run by Forever Hub (8cd.org). ACCOUNTS is the database all its services share: users, sessions, sso_codes, and our hanzi_items.
// DB is HA*NZI's own database from before Forever. It is only used to carry an old account over (see claim).
const COOKIE = 'hz_session', DAYS = 30;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const secs = () => Math.floor(Date.now() / 1000);   // the shared tables count in seconds

export const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
export const fail = (error, status = 400) => json({ error }, status);
export const configured = env => !!env.ACCOUNTS;

export function getCookie(request, name) {
  const m = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return m ? m.slice(name.length + 1) : '';
}
const sessionCookie = (token, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

/** State-changing requests must come from this site (the cookie is SameSite=Lax as well). */
export function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !o || o === new URL(request.url).origin;
}

export async function currentUser(request, env) {
  const t = getCookie(request, COOKIE);
  if (!/^[0-9a-f]{64}$/.test(t) || !env.ACCOUNTS) return null;
  return env.ACCOUNTS.prepare(
    "SELECT u.id, u.name, u.username, u.avatar, u.avatar_img FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?1 AND s.app = 'hanzi' AND s.expires_at > ?2"
  ).bind(await sha256(t), secs()).first();
}
// picture: an uploaded one, if any. face: the chosen fruit, "a0" to "a11".
export const publicUser = u => ({ username: u.username, name: u.name, picture: u.avatar_img || null, face: u.avatar || null });

/** Uses up one of Forever Hub's codes. Deleting the row as it is read makes a code work once. */
export const redeem = async (env, code) => env.ACCOUNTS.prepare(
  "DELETE FROM sso_codes WHERE code_hash = ?1 AND app = 'hanzi' AND expires_at > ?2 RETURNING user_id, family, device"
).bind(await sha256(code), secs()).first();

/** The family ties this session to the Forever sign-in it came from, so signing out of one ends them all. */
export async function signIn(env, from) {
  const t = random(32), now = secs(), age = DAYS * 86400;
  await env.ACCOUNTS.prepare("INSERT INTO sessions (id_hash, user_id, expires_at, family, app, device, created_at) VALUES (?1, ?2, ?3, ?4, 'hanzi', ?5, ?6)")
    .bind(await sha256(t), from.user_id, now + age, from.family, from.device, now).run();
  return sessionCookie(t, age);
}
export async function signOut(env, request) {
  const t = getCookie(request, COOKIE);
  if (t && env.ACCOUNTS) await env.ACCOUNTS.prepare('DELETE FROM sessions WHERE id_hash = ?1 OR family = (SELECT family FROM sessions WHERE id_hash = ?1)').bind(await sha256(t)).run();
  return sessionCookie('', 0);
}

/** Moves an account from before Forever into the shared database, the first time its owner signs in: the same Google account means the same person.
    The old copy stays where it is. It is marked as moved only once everything has arrived, so if anything fails the next sign-in tries again. */
export async function claim(env, userId) {
  if (!env.DB) return;
  const u = await env.ACCOUNTS.prepare('SELECT google_sub, username, avatar_img FROM users WHERE id = ?1').bind(userId).first();
  const old = u && await env.DB.prepare('SELECT * FROM users WHERE google_sub = ?1').bind(u.google_sub).first();
  if (!old) return;
  const rows = (await env.DB.prepare("SELECT k, data, updated_at, deleted FROM items WHERE user_id = ?1 AND k != 's:gpic'").bind(old.id).all()).results;
  const now = Date.now();
  for (let i = 0; i < rows.length;) {
    const part = [];   // one statement for many rows, up to about 500 KB
    for (let size = 0; i < rows.length && size < 5e5; i++) { const r = rows[i]; part.push([r.k, r.data, r.updated_at, r.deleted]); size += (r.data || '').length + r.k.length + 40; }
    await env.ACCOUNTS.prepare(
      `INSERT INTO hanzi_items (user_id, k, data, updated_at, rev, deleted)
       SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), ?3, json_extract(value, '$[3]') FROM json_each(?2) WHERE true
       ON CONFLICT(user_id, k) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, rev = excluded.rev, deleted = excluded.deleted
       WHERE excluded.updated_at > hanzi_items.updated_at`
    ).bind(userId, JSON.stringify(part), now).run();
  }
  const there = await env.ACCOUNTS.prepare('SELECT COUNT(*) AS n FROM hanzi_items WHERE user_id = ?1 AND k IN (SELECT value FROM json_each(?2))').bind(userId, JSON.stringify(rows.map(r => r.k))).first();
  if (there.n !== rows.length) throw new Error(`Only ${there.n} of ${rows.length} items arrived`);
  // Their old username and picture, if they have none on Forever. A username someone else has since taken is left out.
  if (old.username && !u.username) await env.ACCOUNTS.prepare('UPDATE users SET username = ?1, username_lc = ?2 WHERE id = ?3 AND username IS NULL').bind(old.username, old.username.toLowerCase(), userId).run().catch(() => {});
  if (old.avatar && !u.avatar_img && old.avatar.length <= 60000) await env.ACCOUNTS.prepare('UPDATE users SET avatar_img = ?1 WHERE id = ?2').bind(old.avatar, userId).run();
  await env.DB.prepare("UPDATE users SET google_sub = 'moved:' || google_sub WHERE id = ?1").bind(old.id).run();
}
