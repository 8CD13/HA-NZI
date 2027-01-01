// POST: ends the session and the Forever sign-in it came from, which also signs this browser out of the other services.
import { json, fail, signOut, sameOrigin } from '../../_lib.js';
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail('Bad origin', 403);
  return json({ ok: true }, 200, { 'set-cookie': await signOut(env, request) });
}
