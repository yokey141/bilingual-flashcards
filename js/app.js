/* Bilingual Flashcards — a small, dependency-free flashcard app.
 * Everything is stored in the browser (localStorage). No server needed.
 */
(function () {
  "use strict";

  // ---------- Storage ----------
  const KEY = {
    decks: "bf.v1.decks",
    progress: "bf.v1.progress",
    settings: "bf.v1.settings",
    daily: "bf.v1.daily",
  };
  const DAY = 24 * 60 * 60 * 1000;

  const DEFAULT_SETTINGS = {
    uiLang: (navigator.language || "en").toLowerCase().startsWith("ja") ? "ja" : "en",
    direction: "ja-en", // ja-en | en-ja | both
    furigana: "always", // always | answer | never
    newPerDay: 20,
    autoSpeak: false,
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      toast(t("toast.saveFailed"));
    }
  }

  let decks = load(KEY.decks, null);
  let progress = load(KEY.progress, {});
  let settings = Object.assign({}, DEFAULT_SETTINGS, load(KEY.settings, {}));

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function starterDecks() {
    return (window.STARTER_DECKS || []).map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description || "",
      cards: d.cards.map((c, i) => ({ id: d.id + "-" + i, ja: c[0], en: c[1], exJa: c[2] || "", exEn: c[3] || "", notes: c[4] || "" })),
    }));
  }

  if (!Array.isArray(decks)) {
    decks = starterDecks();
    save(KEY.decks, decks);
  }

  const saveDecks = () => save(KEY.decks, decks);
  const saveProgress = () => save(KEY.progress, progress);
  const saveSettings = () => save(KEY.settings, settings);
  const findDeck = (id) => decks.find((d) => d.id === id);

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  function daily() {
    let dd = load(KEY.daily, null);
    if (!dd || dd.date !== todayStr()) dd = { date: todayStr(), newSeen: {} };
    return dd;
  }
  function markNewSeen(deckId) {
    const dd = daily();
    dd.newSeen[deckId] = (dd.newSeen[deckId] || 0) + 1;
    save(KEY.daily, dd);
  }

  // ---------- Text helpers ----------
  const KANJI = "[\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF々〆ヵヶ]+";
  const FURI_RE = new RegExp("(" + KANJI + ")\\[([^\\]]+)\\]", "g");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  // 日本[にほん] -> <ruby>日本<rt>にほん</rt></ruby>
  function ruby(s) {
    return esc(s).replace(FURI_RE, "<ruby>$1<rt>$2</rt></ruby>");
  }
  // Text with kanji only (no readings)
  function plainKanji(s) {
    return String(s || "").replace(FURI_RE, "$1");
  }
  // Text with readings instead of kanji (best for speech)
  function plainReading(s) {
    return String(s || "").replace(FURI_RE, "$2");
  }

  // ---------- i18n ----------
  const STR = {
    en: {
      "nav.decks": "Decks",
      "nav.settings": "Settings",
      footer: "Your progress is saved in this browser only. Use Settings → Backup to move it.",
      "home.title": "Your decks",
      "home.intro": "Pick a deck to study. Cards come back just before you would forget them.",
      "home.new": "New",
      "home.due": "Due",
      "home.total": "cards",
      "home.study": "Study",
      "home.edit": "Edit",
      "home.newDeck": "+ New deck",
      "home.importFile": "Import deck file",
      "home.importHelp": "Got a .csv deck from a friend? Import it here.",
      "home.empty": "No decks yet. Create one!",
      "study.showAnswer": "Show answer",
      "study.tap": "Tap the card or press Space",
      "study.again": "Again",
      "study.hard": "Hard",
      "study.good": "Good",
      "study.easy": "Easy",
      "study.left": "{n} left",
      "study.back": "← Decks",
      "study.prompt.ja": "Japanese",
      "study.prompt.en": "English",
      "study.doneTitle": "All done for now!",
      "study.doneText": "You reviewed {n} cards. Come back later for more.",
      "study.nothing": "Nothing to review in this deck right now.",
      "study.nothingHint": "New cards appear each day. You can raise the daily limit in Settings.",
      "study.practice": "Practice all cards anyway",
      "study.min": "<1m",
      "study.d": "{n}d",
      "study.mo": "{n}mo",
      "deck.title": "Edit deck",
      "deck.name": "Deck name",
      "deck.desc": "Description",
      "deck.save": "Save",
      "deck.addCard": "Add a card",
      "deck.editCard": "Edit card",
      "deck.ja": "Japanese",
      "deck.jaHelp": "Add furigana in brackets after kanji: 日本[にほん]語[ご]",
      "deck.en": "English",
      "deck.exJa": "Example sentence (Japanese, optional)",
      "deck.exEn": "Example sentence (English, optional)",
      "deck.notes": "Notes (optional)",
      "deck.add": "Add card",
      "deck.update": "Save changes",
      "deck.cancel": "Cancel",
      "deck.cards": "Cards ({n})",
      "deck.del": "Delete",
      "deck.edit": "Edit",
      "deck.bulk": "Add many cards at once",
      "deck.bulkHelp": "Paste from a spreadsheet or CSV. One card per line: Japanese, English, example (JA), example (EN), notes.",
      "deck.bulkBtn": "Add these cards",
      "deck.export": "Download deck (.csv)",
      "deck.resetProgress": "Reset progress",
      "deck.deleteDeck": "Delete deck",
      "deck.confirmDelete": "Delete this deck and all its cards? This cannot be undone.",
      "deck.confirmReset": "Forget all study progress for this deck?",
      "deck.confirmCard": "Delete this card?",
      "deck.needBoth": "Please fill in both Japanese and English.",
      "deck.preview": "Preview",
      "settings.title": "Settings",
      "settings.ui": "Interface language",
      "settings.direction": "Study direction",
      "settings.dir.ja-en": "Japanese → English",
      "settings.dir.en-ja": "English → Japanese",
      "settings.dir.both": "Both",
      "settings.dirHelp": "\"Both\" studies every card in each direction, tracked separately.",
      "settings.furigana": "Furigana (reading above kanji)",
      "settings.furi.always": "Always show",
      "settings.furi.answer": "Show on answer only",
      "settings.furi.never": "Never show",
      "settings.newPerDay": "New cards per day (per deck)",
      "settings.autoSpeak": "Read cards aloud automatically",
      "settings.on": "On",
      "settings.off": "Off",
      "settings.backup": "Backup",
      "settings.backupHelp": "Download everything (decks + progress) as one file, then load it on another device or browser.",
      "settings.export": "Download backup",
      "settings.import": "Load backup",
      "settings.restore": "Add starter decks again",
      "settings.resetAll": "Erase everything",
      "settings.confirmResetAll": "Erase all decks and progress and start fresh?",
      "settings.confirmImport": "Replace all current decks and progress with this backup?",
      "toast.saved": "Saved",
      "toast.added": "Added {n} card(s)",
      "toast.imported": "Imported \"{name}\" ({n} cards)",
      "toast.bad": "Couldn't read that file",
      "toast.restored": "Starter decks added",
      "toast.saveFailed": "Couldn't save (browser storage full or blocked)",
      "toast.noVoice": "Your browser has no voice for this language",
      "speak": "Play audio",
    },
    ja: {
      "nav.decks": "デッキ",
      "nav.settings": "設定",
      footer: "学習データはこのブラウザ内だけに保存されます。別の端末へは「設定 → バックアップ」で移せます。",
      "home.title": "デッキ一覧",
      "home.intro": "学習するデッキを選んでください。忘れかけた頃にカードが再び出てきます。",
      "home.new": "新規",
      "home.due": "復習",
      "home.total": "枚",
      "home.study": "学習する",
      "home.edit": "編集",
      "home.newDeck": "＋ 新しいデッキ",
      "home.importFile": "デッキを読み込む",
      "home.importHelp": "友達からもらった .csv のデッキはここから読み込めます。",
      "home.empty": "デッキがありません。作ってみましょう！",
      "study.showAnswer": "答えを見る",
      "study.tap": "カードをタップ、またはスペースキー",
      "study.again": "もう一度",
      "study.hard": "難しい",
      "study.good": "正解",
      "study.easy": "簡単",
      "study.left": "残り {n} 枚",
      "study.back": "← デッキ",
      "study.prompt.ja": "日本語",
      "study.prompt.en": "英語",
      "study.doneTitle": "今日の分は終わりです！",
      "study.doneText": "{n} 枚復習しました。また後で来てください。",
      "study.nothing": "今このデッキで復習するカードはありません。",
      "study.nothingHint": "新しいカードは毎日追加されます。1日の枚数は設定で増やせます。",
      "study.practice": "全カードを練習する",
      "study.min": "1分未満",
      "study.d": "{n}日",
      "study.mo": "{n}か月",
      "deck.title": "デッキを編集",
      "deck.name": "デッキ名",
      "deck.desc": "説明",
      "deck.save": "保存",
      "deck.addCard": "カードを追加",
      "deck.editCard": "カードを編集",
      "deck.ja": "日本語",
      "deck.jaHelp": "漢字の後ろに [ ] でふりがな：日本[にほん]語[ご]",
      "deck.en": "英語",
      "deck.exJa": "例文（日本語・任意）",
      "deck.exEn": "例文（英語・任意）",
      "deck.notes": "メモ（任意）",
      "deck.add": "追加",
      "deck.update": "変更を保存",
      "deck.cancel": "キャンセル",
      "deck.cards": "カード（{n} 枚）",
      "deck.del": "削除",
      "deck.edit": "編集",
      "deck.bulk": "まとめて追加",
      "deck.bulkHelp": "スプレッドシートや CSV から貼り付け。1行1枚：日本語, 英語, 例文(日), 例文(英), メモ",
      "deck.bulkBtn": "まとめて追加する",
      "deck.export": "デッキをダウンロード (.csv)",
      "deck.resetProgress": "進捗をリセット",
      "deck.deleteDeck": "デッキを削除",
      "deck.confirmDelete": "このデッキとすべてのカードを削除しますか？元に戻せません。",
      "deck.confirmReset": "このデッキの学習記録を消去しますか？",
      "deck.confirmCard": "このカードを削除しますか？",
      "deck.needBoth": "日本語と英語の両方を入力してください。",
      "deck.preview": "プレビュー",
      "settings.title": "設定",
      "settings.ui": "表示言語",
      "settings.direction": "出題の向き",
      "settings.dir.ja-en": "日本語 → 英語",
      "settings.dir.en-ja": "英語 → 日本語",
      "settings.dir.both": "両方",
      "settings.dirHelp": "「両方」では各カードを両方向で出題し、記録も別々に管理します。",
      "settings.furigana": "ふりがな",
      "settings.furi.always": "常に表示",
      "settings.furi.answer": "答えのときだけ",
      "settings.furi.never": "表示しない",
      "settings.newPerDay": "1日の新規カード数（デッキごと）",
      "settings.autoSpeak": "自動で読み上げる",
      "settings.on": "オン",
      "settings.off": "オフ",
      "settings.backup": "バックアップ",
      "settings.backupHelp": "デッキと学習記録をファイルに保存し、別の端末やブラウザで読み込めます。",
      "settings.export": "バックアップを保存",
      "settings.import": "バックアップを読み込む",
      "settings.restore": "スターターデッキを再追加",
      "settings.resetAll": "すべて消去",
      "settings.confirmResetAll": "すべてのデッキと記録を消去して最初からやり直しますか？",
      "settings.confirmImport": "現在のデッキと記録をこのバックアップで置き換えますか？",
      "toast.saved": "保存しました",
      "toast.added": "{n} 枚追加しました",
      "toast.imported": "「{name}」を読み込みました（{n} 枚）",
      "toast.bad": "ファイルを読み込めませんでした",
      "toast.restored": "スターターデッキを追加しました",
      "toast.saveFailed": "保存できませんでした（ブラウザの保存領域がいっぱいか無効です）",
      "toast.noVoice": "このブラウザにはこの言語の音声がありません",
      "speak": "音声を再生",
    },
  };
  function t(key, vars) {
    let s = (STR[settings.uiLang] || STR.en)[key] || STR.en[key] || key;
    if (vars) Object.keys(vars).forEach((k) => (s = s.split("{" + k + "}").join(vars[k])));
    return s;
  }

  // ---------- UI helpers ----------
  const app = document.getElementById("app");
  let toastTimer;
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }
  function applyChrome() {
    document.documentElement.lang = settings.uiLang;
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document.getElementById("lang-toggle").textContent = settings.uiLang === "ja" ? "English" : "日本語";
  }
  document.getElementById("lang-toggle").addEventListener("click", () => {
    settings.uiLang = settings.uiLang === "ja" ? "en" : "ja";
    saveSettings();
    applyChrome();
    render();
  });

  function download(filename, text, type) {
    const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }
  function pickFile(accept, cb) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => cb(String(reader.result), f.name);
      reader.readAsText(f, "utf-8");
    };
    input.click();
  }

  // ---------- Speech ----------
  function speak(text, lang) {
    if (!("speechSynthesis" in window) || !text) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "ja" ? "ja-JP" : "en-US";
    const voices = synth.getVoices();
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    else if (voices.length) toast(t("toast.noVoice"));
    u.rate = lang === "ja" ? 0.9 : 1;
    synth.speak(u);
  }
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();

  // ---------- CSV ----------
  function parseDelimited(text) {
    text = text.replace(/^﻿/, "");
    const firstLine = text.split(/\r?\n/)[0] || "";
    const delim = firstLine.includes("\t") ? "\t" : ",";
    const rows = [];
    let row = [];
    let field = "";
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else inQ = false;
        } else field += c;
      } else if (c === '"' && field === "") inQ = true;
      else if (c === delim) {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else field += c;
    }
    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }
    const cleaned = rows.map((r) => r.map((x) => x.trim())).filter((r) => r[0] && r[1]);
    if (cleaned.length && /^(japanese|日本語|front|表)$/i.test(cleaned[0][0])) cleaned.shift();
    return cleaned.map((r) => ({ id: uid(), ja: r[0], en: r[1], exJa: r[2] || "", exEn: r[3] || "", notes: r[4] || "" }));
  }
  function csvCell(s) {
    s = String(s || "");
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function deckToCsv(deck) {
    const lines = [["japanese", "english", "example_ja", "example_en", "notes"].join(",")];
    deck.cards.forEach((c) => lines.push([c.ja, c.en, c.exJa, c.exEn, c.notes].map(csvCell).join(",")));
    return "﻿" + lines.join("\r\n") + "\r\n";
  }

  // ---------- Spaced repetition (simplified SM-2) ----------
  function dirsFor() {
    return settings.direction === "both" ? ["ja-en", "en-ja"] : [settings.direction];
  }
  const pkey = (deckId, cardId, dir) => deckId + "|" + cardId + "|" + dir;

  function deckCounts(deck) {
    const now = Date.now();
    let due = 0;
    let fresh = 0;
    deck.cards.forEach((c) =>
      dirsFor().forEach((dir) => {
        const p = progress[pkey(deck.id, c.id, dir)];
        if (!p) fresh++;
        else if (p.due <= now) due++;
      })
    );
    const left = Math.max(0, settings.newPerDay - (daily().newSeen[deck.id] || 0));
    return { due, fresh: Math.min(fresh, left), total: deck.cards.length };
  }

  // Returns the new scheduling state if the card is graded with `grade` (0..3)
  function schedule(p, grade) {
    const s = p ? Object.assign({}, p) : { reps: 0, interval: 0, ease: 2.5, lapses: 0 };
    const now = Date.now();
    if (grade === 0) {
      if (s.reps > 0) s.lapses++;
      s.reps = 0;
      s.interval = 0;
      s.ease = Math.max(1.3, s.ease - 0.2);
      s.due = now + 60 * 1000;
      return s;
    }
    let iv;
    if (s.reps === 0) iv = grade === 1 ? 1 : grade === 2 ? 2 : 4;
    else if (s.reps === 1 && grade === 2) iv = Math.max(3, s.interval + 1);
    else if (grade === 1) iv = Math.max(1, Math.round(s.interval * 1.2));
    else if (grade === 2) iv = Math.max(s.interval + 1, Math.round(s.interval * s.ease));
    else iv = Math.max(s.interval + 2, Math.round(s.interval * s.ease * 1.3));
    if (s.reps === 0 && grade === 3) iv = 4;
    if (grade === 1) s.ease = Math.max(1.3, s.ease - 0.15);
    if (grade === 3) s.ease = s.ease + 0.15;
    s.interval = iv;
    s.reps++;
    s.due = startOfToday() + iv * DAY;
    return s;
  }
  function fmtInterval(s) {
    if (s.interval === 0) return t("study.min");
    if (s.interval < 31) return t("study.d", { n: s.interval });
    return t("study.mo", { n: Math.round(s.interval / 30) });
  }

  // ---------- Study session ----------
  let session = null;

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildSession(deck, practiceAll) {
    const now = Date.now();
    const due = [];
    const fresh = [];
    deck.cards.forEach((c) =>
      dirsFor().forEach((dir) => {
        const key = pkey(deck.id, c.id, dir);
        const p = progress[key];
        const item = { card: c, dir, key, isNew: !p };
        if (practiceAll) due.push(item);
        else if (!p) fresh.push(item);
        else if (p.due <= now) due.push(item);
      })
    );
    let queue;
    if (practiceAll) queue = shuffle(due);
    else {
      const left = Math.max(0, settings.newPerDay - (daily().newSeen[deck.id] || 0));
      due.sort((a, b) => progress[a.key].due - progress[b.key].due);
      // Mix new cards in among the reviews so sessions don't end with only new cards
      const newOnes = fresh.slice(0, left);
      queue = due.slice();
      newOnes.forEach((item, i) => {
        const pos = Math.min(queue.length, Math.round(((i + 1) * queue.length) / (newOnes.length + 1)) + i);
        queue.splice(pos, 0, item);
      });
    }
    return { deck, queue, done: 0, total: queue.length, flipped: false, practice: !!practiceAll };
  }

  function furiClass(flipped) {
    if (settings.furigana === "never") return "hide-furigana";
    if (settings.furigana === "answer" && !flipped) return "hide-furigana";
    return "";
  }

  function renderStudy(deckId, practiceAll) {
    const deck = findDeck(deckId);
    if (!deck) return renderNotFound();
    if (!session || session.deck !== deck || session.practice !== !!practiceAll) session = buildSession(deck, practiceAll);
    const s = session;
    const top =
      '<div class="study-top"><a class="btn" href="#/">' + esc(t("study.back")) + "</a>" +
      '<div class="progress"><div style="width:' + (s.total ? Math.round((s.done / s.total) * 100) : 100) + '%"></div></div>' +
      '<span class="muted">' + esc(t("study.left", { n: s.queue.length })) + "</span></div>";

    if (!s.queue.length) {
      if (s.total === 0) {
        app.innerHTML = top +
          '<div class="done panel"><div class="big">🌸</div><h2>' + esc(t("study.nothing")) + "</h2><p class=\"muted\">" + esc(t("study.nothingHint")) + "</p>" +
          (deck.cards.length ? '<a class="btn btn-primary" href="#/practice/' + encodeURIComponent(deck.id) + '">' + esc(t("study.practice")) + "</a>" : "") +
          "</div>";
      } else {
        app.innerHTML = top +
          '<div class="done panel"><div class="big">🎉</div><h2>' + esc(t("study.doneTitle")) + "</h2><p class=\"muted\">" + esc(t("study.doneText", { n: s.done })) + "</p>" +
          '<a class="btn btn-primary" href="#/">' + esc(t("study.back")) + "</a></div>";
      }
      session = null;
      return;
    }

    const item = s.queue[0];
    const c = item.card;
    const jaFirst = item.dir === "ja-en";
    const jaHtml = '<div class="ja" lang="ja">' + ruby(c.ja) + "</div>";
    const enHtml = '<div class="en" lang="en">' + esc(c.en) + "</div>";
    const speakBtn = (lang) => '<button class="speak" type="button" data-speak="' + lang + '" title="' + esc(t("speak")) + '" aria-label="' + esc(t("speak")) + '">🔊</button>';

    let inner = '<div class="prompt-label">' + esc(t(jaFirst ? "study.prompt.ja" : "study.prompt.en")) + "</div>" +
      (jaFirst ? jaHtml + speakBtn("ja") : enHtml + speakBtn("en"));
    if (s.flipped) {
      inner += "<hr>" + (jaFirst ? enHtml + speakBtn("en") : jaHtml + speakBtn("ja"));
      if (c.exJa || c.exEn) {
        inner += '<div class="example">' + (c.exJa ? '<div class="ex-ja" lang="ja">' + ruby(c.exJa) + "</div>" : "") + (c.exEn ? "<div>" + esc(c.exEn) + "</div>" : "") + "</div>";
      }
      if (c.notes) inner += '<div class="notes">' + esc(c.notes) + "</div>";
    } else {
      inner += '<div class="tap-hint">' + esc(t("study.tap")) + "</div>";
    }

    let controls;
    if (!s.flipped) {
      controls = '<button class="btn-primary show-btn" id="show" type="button">' + esc(t("study.showAnswer")) + "</button>";
    } else {
      const p = progress[item.key];
      const names = ["again", "hard", "good", "easy"];
      controls = '<div class="grades">' + names.map((n, g) =>
        '<button type="button" class="g-' + n + '" data-grade="' + g + '">' + esc(t("study." + n)) +
        "<small>" + esc(fmtInterval(schedule(p, g))) + '</small><span class="kbd">' + (g + 1) + "</span></button>"
      ).join("") + "</div>";
    }

    app.innerHTML = top + '<div class="flashcard ' + furiClass(s.flipped) + '" id="card">' + inner + "</div>" + controls;

    const say = (lang) => speak(lang === "ja" ? plainReading(c.ja) : c.en, lang);
    app.querySelectorAll("[data-speak]").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        say(b.dataset.speak);
      })
    );
    const flip = () => {
      if (s.flipped) return;
      s.flipped = true;
      renderStudy(deckId, practiceAll);
      if (settings.autoSpeak) say(jaFirst ? "en" : "ja");
    };
    document.getElementById("card").addEventListener("click", flip);
    const showBtn = document.getElementById("show");
    if (showBtn) showBtn.addEventListener("click", flip);
    app.querySelectorAll("[data-grade]").forEach((b) => b.addEventListener("click", () => grade(Number(b.dataset.grade))));

    if (!s.flipped && settings.autoSpeak && s.lastSpoken !== item) {
      s.lastSpoken = item;
      say(jaFirst ? "ja" : "en");
    }

    function grade(g) {
      const wasNew = !progress[item.key];
      if (!s.practice) {
        progress[item.key] = schedule(progress[item.key], g);
        saveProgress();
        if (wasNew) markNewSeen(deck.id);
      }
      s.queue.shift();
      if (g === 0) {
        // Show it again a few cards later in this session
        s.queue.splice(Math.min(3, s.queue.length), 0, item);
      } else {
        s.done++;
      }
      s.flipped = false;
      renderStudy(deckId, practiceAll);
    }
    s.keyHandler = (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (!s.flipped && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        flip();
      } else if (s.flipped && ["1", "2", "3", "4"].includes(e.key)) {
        grade(Number(e.key) - 1);
      }
    };
  }

  document.addEventListener("keydown", (e) => {
    if (session && session.keyHandler && /^#\/(study|practice)\//.test(location.hash)) session.keyHandler(e);
  });

  // ---------- Home ----------
  function renderHome() {
    session = null;
    let html = "<h1>" + esc(t("home.title")) + '</h1><p class="muted">' + esc(t("home.intro")) + "</p>";
    html += '<div class="row" style="margin-bottom:14px"><button class="btn-primary" id="new-deck" type="button">' + esc(t("home.newDeck")) +
      '</button><button id="import-deck" type="button" title="' + esc(t("home.importHelp")) + '">' + esc(t("home.importFile")) + "</button></div>";
    if (!decks.length) html += '<p class="muted">' + esc(t("home.empty")) + "</p>";
    html += '<div class="deck-list">' + decks.map((d) => {
      const c = deckCounts(d);
      return '<div class="deck"><div class="deck-info"><div class="deck-name">' + esc(d.name) + "</div>" +
        (d.description ? '<div class="deck-desc">' + esc(d.description) + "</div>" : "") +
        '<div class="counts"><span class="count-new">' + esc(t("home.new")) + " " + c.fresh + '</span><span class="count-due">' + esc(t("home.due")) + " " + c.due +
        '</span><span class="count-total">' + c.total + " " + esc(t("home.total")) + "</span></div></div>" +
        '<div class="row"><a class="btn" href="#/deck/' + encodeURIComponent(d.id) + '">' + esc(t("home.edit")) + "</a>" +
        '<a class="btn btn-primary" href="#/study/' + encodeURIComponent(d.id) + '">' + esc(t("home.study")) + "</a></div></div>";
    }).join("") + "</div>";
    app.innerHTML = html;

    document.getElementById("new-deck").addEventListener("click", () => {
      const d = { id: uid(), name: settings.uiLang === "ja" ? "新しいデッキ" : "New deck", description: "", cards: [] };
      decks.push(d);
      saveDecks();
      location.hash = "#/deck/" + encodeURIComponent(d.id);
    });
    document.getElementById("import-deck").addEventListener("click", () =>
      pickFile(".csv,.tsv,.txt,text/csv", (text, filename) => {
        const cards = parseDelimited(text);
        if (!cards.length) return toast(t("toast.bad"));
        const name = filename.replace(/\.(csv|tsv|txt)$/i, "");
        decks.push({ id: uid(), name, description: "", cards });
        saveDecks();
        toast(t("toast.imported", { name, n: cards.length }));
        render();
      })
    );
  }

  // ---------- Deck editor ----------
  function renderDeck(deckId) {
    session = null;
    const deck = findDeck(deckId);
    if (!deck) return renderNotFound();
    let editingId = null;

    function cardForm() {
      return '<div class="panel" id="card-form"><h2 style="margin-top:0" id="form-title">' + esc(t("deck.addCard")) + "</h2>" +
        '<div class="grid2"><div><label for="f-ja">' + esc(t("deck.ja")) + '</label><input type="text" id="f-ja" lang="ja" autocomplete="off"><div class="help">' + esc(t("deck.jaHelp")) + "</div></div>" +
        '<div><label for="f-en">' + esc(t("deck.en")) + '</label><input type="text" id="f-en" lang="en" autocomplete="off"></div></div>' +
        '<div class="grid2"><div><label for="f-exja">' + esc(t("deck.exJa")) + '</label><input type="text" id="f-exja" lang="ja" autocomplete="off"></div>' +
        '<div><label for="f-exen">' + esc(t("deck.exEn")) + '</label><input type="text" id="f-exen" lang="en" autocomplete="off"></div></div>' +
        '<label for="f-notes">' + esc(t("deck.notes")) + '</label><input type="text" id="f-notes" autocomplete="off">' +
        '<div class="help">' + esc(t("deck.preview")) + ': <span id="f-preview" lang="ja" style="font-size:1.2rem"></span></div>' +
        '<div class="row" style="margin-top:12px"><button class="btn-primary" id="f-save" type="button">' + esc(t("deck.add")) + '</button><button id="f-cancel" type="button" hidden>' + esc(t("deck.cancel")) + "</button></div></div>";
    }

    function cardRows() {
      return deck.cards.map((c) =>
        '<tr><td class="ja-cell" lang="ja">' + ruby(c.ja) + "</td><td>" + esc(c.en) +
        (c.exJa ? '<div class="help" lang="ja">' + esc(plainKanji(c.exJa)) + "</div>" : "") +
        '</td><td class="actions"><button type="button" data-edit="' + esc(c.id) + '">' + esc(t("deck.edit")) + '</button> <button type="button" class="btn-danger" data-del="' + esc(c.id) + '">' + esc(t("deck.del")) + "</button></td></tr>"
      ).join("");
    }

    app.innerHTML =
      '<div class="row"><a class="btn" href="#/">' + esc(t("study.back")) + '</a><span class="spacer"></span><a class="btn btn-primary" href="#/study/' + encodeURIComponent(deck.id) + '">' + esc(t("home.study")) + "</a></div>" +
      "<h1>" + esc(t("deck.title")) + "</h1>" +
      '<div class="panel"><label for="d-name">' + esc(t("deck.name")) + '</label><input type="text" id="d-name" value="' + esc(deck.name) + '">' +
      '<label for="d-desc">' + esc(t("deck.desc")) + '</label><input type="text" id="d-desc" value="' + esc(deck.description || "") + '">' +
      '<div class="row" style="margin-top:12px"><button id="d-save" type="button">' + esc(t("deck.save")) + "</button></div></div>" +
      "<h2></h2>" + cardForm() +
      "<details class=\"panel\" style=\"margin-top:12px\"><summary>" + esc(t("deck.bulk")) + '</summary><p class="help">' + esc(t("deck.bulkHelp")) + "</p>" +
      '<textarea id="bulk" lang="ja" placeholder="猫[ねこ],Cat\n犬[いぬ],Dog"></textarea><div class="row" style="margin-top:8px"><button id="bulk-add" type="button">' + esc(t("deck.bulkBtn")) + "</button></div></details>" +
      '<h2 id="card-count">' + esc(t("deck.cards", { n: deck.cards.length })) + '</h2><table class="card-table"><tbody id="rows">' + cardRows() + "</tbody></table>" +
      '<div class="row" style="margin-top:24px"><button id="export" type="button">' + esc(t("deck.export")) + '</button><button id="reset" type="button">' + esc(t("deck.resetProgress")) +
      '</button><span class="spacer"></span><button id="delete" type="button" class="btn-danger">' + esc(t("deck.deleteDeck")) + "</button></div>";

    const $ = (id) => document.getElementById(id);
    const fields = { ja: $("f-ja"), en: $("f-en"), exJa: $("f-exja"), exEn: $("f-exen"), notes: $("f-notes") };
    const updatePreview = () => ($("f-preview").innerHTML = ruby(fields.ja.value));
    fields.ja.addEventListener("input", updatePreview);

    function refreshRows() {
      $("rows").innerHTML = cardRows();
      $("card-count").textContent = t("deck.cards", { n: deck.cards.length });
    }
    function resetForm() {
      editingId = null;
      Object.values(fields).forEach((f) => (f.value = ""));
      $("form-title").textContent = t("deck.addCard");
      $("f-save").textContent = t("deck.add");
      $("f-cancel").hidden = true;
      updatePreview();
    }

    $("d-save").addEventListener("click", () => {
      deck.name = $("d-name").value.trim() || deck.name;
      deck.description = $("d-desc").value.trim();
      saveDecks();
      toast(t("toast.saved"));
    });
    $("f-save").addEventListener("click", () => {
      const v = {};
      Object.keys(fields).forEach((k) => (v[k] = fields[k].value.trim()));
      if (!v.ja || !v.en) return toast(t("deck.needBoth"));
      if (editingId) {
        Object.assign(deck.cards.find((c) => c.id === editingId), v);
        toast(t("toast.saved"));
      } else {
        deck.cards.push(Object.assign({ id: uid() }, v));
        toast(t("toast.added", { n: 1 }));
      }
      saveDecks();
      resetForm();
      refreshRows();
      fields.ja.focus();
    });
    Object.values(fields).forEach((f) =>
      f.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) $("f-save").click();
      })
    );
    $("f-cancel").addEventListener("click", resetForm);
    $("rows").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.edit) {
        const c = deck.cards.find((x) => x.id === btn.dataset.edit);
        if (!c) return;
        editingId = c.id;
        Object.keys(fields).forEach((k) => (fields[k].value = c[k] || ""));
        $("form-title").textContent = t("deck.editCard");
        $("f-save").textContent = t("deck.update");
        $("f-cancel").hidden = false;
        updatePreview();
        $("card-form").scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (btn.dataset.del) {
        if (!confirm(t("deck.confirmCard"))) return;
        deck.cards = deck.cards.filter((x) => x.id !== btn.dataset.del);
        Object.keys(progress).forEach((k) => {
          if (k.startsWith(deck.id + "|" + btn.dataset.del + "|")) delete progress[k];
        });
        saveDecks();
        saveProgress();
        if (editingId === btn.dataset.del) resetForm();
        refreshRows();
      }
    });
    $("bulk-add").addEventListener("click", () => {
      const cards = parseDelimited($("bulk").value);
      if (!cards.length) return toast(t("toast.bad"));
      deck.cards.push(...cards);
      saveDecks();
      $("bulk").value = "";
      refreshRows();
      toast(t("toast.added", { n: cards.length }));
    });
    $("export").addEventListener("click", () => download(deck.name.replace(/[\\/:*?"<>|]/g, "_") + ".csv", deckToCsv(deck), "text/csv;charset=utf-8"));
    $("reset").addEventListener("click", () => {
      if (!confirm(t("deck.confirmReset"))) return;
      Object.keys(progress).forEach((k) => {
        if (k.startsWith(deck.id + "|")) delete progress[k];
      });
      saveProgress();
      toast(t("toast.saved"));
    });
    $("delete").addEventListener("click", () => {
      if (!confirm(t("deck.confirmDelete"))) return;
      decks = decks.filter((d) => d !== deck);
      Object.keys(progress).forEach((k) => {
        if (k.startsWith(deck.id + "|")) delete progress[k];
      });
      saveDecks();
      saveProgress();
      location.hash = "#/";
    });
  }

  // ---------- Settings ----------
  function seg(name, options, current) {
    return '<div class="seg" data-seg="' + name + '">' + options.map((o) =>
      '<button type="button" data-val="' + esc(o[0]) + '" class="' + (String(current) === String(o[0]) ? "on" : "") + '">' + esc(o[1]) + "</button>"
    ).join("") + "</div>";
  }

  function renderSettings() {
    session = null;
    app.innerHTML = "<h1>" + esc(t("settings.title")) + '</h1><div class="panel">' +
      '<div class="setting"><div class="title">' + esc(t("settings.ui")) + "</div>" + seg("uiLang", [["en", "English"], ["ja", "日本語"]], settings.uiLang) + "</div>" +
      '<div class="setting"><div class="title">' + esc(t("settings.direction")) + "</div>" +
      seg("direction", [["ja-en", t("settings.dir.ja-en")], ["en-ja", t("settings.dir.en-ja")], ["both", t("settings.dir.both")]], settings.direction) +
      '<div class="help">' + esc(t("settings.dirHelp")) + "</div></div>" +
      '<div class="setting"><div class="title">' + esc(t("settings.furigana")) + "</div>" +
      seg("furigana", [["always", t("settings.furi.always")], ["answer", t("settings.furi.answer")], ["never", t("settings.furi.never")]], settings.furigana) + "</div>" +
      '<div class="setting"><div class="title">' + esc(t("settings.newPerDay")) + '</div><input type="number" id="s-new" min="0" max="500" style="max-width:120px" value="' + settings.newPerDay + '"></div>' +
      '<div class="setting"><div class="title">' + esc(t("settings.autoSpeak")) + "</div>" + seg("autoSpeak", [["true", t("settings.on")], ["false", t("settings.off")]], settings.autoSpeak) + "</div>" +
      "</div>" +
      "<h2>" + esc(t("settings.backup")) + '</h2><div class="panel"><p class="help" style="margin-top:0">' + esc(t("settings.backupHelp")) + "</p>" +
      '<div class="row"><button id="s-export" type="button">' + esc(t("settings.export")) + '</button><button id="s-import" type="button">' + esc(t("settings.import")) + "</button></div>" +
      '<div class="row" style="margin-top:16px"><button id="s-restore" type="button">' + esc(t("settings.restore")) + '</button><span class="spacer"></span><button id="s-reset" type="button" class="btn-danger">' + esc(t("settings.resetAll")) + "</button></div></div>";

    app.querySelectorAll("[data-seg]").forEach((el) =>
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        const name = el.dataset.seg;
        let val = b.dataset.val;
        if (name === "autoSpeak") val = val === "true";
        settings[name] = val;
        saveSettings();
        applyChrome();
        renderSettings();
      })
    );
    document.getElementById("s-new").addEventListener("change", (e) => {
      const n = Math.max(0, Math.min(500, parseInt(e.target.value, 10) || 0));
      settings.newPerDay = n;
      e.target.value = n;
      saveSettings();
      toast(t("toast.saved"));
    });
    document.getElementById("s-export").addEventListener("click", () => {
      const data = { app: "bilingual-flashcards", version: 1, exportedAt: new Date().toISOString(), decks, progress, settings };
      download("flashcards-backup-" + todayStr() + ".json", JSON.stringify(data, null, 2), "application/json");
    });
    document.getElementById("s-import").addEventListener("click", () =>
      pickFile(".json,application/json", (text) => {
        let data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          return toast(t("toast.bad"));
        }
        if (!data || !Array.isArray(data.decks)) return toast(t("toast.bad"));
        if (!confirm(t("settings.confirmImport"))) return;
        decks = data.decks;
        progress = data.progress || {};
        if (data.settings) settings = Object.assign({}, DEFAULT_SETTINGS, data.settings);
        saveDecks();
        saveProgress();
        saveSettings();
        applyChrome();
        toast(t("toast.saved"));
        location.hash = "#/";
      })
    );
    document.getElementById("s-restore").addEventListener("click", () => {
      starterDecks().forEach((sd) => {
        if (!findDeck(sd.id)) decks.push(sd);
      });
      saveDecks();
      toast(t("toast.restored"));
    });
    document.getElementById("s-reset").addEventListener("click", () => {
      if (!confirm(t("settings.confirmResetAll"))) return;
      decks = starterDecks();
      progress = {};
      localStorage.removeItem(KEY.daily);
      saveDecks();
      saveProgress();
      location.hash = "#/";
      render();
    });
  }

  function renderNotFound() {
    app.innerHTML = '<p class="muted">Not found / 見つかりません</p><a class="btn" href="#/">' + esc(t("study.back")) + "</a>";
  }

  // ---------- Router ----------
  function render() {
    const h = location.hash || "#/";
    let m;
    if ((m = h.match(/^#\/study\/(.+)$/))) renderStudy(decodeURIComponent(m[1]), false);
    else if ((m = h.match(/^#\/practice\/(.+)$/))) renderStudy(decodeURIComponent(m[1]), true);
    else if ((m = h.match(/^#\/deck\/(.+)$/))) renderDeck(decodeURIComponent(m[1]));
    else if (h === "#/settings") renderSettings();
    else renderHome();
  }
  window.addEventListener("hashchange", () => {
    session = null;
    render();
    window.scrollTo(0, 0);
  });

  applyChrome();
  render();
})();
