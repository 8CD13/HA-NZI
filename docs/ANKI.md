# Anki sync

## Recommendation
Push cards straight into Anki with the free **AnkiConnect** add-on. The site (Account, Flashcards tab) calls AnkiConnect on `http://127.0.0.1:8765` from the browser, so nothing is uploaded anywhere and nothing needs importing by hand. A browser extension would add nothing (the page can already reach localhost), and an Anki add-on that pulls from the user's account would need an API token and a public endpoint, which is out of scope.

## Setup for users
1. Anki: Tools, Add-ons, Get Add-ons, code `2055492159`, restart Anki.
2. Tools, Add-ons, AnkiConnect, Config. Add the site origin to `webCorsOriginList`, for example `["http://localhost", "https://learnhanzi.uk"]`. Save and restart Anki.
3. Keep Anki open. Account, Flashcards, "Send words to Anki".

## What it does
- Creates the note type `HA-NZI Vocab` (fields Chinese, Pinyin, English; cards Chinese to English and English to Chinese) and the deck `HA-NZI` if missing.
- `addNotes` with `allowDuplicate: false`, so words already in Anki are skipped (duplicate check is on the Chinese field). Pressing the button again only sends new words.
- Reports how many were added and how many were already there.

## Limits
- Works in Chrome, Edge and Firefox. Safari blocks https pages from calling http localhost.
- Anki must be running on the same computer as the browser. For phone or other devices use the CSV export (Vocabulary Bank) or Anki's own sync.
- Edits to a word after it was sent are not pushed (duplicates are skipped, not updated).
- Not tested against a real Anki install in CI: `tests/features.test.js` uses a fake AnkiConnect.
