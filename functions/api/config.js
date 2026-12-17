import { json, configured } from '../_lib.js';
export const onRequestGet = ({ env }) => json(configured(env) ? { configured: true, clientId: env.GOOGLE_CLIENT_ID } : { configured: false });
