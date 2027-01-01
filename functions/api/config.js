import { json, configured } from '../_lib.js';
export const onRequestGet = ({ env }) => json({ configured: configured(env) });
