# Accounts

HA*NZI uses **Forever Accounts**, run by Forever Hub (https://8cd.org, the `ForeverHub` repo). The Hub handles Google, usernames, pictures and deleting an account. This site only asks "who is this?" and stores what they study. Guests need no account.

## How signing in works
1. `/api/auth/start` sends the browser to `https://8cd.org/authorize?app=hanzi&state=...` and remembers the state in a cookie.
2. The Hub sends it back to `https://learnhanzi.uk/api/auth/callback` with a code that works once, within a minute.
3. `callback.js` swaps the code for a session: a random token, stored hashed, in an HttpOnly, Secure, SameSite=Lax cookie for 30 days. All sessions from one Forever sign-in share a `family`; signing out deletes the family, so it signs this browser out everywhere.

HA*NZI is listed in the Hub's `src/apps.js`, with its table, so that deleting a Forever Account empties it.

## Databases (bindings on the Cloudflare Pages project `hanzi`, Production)
| Binding | D1 database | What for |
|---|---|---|
| `ACCOUNTS` | `wikinova` | Shared by every Forever service. Ours is `hanzi_items` (`migrations/0002_forever.sql`). `users`, `sessions` and `sso_codes` belong to the Hub. |
| `DB` | `hanzi` | Accounts from before Forever (`migrations/0001_init.sql`), kept only to carry them over. |

Without `ACCOUNTS` the Account page says sign-in is not configured and the site works as a guest. Preview deployments have no bindings, on purpose.

## Accounts from before Forever
The first time someone signs in with the same Google account, `claim()` in `functions/_lib.js` copies their items, and their username and picture if they have none on Forever. It checks the count, then marks the old user as moved (`google_sub` becomes `moved:...`). The old copy is not deleted. If anything fails, the next sign-in tries again. Once every user in `hanzi` is marked as moved, that database, the `DB` binding and `claim()` can go.
