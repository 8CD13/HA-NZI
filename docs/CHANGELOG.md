# Changelog

## Speed: small HTML shell
- The web build now keeps only styles and markup in `index.html` (about 1.8 MB down to 66 KB). Data and code are `packs/data.js` and `packs/app.js`, loaded with `defer` and a `?v=` content hash. `dist/single.html` is unchanged in shape.
- Bricolage Grotesque is self-hosted (`assets/fonts/`, SIL OFL 1.1) and preloaded. Noto Sans SC still comes from Google Fonts but no longer blocks the first paint.
- Chinese text is marked `lang="zh-Hans"`; the header logo keeps its aspect ratio.
