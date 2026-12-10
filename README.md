# Bilingual Flashcards ・ 日英フラッシュカード

Free Japanese ⇄ English flashcards for bilinguals and learners, in either direction.

**Features**

- **Study either way:** Japanese → English, English → Japanese, or both.
- **Furigana:** write `日本[にほん]語[ご]` and the reading appears above the kanji. Show it always, only on the answer, or never.
- **Spaced repetition:** rate each card *Again / Hard / Good / Easy* and the app schedules the next review for just before you'd forget it.
- **Audio:** tap 🔊 to hear the Japanese or English read aloud (uses your device's built-in voices).
- **Your own decks:** add cards one by one, or paste many at once from a spreadsheet.
- **Share decks:** download a deck as a `.csv` file and send it to a friend; they import it with one click.
- **Bilingual interface:** switch the whole app between English and 日本語.
- **Starter decks:** everyday basics, food, travel, and "tricky katakana" (和製英語 like マンション and クレーム).
- **No account, no server:** everything is saved in your browser. Use *Settings → Backup* to move to another device.

## Try it on your computer

Download the files and double-click `index.html`. That's it — no install needed.

## Publish it free with GitHub Pages

1. In the repository on GitHub, open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Pick the **main** branch and the **/ (root)** folder, then **Save**.
4. After a minute the page shows your link, e.g. `https://<your-username>.github.io/bilingual-flashcards/`.

(Free GitHub accounts can only use Pages on **public** repositories.)

## Card file format (CSV)

One card per line. Only the first two columns are required:

```
japanese,english,example_ja,example_en,notes
猫[ねこ],Cat,猫[ねこ]が好[す]きです。,I like cats.,
```

## Project layout

| File | What it does |
| --- | --- |
| `index.html` | The page itself |
| `css/style.css` | Colours and layout (supports dark mode) |
| `js/app.js` | All of the app's logic |
| `js/starter-decks.js` | The decks new users start with — edit this to change them |
