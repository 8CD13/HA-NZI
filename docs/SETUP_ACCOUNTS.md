# Setting up accounts (the steps only you can do)

Until these are done the Account page shows "Sign-in is not configured" and the whole site works as a guest, saved in the browser. Nothing here costs money on Cloudflare's free tier (D1 and Pages Functions), and Google sign-in is free.

The code is already in the repo: `functions/` (the API) and `migrations/0001_init.sql` (the database). Cloudflare Pages picks up `functions/` automatically on the next deploy.

## 1. Create the Google sign-in client ID
1. Go to https://console.cloud.google.com/ and create a project (for example "hanzi").
2. APIs & Services, then **OAuth consent screen**: choose External, app name "HA*NZI", add your email as support and developer contact. Under Audience you can leave it in Testing (add your own Google account under Test users) or publish it so anyone can sign in.
3. APIs & Services, then **Credentials**, **Create credentials**, **OAuth client ID**, Application type **Web application**.
4. Under **Authorised JavaScript origins** add `https://learnhanzi.uk` (and `https://www.learnhanzi.uk` if you use it, and your `*.pages.dev` address if you want to test there). No redirect URI is needed.
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). You do not need the client secret.

## 2. Create the D1 database
In the Cloudflare dashboard: **Storage & Databases**, **D1 SQL database**, **Create**, name it `hanzi`. Or with the command line:
```
npx wrangler login
npx wrangler d1 create hanzi
```

## 3. Apply the migration
Dashboard: open the `hanzi` database, **Console**, paste the whole of `migrations/0001_init.sql`, and run it. Or from the repo folder:
```
npx wrangler d1 execute hanzi --remote --file migrations/0001_init.sql
```

## 4. Bind the database and add the variable to the Pages project
Cloudflare dashboard, **Workers & Pages**, your HA*NZI Pages project, **Settings**:
1. **Bindings**, **Add**, **D1 database**: variable name `DB` (exactly), database `hanzi`. Add it for Production (and Preview if you test there).
2. **Variables and Secrets**, **Add**: name `GOOGLE_CLIENT_ID`, value = the Client ID from step 1 (plain text is fine, it is public).
3. Redeploy: **Deployments**, the latest one, **Retry deployment** (or push any commit).

## 5. Check it works
Open the site, then **Account**. You should see a "Sign in with Google" button. After signing in, choose a username, then add a word on one device and open the site on another to see it arrive. If the page still says "not configured", the `DB` binding or `GOOGLE_CLIENT_ID` is missing for that environment (Production versus Preview), or the deploy has not picked them up yet.

## Notes
- Sessions are random tokens stored (hashed) in D1 and sent as an HttpOnly, Secure, SameSite=Lax cookie that lasts 30 days. Signing out deletes the session.
- The username block list is basic and short, by design. Check new usernames now and then.
- Synced data: vocabulary bank, reading progress and time, bookmarks and saved passages, notes, and the pinyin/English settings. Google only provides a stable id and your display name; the email address is not stored.
- To remove your data: delete your rows in D1 (`DELETE FROM users WHERE id = ...` cascades to sessions and items).
