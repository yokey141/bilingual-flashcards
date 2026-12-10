# Kotoba Flash ・ ことばフラッシュ

Flashcards for Japanese–English bilinguals who want to **keep both languages sharp, and grow them**.

## How it works

- **Two modes, switched at the top:** 日本語 mode and English mode. Japanese words are explained in Japanese and English words in English, so each language is practised on its own. The menus change language with the mode.
- **Remembered or Forgot:** look at the word, tap to see its meaning, then press 😎 *Remembered* or 😵 *Forgot*. Words you remember come back later and later (tomorrow, in 3 days, then about 2.5× longer each time). Words you forget come back in a few cards and start over.
- **Toughest words ranking 🏆:** shows the words you forget most, from hardest to easiest, with a button to drill the top 20.
- **Add words as you meet them ＋:** one tap from anywhere. They go into *My words* (マイ単語) unless you pick another deck.
- **Categories, sorted automatically:** 💼 Business, 💗 Feelings & people, 🧠 Thinking & logic, 🎭 Idioms, 🏠 Everyday. New words are put into a category automatically from their meaning (you can change it). Tap a category on the home screen to focus on it.
- **Daily streak 🔥:** study at least one word a day to keep your streak going. The home screen shows your last 7 days and your best streak.
- **100-word templates** for each language to try the app with.
- Furigana with `漢字[かんじ]`, 🔊 audio, decks you can share as `.csv`, and backup/restore in Settings.
- **No account, no server:** everything is saved in your browser.

## Try it on your computer

Download the files and double-click `index.html`.

## Publish it free with GitHub Pages

1. In the repository on GitHub, open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Pick the **main** branch and the **/ (root)** folder, then **Save**.
4. After a minute the page shows your link, e.g. `https://<your-username>.github.io/bilingual-flashcards/`.

(Free GitHub accounts can only use Pages on **public** repositories.)

## Deck file format (CSV)

One word per line. Only `word` and `meaning` are required; `category` is guessed if left empty.

```
word,reading,meaning,example,notes,category
曖昧,あいまい,はっきりしないこと。,曖昧[あいまい]な返事[へんじ]。,,thinking
ubiquitous,adj.,Found everywhere.,Smartphones are ubiquitous.,,daily
```

## Project layout

| File | What it does |
| --- | --- |
| `index.html` | The page itself |
| `css/style.css` | Colours and layout |
| `js/app.js` | All of the app's logic |
| `js/starter-decks.js` | The two 100-word templates and their categories |
