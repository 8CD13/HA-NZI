// Tests the account API against an in-memory SQLite (node:sqlite) standing in for D1. Run: node tests/api.test.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as L from '../functions/_lib.js';
import * as google from '../functions/api/auth/google.js';
import * as profile from '../functions/api/profile.js';
import * as sync from '../functions/api/sync.js';
import * as me from '../functions/api/me.js';
import * as uname from '../functions/api/username.js';
import * as logout from '../functions/api/auth/logout.js';

let fails = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fails++; };

// --- D1 shim
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => sqlite.prepare(sql).get(...args) ?? null,
  run: async () => { sqlite.prepare(sql).run(...args); return {}; },
  all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  _run: () => sqlite.prepare(sql).run(...args),
});
const DB = { prepare: sql => stmt(sql), batch: async ss => { for (const s of ss) s._run(); return []; } };

// --- fake Google: real RSA key, JWT signed with it, fetch stubbed to serve the JWKS
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
const b64u = b => Buffer.from(b).toString('base64url');
async function jwt(claims, key = kp.privateKey) {
  const h = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' })), p = b64u(JSON.stringify(claims));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + p));
  return h + '.' + p + '.' + b64u(sig);
}
const realFetch = globalThis.fetch;
globalThis.fetch = async u => String(u).includes('oauth2/v3/certs') ? new Response(JSON.stringify({ keys: [jwk] })) : realFetch(u);
const CID = 'test-client.apps.googleusercontent.com', env = { DB, GOOGLE_CLIENT_ID: CID };
const good = (sub, extra = {}) => ({ iss: 'https://accounts.google.com', aud: CID, sub, name: 'Test User', exp: Math.floor(Date.now() / 1000) + 600, ...extra });

// --- pure helpers
ok(L.checkUsername('ab') !== '', 'username: too short rejected');
ok(L.checkUsername('has space') !== '', 'username: spaces rejected');
ok(L.checkUsername('Admin') !== '', 'username: reserved word rejected');
ok(L.checkUsername('sh1t_head') !== '', 'username: basic profanity (leet) rejected');
ok(L.checkUsername('Connor_99') === '', 'username: valid accepted');
const webp = 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(40)]).toString('base64');
ok(L.checkAvatar(webp) === '', 'avatar: small webp accepted');
ok(L.checkAvatar('data:image/png;base64,AAAA') !== '', 'avatar: png rejected');
ok(L.checkAvatar('data:image/webp;base64,' + Buffer.alloc(70000).toString('base64')) !== '', 'avatar: over 60 KB rejected');

// --- token verification
ok((await L.verifyGoogle(await jwt(good('s1')), CID)).sub === 's1', 'google token: valid token verifies');
for (const [name, tok] of [['wrong audience', await jwt(good('s1', { aud: 'other' }))], ['expired', await jwt(good('s1', { exp: 1 }))], ['wrong issuer', await jwt(good('s1', { iss: 'evil.com' }))],
  ['forged signature', await jwt(good('s1'), (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign'])).privateKey)]]) {
  let threw = false; try { await L.verifyGoogle(tok, CID); } catch { threw = true; }
  ok(threw, 'google token: ' + name + ' rejected');
}

// --- request helpers
const URLB = 'https://hanzi.test';
const req = (path, body, cookie, method = 'POST') => new Request(URLB + path, { method, headers: { 'content-type': 'application/json', origin: URLB, ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
async function login(sub) {
  const r = await google.onRequestPost({ request: req('/api/auth/google', { credential: await jwt(good(sub)) }), env });
  return { status: r.status, cookie: (r.headers.get('set-cookie') || '').split(';')[0], body: await r.json(), raw: r.headers.get('set-cookie') };
}
const A = await login('sub-A'), B = await login('sub-B');
ok(A.status === 200 && A.cookie.startsWith('hz_session='), 'login: session cookie issued');
ok(/HttpOnly/.test(A.raw) && /Secure/.test(A.raw) && /SameSite=Lax/.test(A.raw), 'login: cookie is HttpOnly, Secure, SameSite=Lax');
ok((await (await google.onRequestPost({ request: req('/api/auth/google', { credential: 'x.y.z' }), env })).json()).error !== undefined, 'login: garbage token rejected');
ok((await (await me.onRequestGet({ request: req('/api/me', null, A.cookie, 'GET'), env })).json()).me.name === 'Test User', 'me: returns the signed-in user');
ok((await (await me.onRequestGet({ request: req('/api/me', null, '', 'GET'), env })).json()).me === null, 'me: null without a session');
const evil = new Request(URLB + '/api/sync', { method: 'POST', headers: { origin: 'https://evil.example', cookie: A.cookie }, body: '{}' });
ok((await sync.onRequestPost({ request: evil, env })).status === 403, 'sync: cross-origin POST refused');

// --- username: validation, uniqueness (case-insensitive), 24 hour limit
const setName = (c, n) => profile.onRequestPost({ request: req('/api/profile', { username: n }, c), env });
ok((await setName(A.cookie, 'Connor_99')).status === 200, 'profile: first username is accepted');
ok((await setName(B.cookie, 'connor_99')).status === 409, 'profile: same name in another case is taken (NOCASE unique)');
ok((await setName(A.cookie, 'Another_1')).status === 429, 'profile: second change within 24 hours refused');
sqlite.prepare('UPDATE users SET username_changed_at = ? WHERE google_sub = ?').run(Date.now() - 25 * 3600 * 1000, 'sub-A');
ok((await setName(A.cookie, 'Another_1')).status === 200, 'profile: change allowed after 24 hours');
const chk = async (c, n) => (await (await uname.onRequestGet({ request: req('/api/username?name=' + n, null, c, 'GET'), env })).json());
ok((await chk(B.cookie, 'another_1')).available === false, 'availability check: taken name reported');
ok((await chk(B.cookie, 'FreshName')).available === true, 'availability check: free name reported');
ok((await setName(B.cookie, 'fuck_you')).status === 400, 'profile: profanity refused');
const me2 = await (await profile.onRequestPost({ request: req('/api/profile', { avatar: webp }, A.cookie), env })).json();
ok(me2.me.avatar === webp && me2.me.avatarNext > Date.now(), 'profile: avatar saved and next-change time returned');
ok((await profile.onRequestPost({ request: req('/api/profile', { avatar: webp }, A.cookie), env })).status === 429, 'profile: second avatar change within 24 hours refused');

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

// --- logout invalidates the session
await logout.onRequestPost({ request: req('/api/auth/logout', {}, A.cookie), env });
ok((await (await me.onRequestGet({ request: req('/api/me', null, A.cookie, 'GET'), env })).json()).me === null, 'logout: session no longer valid');
ok((await sync.onRequestPost({ request: req('/api/sync', { since: 0, items: [] }, A.cookie), env })).status === 401, 'sync: 401 after logout');

console.log(fails ? `\n${fails} FAILURE(S)` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
