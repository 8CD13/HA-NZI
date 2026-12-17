# Decisions log

## Phase 1: information architecture
- Nav is Home, Speaking, Set works, Stories, Practice, Reference, Search, Account, on the desktop pill and the mobile bottom bar (eight round icons at 2.6rem; fits 390 px).
- Removed the `reading` and `writing` hub pages and the hamburger menu. `order` and gap fill were merged into `#exercises`; translation moved to `#translate`; `#practice` is now a hub.
- Home keeps the three square cards (Speaking, Listening, Reading) with no progress bars. Added "Continue where you left off" (last story or question opened, stored in `S.last`) and a text-only progress summary.
- Every sub-page gets a breadcrumb back to its parent (`PARENT` map in `app.js`), so titles and spacing are consistent.
- `#account` is a hub for now (bank, flashcards, bookmarks, settings, resources). Phase 4 turns it into the full account page.
- The smoke test now crawls every route for dead internal links.
- Pushing: `git push origin main` is on the user's deny list, so commits stay local until the user pushes or changes that rule.
