# mamemorise 🐾

*mamemorise* = Kuro**mame** + **memorise**.

Flashcards for Japanese–English bilinguals who want to **keep both languages sharp, and grow them**.

## How it works

- **Two modes, switched at the top:** 日本語 mode and English mode. Japanese words are explained in Japanese and English words in English, so each language is practised on its own. The menus change language with the mode.
- **Remembered or Forgot:** look at the word, tap to see its meaning, then press 😎 *Remembered* or 😵 *Forgot*. Words you remember come back later and later (tomorrow, in 3 days, then about 2.5× longer each time). Words you forget come back in a few cards and start over.
- **Toughest words ranking 🏆:** shows the words you forget most, from hardest to easiest, with a button to drill the top 20.
- **Add words as you meet them ＋:** one tap from anywhere. They go into *My words* (マイ単語) unless you pick another deck.
- **Categories, sorted automatically:** 💼 Business, 💗 Feelings & people, 🧠 Thinking & logic, 🎭 Idioms, 🏠 Everyday. New words are put into a category automatically from their meaning (you can change it). Tap a category on the home screen to focus on it.
- **Start screen with a "Word for you" 🐕:** every time you open the app, Kuromame greets you with a word picked for you (words you keep forgetting come up most) and an example sentence starring Kuromame. Tap **Start learning with Kuromame** to jump straight into today's cards.
- **Walk streak with Kuromame 🐾:** study at least one word a day to keep your walk going. You earn ranks (First walk → Puppy steps → Good boy! → … → Kuromame's hero), see a 4-week paw-print calendar, and every 7 days in a row earns a 🦴 treat (max 2). Miss a day and Kuromame eats a treat to save your streak.
- **About 1,000 starter words:** each language has a 100-word starter deck plus Business, Feelings & people, Thinking & logic, and Idioms decks (about 100 words each; English words come with IPA pronunciation). New words per day are shared across all decks of a language (20 by default).
- **Quiet bilingual hint:** after you flip a card, the closest word in your other language appears in small grey text (English on Japanese cards, Japanese on English cards), so the two words link up in your mind without taking over. You can set it for your own words too.
- **100-word templates** for each language to try the app with.
- Furigana with `漢字[かんじ]`, 🔊 audio, decks you can share as `.csv`, and backup/restore in Settings.
- **Works offline** and installs on iPhone like an app.
- **Accounts:** log in with a username and password to sync between laptop and phone (optional, see below).
- **No account needed:** everything is saved on your device.

## Try it on your computer

Download the files and double-click `index.html`. (Offline mode and sync only work once the app is published, below.)

## Publish it free with GitHub Pages

1. Free GitHub accounts can only publish **public** repositories. In the repository, open **Settings → General**, scroll to **Danger Zone**, choose **Change visibility → Public**.
2. Open **Settings → Pages**. Under **Build and deployment → Source**, choose **Deploy from a branch**, pick **main** and **/ (root)**, then **Save**.
3. After a minute the page shows your link: `https://<your-username>.github.io/bilingual-flashcards/`.

## Install it on iPhone

1. Open the link above in **Safari** (it must be Safari).
2. Tap the **Share** button (the square with an arrow), scroll down, tap **Add to Home Screen**, then **Add**.
3. Kuromame appears on your home screen. The app opens full-screen and works offline.

On a laptop, Chrome and Edge show an install icon in the address bar; in Safari on a Mac use **File → Add to Dock**. You can also just bookmark the link.

> Note: on iPhone, the home-screen app keeps its own storage, separate from Safari. Log in inside the installed app.

## Turn on accounts (log in to sync between devices)

Each device saves your words and progress on its own. With an account, people log in with a **username and password** (or an email address) on their laptop and phone, and their words, progress, streak and photocards stay the same on both. Accounts and data are stored in a free Google Firebase project. Each person can only read and write their own data.

**One-time setup (about 10 minutes):**

1. Go to [console.firebase.google.com](https://console.firebase.google.com), sign in with a Google account and click **Create a project** (any name, e.g. `mamemorise`; you can turn Google Analytics off).
2. In the left menu open **Build → Authentication → Get started**. On the **Sign-in method** tab choose **Email/Password**, switch on the first **Enable** toggle (leave "Email link" off) and click **Save**.
3. Open **Build → Firestore Database → Create database**. Pick a location near you (e.g. `europe-west2` London or `asia-northeast1` Tokyo) and start in **production mode**.
4. Open the Firestore **Rules** tab, replace everything with the rules below and click **Publish**:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid} {
         allow get: if request.auth != null && request.auth.uid == uid;
         allow create, update: if request.auth != null && request.auth.uid == uid
           && request.resource.data.keys().hasOnly(['data', 'updated'])
           && request.resource.data.data is string
           && request.resource.data.data.size() < 900000;
       }
     }
   }
   ```

5. Click the gear ⚙ → **Project settings**. Under **Your apps** click the web icon **</>**, give it a nickname and click **Register app**. You'll see a `firebaseConfig` block.
6. Copy `projectId` and `apiKey` into `js/sync-config.js`. These two values are not secret: they only name the project, and the login plus the rules above decide who can read and write what.

**Using it:** open the side bar → **Log in** (or **Settings → Account**). Tap **Create account** once, then log in with the same username and password on every other device. From then on they sync by themselves whenever you open the app or study. Whatever was already on a device is merged into the account the first time you log in there.

Usernames are 3 to 20 letters, numbers, dots, dashes or underscores. A forgotten password can't be reset for a username account, so keep it safe. (The Firebase console under **Authentication → Users** lists accounts and can delete one.)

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
| `js/starter-decks.js` | The two 100-word templates, their categories and English pronunciation |
| `js/decks/*.js` | Extra starter decks (business, feelings, thinking, idioms) for each language; add a file here and a `<script>` tag in `index.html` to ship more |
| `js/equivalents.js` | The other-language equivalent of every starter word |
| `js/kuromame-words.js` | Kuromame example sentences for the "Word for you" start screen |
| `js/ipa.js` | The pronunciation-symbol guide |
| `js/sync.js`, `js/sync-config.js` | Accounts and sync between devices |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and the home-screen app (bump `VERSION` in `sw.js` after changing files) |
