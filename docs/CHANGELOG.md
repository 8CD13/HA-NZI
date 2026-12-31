# Changelog

## Blood Orange
- Forever's Blood Orange colours across the site, static pages and extension. The isometric grid and pointer-following glow are replaced by drifting waves, the A* moves, and the font is Nunito. Shapes, glass and fire borders are unchanged.

## Speed: small HTML shell
- The web build now keeps only styles and markup in `index.html` (about 1.8 MB down to 66 KB). Data and code are `packs/data.js` and `packs/app.js`, loaded with `defer` and a `?v=` content hash. `dist/single.html` is unchanged in shape.
- The Latin font is self-hosted (`assets/fonts/`, SIL OFL 1.1) and preloaded. Noto Sans SC still comes from Google Fonts but no longer blocks the first paint.
- Chinese text is marked `lang="zh-Hans"`; the header logo keeps its aspect ratio.

## Crawlable pages
- `scripts/prerender.js` writes static pages for the speaking themes and sub-themes, every article, both set works, practice and about, plus a real 404. The home page now has its content in the HTML.
- Each page has its own title, description, canonical address, social tags and JSON-LD.

## Crawl and hosting files
- `sitemap.xml` (with lastmod), `robots.txt`, `_headers` (caching and security headers) and `_redirects` (hides project files while the repo root is served).
- `tests/seo.test.js` checks status, links, orphans, titles, JSON-LD and no-JavaScript text.

## Loading
- The Chinese web font is requested after the page loads; a size-matched fallback keeps text from re-wrapping when fonts arrive.

## Study notes and exam questions on public pages
- Useful phrases, topic notes with model answers and the essay toolkit each have a page; past-paper and practice questions are on the set-work page.

## Teacher's resources
- 177 articles tagged A-Level Example, with the teacher's questions, vocabulary lists and key patterns. App only, not on the static pages.
- 58 listening passages (33 with real recordings) and 58 translation passages, all at level 4 (A-Level Passage).
- 59 grammar patterns (A-Level Extra), 59 classic idioms, and essay and research guidance.
- Held back: 灰尘的旅行 (looks like a published essay by another author).
