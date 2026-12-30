# Search (SEO)

## How it works
`scripts/prerender.js` runs inside `npm run build`, after `build.py`. It writes static pages (speaking themes and sub-themes, articles, set works, practice, about, 404), the home page content inside `index.html`, `sitemap.xml`, `robots.txt`, `_headers` and `_redirects`, to both the repo root and `dist/`. The app stays at `/` and static pages link into it with `#` addresses. `npm test -- seo` checks every sitemap page.

Public pages include the speaking questions, articles, set-work notes, past-paper and practice questions and the study notes. The novel text and its quotations stay inside the app: never add them.

## Cloudflare (manual, once)
1. Pages project > Settings > Builds: build command stays empty. Set **Build output directory** to `dist`. Root directory stays `/`, so `functions/` keeps working. After the next deploy check `/`, `/speaking/`, `/api/config` and that sign-in works.
2. Bulk Redirects (Rules > Redirect Rules / Bulk Redirects): 301 `www.learnhanzi.uk` and `<project>.pages.dev` to `https://learnhanzi.uk`, preserving path and query, with subpath matching. `_redirects` cannot do this. Note: word banks saved in the browser on `www` do not move to the apex; anyone using `www` should sign in first or export.

## Google Search Console
1. Add a **Domain** property for `learnhanzi.uk` and add the TXT record it shows in Cloudflare DNS.
2. Sitemaps > submit `https://learnhanzi.uk/sitemap.xml`.
3. URL inspection: test `/`, `/speaking/`, one theme page and one article, then Request indexing.
4. After a week or two look at Pages (indexing) and Core Web Vitals.

## Bing Webmaster Tools
Sign in, choose **Import from Google Search Console**, then check the sitemap is listed.

## Chrome Web Store listing
Name **HA*NZI Highlighter** and website `https://learnhanzi.uk` should match the site. Suggested last sentence for the description: "A companion to learnhanzi.uk, an independent Edexcel A level Chinese revision site."
