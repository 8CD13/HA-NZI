import { json, currentUser, publicUser, configured } from '../_lib.js';
export async function onRequestGet({ request, env }) {
  if (!configured(env)) return json({ me: null });
  const u = await currentUser(request, env);
  return json({ me: u ? publicUser(u) : null });
}
