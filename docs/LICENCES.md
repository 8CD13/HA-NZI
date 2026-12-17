# Licences and attribution

| Data | Source | Licence | Status |
|---|---|---|---|
| Full dictionary (`dict/`, `dist/dict/`) | CC-CEDICT, MDBG, https://www.mdbg.net/chinese/dictionary?page=cc-cedict | CC BY-SA 4.0 | Attributed on the Resources and credits page. Converted files are shared under the same licence. Original CEDICT is copyright 1997, 1998 Paul Andrew Denisowski. |
| HSK levels (`content/hsk_base.json`) | complete-hsk-vocabulary (open-source project) | Not yet checked | **Open item: verify the upstream licence before launch.** |
| Pearson Edexcel documents | Linked, not copied | Pearson | Links only. |
| Fonts | Bricolage Grotesque, Noto Sans SC via Google Fonts | SIL OFL 1.1 | Loaded from Google Fonts; fallbacks are system fonts. |

To rebuild the dictionary: download the CC-CEDICT zip into `data/cedict_raw/` (ignored by git), then `npm run dict`.
