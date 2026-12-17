# Deploying to Cloudflare Pages

## Simplest (what the user does today): commit the built file
- learnhanzi.uk's Pages project serves the repo root (build command empty, no framework preset). `scripts/build.py` writes the site to both `dist/index.html` and the root `index.html`, so either output directory works.
- Always run `npm run build` and commit both files before pushing.

## Optional: let Cloudflare build it
- Build command: `pip install -r requirements.txt && python3 scripts/build.py`
- Build output directory: `dist`
- Environment variable `PYTHON_VERSION` = `3.11` (or newer).
- Then `dist/` no longer has to be committed (remove it from the repo only after one successful Cloudflare build).

## Later: backend features (accounts, AI translate) - Cloudflare Pages Functions
Put code in `functions/` at the repo root (e.g. `functions/api/explain.js`); Pages serves it at `/api/explain`.
- Secrets (API keys) go in Pages > Settings > Environment variables as encrypted values. Never in the repo or in `index.html`.
- KV or D1 bindings are configured in the Pages project settings, not in code.
- Add basic rate limiting (per IP, per day) and cache answers in KV keyed by hash(sentence+selection) so repeated lookups cost nothing.
- The static site must keep working without the backend: if `/api/*` fails, fall back to the local dictionary popup.

## Custom headers (optional)
Add `dist/_headers` (copy it in `scripts/build.py`) for a Content-Security-Policy once the third-party origins are known (fonts.googleapis.com, fonts.gstatic.com).
