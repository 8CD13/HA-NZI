// Shared helpers for the account API (Cloudflare Pages Functions + D1). Not a route: no onRequest export.
export const DAY = 24 * 60 * 60 * 1000;
const enc = new TextEncoder();

export const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
export const fail = (error, status = 400) => json({ error }, status);
export const configured = env => !!(env.DB && env.GOOGLE_CLIENT_ID);

export async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export const randomToken = () => [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');

export function getCookie(request, name) {
  const m = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return m ? m.slice(name.length + 1) : null;
}
export const sessionCookie = (token, maxAge) =>
  `hz_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

/** State-changing requests must come from this site (the cookie is SameSite=Lax as well). */
export function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !o || new URL(o).host === new URL(request.url).host;
}

export async function currentUser(request, env) {
  const t = getCookie(request, 'hz_session');
  if (!t || !env.DB) return null;
  return await env.DB.prepare(
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > ?2'
  ).bind(await sha256(t), Date.now()).first();
}

export const publicUser = u => ({
  username: u.username, name: u.name, avatar: u.avatar,
  usernameNext: u.username_changed_at ? u.username_changed_at + DAY : 0,
  avatarNext: u.avatar_changed_at ? u.avatar_changed_at + DAY : 0,
});

/* ---- usernames ---- */
const RESERVED = new Set(['admin', 'administrator', 'root', 'support', 'hanzi', 'hanzi_admin', 'moderator', 'mod', 'staff', 'system',
  'null', 'undefined', 'api', 'www', 'help', 'official', 'login', 'logout', 'signin', 'signup', 'account', 'me', 'anonymous', 'guest', 'owner']);
// Basic block list only. It will not catch everything; report abuse by hand.
const BAD = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fag', 'rape', 'nazi', 'whore', 'slut', 'dick', 'cock', 'pussy', 'twat', 'wank', 'bastard'];
export function checkUsername(name) {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_]{3,20}$/.test(name)) return 'Use 3 to 20 letters, numbers or underscores.';
  const low = name.toLowerCase();
  if (RESERVED.has(low)) return 'That username is reserved.';
  const flat = low.replace(/_/g, '').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
  if (BAD.some(b => flat.includes(b))) return 'Please choose a different username.';
  return '';
}

/* ---- avatars: a small WebP data URL, at most 60 KB ---- */
export function checkAvatar(url) {
  const m = /^data:image\/webp;base64,([A-Za-z0-9+/]+=*)$/.exec(url || '');
  if (!m) return 'The picture must be a WebP image.';
  const bytes = Math.floor(m[1].length * 3 / 4) - (m[1].endsWith('==') ? 2 : m[1].endsWith('=') ? 1 : 0);
  if (bytes > 60 * 1024) return 'The picture is too big (60 KB at most).';
  const head = atob(m[1].slice(0, 24));
  if (head.slice(0, 4) !== 'RIFF' || head.slice(8, 12) !== 'WEBP') return 'That is not a valid WebP image.';
  return '';
}

/* ---- Google ID token: verify the RS256 signature against Google's keys, then the claims ---- */
const b64uBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const b64uJson = s => JSON.parse(new TextDecoder().decode(b64uBytes(s)));
export async function verifyGoogle(idToken, clientId, fetchFn = fetch) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Bad token');
  const header = b64uJson(parts[0]), p = b64uJson(parts[1]);
  if (header.alg !== 'RS256') throw new Error('Bad token');
  const jwks = await (await fetchFn('https://www.googleapis.com/oauth2/v3/certs')).json();
  const jwk = jwks.keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('Unknown signing key');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uBytes(parts[2]), enc.encode(parts[0] + '.' + parts[1])))) throw new Error('Bad signature');
  if (p.aud !== clientId) throw new Error('Wrong audience');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(p.iss)) throw new Error('Wrong issuer');
  if (!(p.exp * 1000 > Date.now())) throw new Error('Token expired');
  if (!p.sub) throw new Error('No subject');
  return p;
}
