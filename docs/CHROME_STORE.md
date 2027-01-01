# Publishing HA*NZI Highlighter to the Chrome Web Store

1. Go to https://chrome.google.com/webstore/devconsole and sign in with the Google account that should own the extension.
2. Accept the developer agreement and pay the one-off US$5 registration fee.
3. Turn on 2-Step Verification on that Google account (required), and under **Account** add and verify a contact email.
4. **Add new item**, then upload `hanzi-extension.zip` from the project folder.
5. **Store listing** tab: category Education, language English (UK), the description below, the 128px icon (`extension/icon-128.png`) and a 1280×800 screenshot (`docs/store-screenshot.png` is ready to use).
6. **Privacy** tab: paste the answers below. Privacy policy URL: `https://learnhanzi.uk/extension-privacy.html`.
7. **Distribution** tab: free; Public, or Unlisted if only people with the link should find it.
8. **Submit for review.** Reviews usually take a few days; access to all sites can make it longer.
9. Done: it is live, and `STORE_URL` in `src/app.js` is the listing the site's Install button opens.

Updating later: raise `version` in `extension/manifest.json`, run `npm run build`, upload the new zip.

## Text to paste
**Description:** Highlight Chinese on any web page to see pinyin and English, swap a word for an easier one, or add it to your word bank on learnhanzi.uk. Built for Edexcel A-level Chinese revision.

**Single purpose:** Help learners read and save Chinese vocabulary found on web pages.

**storage:** Keeps words waiting to be added to the learner's bank, and caches dictionary files.

**Host permission (learnhanzi.uk):** Downloads dictionary files and delivers saved words to the learner's word bank.

**Content script on all sites:** Learners read Chinese on any website; the popup appears only when they highlight Chinese text.

**Remote code:** No.

**Data usage:** tick **Website content** (highlighted text and its sentence are saved when the user asks). Tick the three statements: no selling, no unrelated use, no creditworthiness use.
