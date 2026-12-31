# Licences and attribution

| Data | Source | Licence | Status |
|---|---|---|---|
| Full dictionary (`dict/`, `dist/dict/`) | CC-CEDICT, MDBG, https://www.mdbg.net/chinese/dictionary?page=cc-cedict | CC BY-SA 4.0 | Attributed on the Resources and credits page. Converted files are shared under the same licence. Original CEDICT is copyright 1997, 1998 Paul Andrew Denisowski. |
| HSK levels (`content/hsk_base.json`) | complete-hsk-vocabulary (open-source project) | Not yet checked | **Open item: verify the upstream licence before launch.** |
| Pearson Edexcel documents | Linked, not copied | Pearson | Links only. |
| Fonts | Nunito (self-hosted, licence in `assets/fonts/`), Noto Sans SC via Google Fonts | SIL OFL 1.1 | Noto is loaded from Google Fonts; fallbacks are system fonts. |

## Check before search engines index the site
- HSK levels: upstream licence still unverified (used in the app, not on the static pages).
- CC-CEDICT: attribution is on the About page and the Resources page; keep both.
- Speaking questions, answer structures and glossary (`content/speaking.json`): now on public pages; confirm where the questions came from and that they may be published.
- Reading texts marked `user-supplied` (1-19): now on public pages; confirm they are yours to publish.
- Past-paper questions and teacher-derived study notes are on the static pages: cleared by the site owner (December 2026).
- Set-work text is in the app data only, not on the static pages.

To rebuild the dictionary: download the CC-CEDICT zip into `data/cedict_raw/` (ignored by git), then `npm run dict`.
