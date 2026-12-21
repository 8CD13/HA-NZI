# HA*NZI Highlighter (Chrome and Edge, desktop)

Highlight Chinese on any web page for the same Translate, Swap, Add to Bank and Save box as learnhanzi.uk.

## Install
1. Download or pull this repository.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick this `extension` folder.
4. Refresh any tabs that were already open.

## Your bank
Words and passages wait in the extension (the number on its icon) until learnhanzi.uk is open, then go into your bank and sync as usual. Click the icon to open the bank.

## Privacy
It reads only the text you highlight and its sentence, on your computer. It contacts learnhanzi.uk for dictionary files (named by character group, not by your text) and loads the site's Google Fonts. Nothing else is sent unless you click "Translate the Full Sentence", which opens Google Translate.

## Limits
Desktop only. It does not work inside text boxes, PDFs, browser pages or the Web Store.

## Rebuilding
`shared.js`, `dict.json`, the icons and `hanzi-extension.zip` are generated from the site: `python scripts/build.py --single && python scripts/build_extension.py`. Test with `node tests/extension.test.js`.

Publishing to the Chrome Web Store: see [docs/CHROME_STORE.md](../docs/CHROME_STORE.md).
