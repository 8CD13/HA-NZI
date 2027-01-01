// Tests the account API against an in-memory SQLite (node:sqlite) standing in for D1. Run: node tests/api.test.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as L from '../functions/_lib.js';
import * as start from '../functions/api/auth/start.js';
import * as callback from '../functions/api/auth/callback.js';
import * as sync from '../functions/api/sync.js';
import * as me from '../functions/api/me.js';
import * as logout from '../functions/api/auth/logout.js';

let fails = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fails++; };

// --- D1 shim: the shared Forever Accounts database, and HA*NZI's own from before it
const d1 = sqlite => {
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    run: async () => { sqlite.prepare(sql).run(...args); return {}; },
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    _run: () => sqlite.prepare(sql).run(...args),
  });
  return { prepare: sql => stmt(sql), batch: async ss => { for (const s of ss) s._run(); return []; } };
};
const sql = f => readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8');
const old = new DatabaseSync(':memory:'), acc = new DatabaseSync(':memory:');
old.exec(sql('0001_init.sql'));
// users, sessions and sso_codes belong to Forever Hub; these are the columns the live database has
acc.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, last_login INTEGER NOT NULL, username TEXT, username_lc TEXT, username_changed_at INTEGER, avatar TEXT, avatar_img TEXT);
CREATE UNIQUE INDEX u_name ON users (username_lc);
CREATE TABLE sessions (id_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, family TEXT, app TEXT, device TEXT, created_at INTEGER);
CREATE TABLE sso_codes (code_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, family TEXT NOT NULL, device TEXT, app TEXT NOT NULL, expires_at INTEGER NOT NULL);`);
acc.exec(sql('0002_forever.sql'));
const env = { ACCOUNTS: d1(acc), DB: d1(old) }, secs = () => Math.floor(Date.now() / 1000);

// --- request helpers
const URLB = 'https://learnhanzi.uk';
const req = (path, body, cookie, method = 'POST') => new Request(URLB + path, { method, headers: { 'content-type': 'application/json', origin: URLB, ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
const cookies = r => r.headers.getSetCookie();
const user = (id, extra = {}) => { const u = { username: null, avatar: null, avatar_img: null, ...extra }; acc.prepare('INSERT INTO users (id, google_sub, email, name, created_at, last_login, username, username_lc, avatar, avatar_img) VALUES (?, ?, ?, ?, 1, 1, ?, ?, ?, ?)').run(id, 'sub-' + id, id + '@example.com', 'Test User', u.username, u.username && u.username.toLowerCase(), u.avatar, u.avatar_img); };
const code = async (id, o = {}) => { const c = L.random(32); acc.prepare('INSERT INTO sso_codes VALUES (?, ?, ?, ?, ?, ?)').run(await L.sha256(c), id, o.family || 'fam-' + id, 'Chrome on Windows', o.app || 'hanzi', o.expires || secs() + 60); return c; };
const begin = () => { const r = start.onRequestGet({ request: req('/api/auth/start', null, '', 'GET') }); return { r, state: new URL(r.headers.get('location')).searchParams.get('state'), jar: cookies(r)[0].split(';')[0] }; };
const finish = (q, jar, e = env) => callback.onRequestGet({ request: req('/api/auth/callback?' + q, null, jar, 'GET'), env: e });
const result = r => new URL(r.headers.get('location'), URLB).searchParams.get('signin');
async function login(id, o) { const b = begin(), r = await finish(`code=${await code(id, o)}&state=${b.state}`, b.jar), raw = cookies(r).find(c => c.startsWith('hz_session=')) || ''; return { r, raw, cookie: raw.split(';')[0] }; }
const who = async c => (await (await me.onRequestGet({ request: req('/api/me', null, c, 'GET'), env })).json()).me;

// --- signing in through Forever Hub
user('A', { username: 'Ay', avatar: 'a3' }); user('B');
const b0 = begin();
ok(/^https:\/\/8cd\.org\/authorize\?app=hanzi&state=[0-9a-f]{32}$/.test(b0.r.headers.get('location')) && /HttpOnly; Secure; SameSite=Lax/.test(cookies(b0.r)[0]), 'start: goes to Forever Hub with a state kept in a cookie');
ok(start.onRequestGet({ request: new Request('https://www.learnhanzi.uk/api/auth/start') }).headers.get('location') === URLB + '/api/auth/start', 'start: www begins again on the main address');
const A = await login('A'), B = await login('B');
ok(result(A.r) === 'ok' && /^hz_session=[0-9a-f]{64}$/.test(A.cookie), 'login: session cookie issued');
ok(/HttpOnly/.test(A.raw) && /Secure/.test(A.raw) && /SameSite=Lax/.test(A.raw), 'login: cookie is HttpOnly, Secure, SameSite=Lax');
ok(JSON.stringify(await who(A.cookie)) === JSON.stringify({ username: 'Ay', name: 'Test User', picture: null, face: 'a3' }), 'me: the Forever name and picture, and no email address');
ok(await who('') === null && await who('hz_session=' + '0'.repeat(64)) === null, 'me: null without a session');
{ const b = begin(), c = await code('A'), q = `code=${c}&state=${b.state}`;
  ok(result(await finish(q, '')) === 'failed' && result(await finish(q, 'hz_oauth=' + 'a'.repeat(32))) === 'failed', 'login: refused if the state is not the one this browser was given');
  ok(result(await finish(q, b.jar)) === 'ok' && result(await finish(q, b.jar)) === 'failed', 'login: a code works once');
  ok(result((await login('A', { app: 'vetted' })).r) === 'failed', "login: another service's code refused");
  ok(result((await login('A', { expires: secs() - 1 })).r) === 'failed', 'login: an old code refused');
  ok(result(await finish('error=cancelled&state=' + b.state, b.jar)) === 'cancelled', 'login: cancelling is passed on'); }
acc.prepare("INSERT INTO sessions VALUES (?, 'A', ?, 'x', 'vetted', '', 1)").run(await L.sha256('f'.repeat(64)), secs() + 99);
ok(await who('hz_session=' + 'f'.repeat(64)) === null, "me: another service's session is no good here");
const evil = new Request(URLB + '/api/sync', { method: 'POST', headers: { origin: 'https://evil.example', cookie: A.cookie }, body: '{}' });
ok((await sync.onRequestPost({ request: evil, env })).status === 403, 'sync: cross-origin POST refused');

// --- carrying over an account from before Forever
const pic = 'data:image/webp;base64,AAAA', before = (sub, name) => old.prepare('INSERT INTO users (google_sub, name, username, avatar, created_at) VALUES (?, ?, ?, ?, 1) RETURNING id').get(sub, 'Old', name, pic).id;
const had = (id, k, d, u, x = 0) => old.prepare('INSERT INTO items VALUES (?, ?, ?, ?, 5, ?)').run(id, k, JSON.stringify(d), u, x);
const oc = before('sub-C', 'Cee_1'), od = before('sub-D', 'ay'), other = before('sub-Z', 'Zed');
for (let i = 0; i < 1500; i++) had(oc, 'n:' + i, '笔记'.repeat(200) + i, 10);
had(oc, 'v:好', { c: '好', e: 'old' }, 10); had(oc, 'm:gone', null, 10, 1); had(oc, 's:gpic', 'https://example.com/p', 10); had(od, 'v:你', { c: '你' }, 10); had(other, 'v:他', { c: '他' }, 10);
user('C'); user('D', { avatar_img: 'data:image/jpeg;base64,BBBB' });
acc.prepare("INSERT INTO hanzi_items VALUES ('C', 'v:好', '{\"c\":\"好\",\"e\":\"newer\"}', 20, 1, 0)").run();
const down = await login('C', {}).then(async () => 0, e => e);   // a normal first sign-in
const has = id => acc.prepare('SELECT COUNT(*) n FROM hanzi_items WHERE user_id = ?').get(id).n, row = (id, k) => acc.prepare('SELECT * FROM hanzi_items WHERE user_id = ? AND k = ?').get(id, k);
ok(down === 0 && has('C') === 1502, 'carry over: everything arrives, without the old Google picture link (' + has('C') + ')');
ok(row('C', 'n:7').data === JSON.stringify('笔记'.repeat(200) + 7) && row('C', 'm:gone').deleted === 1, 'carry over: contents and deletions are intact');
ok(JSON.parse(row('C', 'v:好').data).e === 'newer', 'carry over: does not overwrite something newer');
const cu = acc.prepare("SELECT * FROM users WHERE id = 'C'").get(); ok(cu.username === 'Cee_1' && cu.username_lc === 'cee_1' && cu.avatar_img === pic, 'carry over: username and picture fill the gaps');
ok(old.prepare('SELECT COUNT(*) n FROM items WHERE user_id = ?').get(oc).n === 1503 && old.prepare('SELECT google_sub g FROM users WHERE id = ?').get(oc).g === 'moved:sub-C', 'carry over: the old copy is kept and marked as moved');
acc.prepare("DELETE FROM hanzi_items WHERE user_id = 'C'").run(); await login('C'); ok(has('C') === 0, 'carry over: happens once');
const D = await login('D'), du = await who(D.cookie); ok(du.username === null && du.picture === 'data:image/jpeg;base64,BBBB' && has('D') === 1, 'carry over: a taken username is left out, and a Forever picture is kept');
ok(old.prepare("SELECT COUNT(*) n FROM users WHERE google_sub = 'sub-Z'").get().n === 1, "carry over: nobody else's account is touched");
user('E'); before('sub-E', 'Eee'); const broken = { ACCOUNTS: env.ACCOUNTS, DB: { prepare: s => /FROM items/.test(s) ? { bind: () => ({ all: async () => { throw new Error('down'); } }) } : env.DB.prepare(s) } };
{ const b = begin(), log = console.error; console.error = () => {}; const r = await finish(`code=${await code('E')}&state=${b.state}`, b.jar, broken); console.error = log;
  ok(result(r) === 'ok' && old.prepare("SELECT COUNT(*) n FROM users WHERE google_sub = 'sub-E'").get().n === 1, 'carry over: if it fails, sign-in still works and it is left for next time'); }

// --- sync: newest updated_at wins, deletions propagate, users are isolated
const push = async (c, since, items) => await (await sync.onRequestPost({ request: req('/api/sync', { since, items }, c), env })).json();
const t0 = Date.now();
const r1 = await push(A.cookie, 0, [{ k: 'v:好', d: { c: '好', e: 'good' }, u: t0 }, { k: 'n:q:1.1a', d: 'my note', u: t0 }, { k: 's:py', d: false, u: t0 }]);
ok(r1.items.length === 3, 'sync: first push is echoed back');
const r2 = await push(A.cookie, 0, [{ k: 'v:好', d: { c: '好', e: 'OLD' }, u: t0 - 5000 }]);
ok(r2.items.find(i => i.k === 'v:好').d.e === 'good', 'sync: an older edit does not overwrite a newer one');
const r3 = await push(A.cookie, 0, [{ k: 'v:好', d: { c: '好', e: 'newer' }, u: t0 + 5000 }]);
ok(r3.items.find(i => i.k === 'v:好').d.e === 'newer', 'sync: a newer edit wins');
const r4 = await push(A.cookie, r3.now, [{ k: 'v:好', d: null, u: t0 + 9000, x: 1 }]);
ok(r4.items.find(i => i.k === 'v:好').x === 1, 'sync: deletion is stored as a tombstone and returned');
const rb = await push(B.cookie, 0, []);
ok(rb.items.length === 0, 'sync: another user sees none of it');
ok((await push(A.cookie, 0, [{ k: 'bad key', d: 1, u: t0 }])).items.every(i => i.k !== 'bad key'), 'sync: malformed keys are ignored');
const rd = await push(A.cookie, r4.now + 1000, []);
ok(rd.items.length === 0, 'sync: pulling since the last timestamp returns only newer changes');

// --- signing out ends the whole Forever sign-in, here and on the other services
acc.prepare("INSERT INTO sessions VALUES ('hub', 'A', ?, 'fam-A', 'hub', '', 1), ('else', 'A', ?, 'fam-2', 'hub', '', 1)").run(secs() + 99, secs() + 99);
await logout.onRequestPost({ request: req('/api/auth/logout', {}, A.cookie), env });
ok(await who(A.cookie) === null, 'logout: session no longer valid');
ok(acc.prepare("SELECT GROUP_CONCAT(id_hash) g FROM sessions WHERE id_hash IN ('hub', 'else')").get().g === 'else', 'logout: ends that Forever sign-in and no other');
ok(await who(B.cookie) !== null, 'logout: other people stay signed in');
ok((await sync.onRequestPost({ request: req('/api/sync', { since: 0, items: [] }, A.cookie), env })).status === 401, 'sync: 401 after logout');

console.log(fails ? `\n${fails} FAILURE(S)` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
