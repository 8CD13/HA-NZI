import { json, fail, currentUser, sameOrigin } from '../_lib.js';
// Body: { since, items: [{k, d, u, x}] }. k = key (v: vocab, n: note, m: bookmark, p: passage, r: read, t: time, s: setting, c: flashcard schedule, w: word swap, x: exercise set result, y: exercise question answered wrongly, h: history entry),
// d = data, u = client updated_at (the newer u wins), x = 1 when deleted. Reply: items changed on the server since `since`.
const KEY = /^[vnmprtscwxyhk]:.{1,200}$/s;
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail('Bad origin', 403);
  const me = await currentUser(request, env);
  if (!me) return fail('Sign in first.', 401);
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.items) || body.items.length > 200) return fail('Bad request');
  const now = Date.now(), since = Number(body.since) || 0;
  const stmts = [];
  for (const it of body.items) {
    const data = JSON.stringify(it.d ?? null);
    if (typeof it.k !== 'string' || !KEY.test(it.k) || !Number.isFinite(it.u) || data.length > 20000) continue;
    stmts.push(env.ACCOUNTS.prepare(
      `INSERT INTO hanzi_items (user_id, k, data, updated_at, rev, deleted) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(user_id, k) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, rev = excluded.rev, deleted = excluded.deleted
       WHERE excluded.updated_at > hanzi_items.updated_at`
    ).bind(me.id, it.k, data, Math.min(it.u, now + DAY_MS), now, it.x ? 1 : 0));
  }
  if (stmts.length) {
    const count = await env.ACCOUNTS.prepare('SELECT COUNT(*) AS n FROM hanzi_items WHERE user_id = ?1').bind(me.id).first();
    if (count.n > 20000) return fail('Too much data stored for this account.', 413);
    await env.ACCOUNTS.batch(stmts);
  }
  const rows = await env.ACCOUNTS.prepare('SELECT k, data, updated_at, deleted FROM hanzi_items WHERE user_id = ?1 AND rev >= ?2 ORDER BY rev LIMIT 5000').bind(me.id, since).all();
  return json({ now: Date.now(), items: rows.results.map(r => ({ k: r.k, d: JSON.parse(r.data), u: r.updated_at, x: r.deleted ? 1 : 0 })) });
}
const DAY_MS = 24 * 60 * 60 * 1000;
