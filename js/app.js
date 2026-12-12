/* mamemorise (Kuromame + memorise) — keep your Japanese and English sharp.
 * Two modes: 日本語 mode (Japanese words explained in Japanese) and
 * English mode (English words explained in English).
 * Everything is stored in the browser (localStorage). No server needed.
 */
(function () {
  "use strict";

  // ---------- Storage ----------
  const KEY = {
    decks: "bf.v2.decks",
    progress: "bf.v2.progress",
    settings: "bf.v2.settings",
    daily: "bf.v2.daily",
    stats: "bf.v2.stats",
    sessions: "bf.v2.sessions",
    tomb: "bf.v2.tomb",
    sync: "bf.v2.sync",
    cards: "bf.v2.cards",
  };
  const DAY = 24 * 60 * 60 * 1000;
  const LANGS = ["ja", "en"];

  const DEFAULT_SETTINGS = {
    mode: (navigator.language || "en").toLowerCase().startsWith("ja") ? "ja" : "en",
    newPerDay: 20,
    readingOnFront: false, // Japanese mode: show the reading before you flip
    autoSpeak: false,
    sound: true, // playful button sounds
    cat: "all", // category filter on the home screen
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  const SYNCED_KEYS = [KEY.decks, KEY.progress, KEY.stats, KEY.tomb];
  var syncReady = false; // becomes true once the sync code below has loaded
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      toast(t("toast.saveFailed"));
    }
    if (SYNCED_KEYS.indexOf(key) >= 0 && syncReady) scheduleSync();
  }

  let decks = load(KEY.decks, null);
  let progress = load(KEY.progress, {});
  let settings = Object.assign({}, DEFAULT_SETTINGS, load(KEY.settings, {}));
  let stats = Object.assign({ streak: 0, best: 0, last: null, days: [] }, load(KEY.stats, {}));
  let tomb = load(KEY.tomb, {}); // when things were deleted, so sync doesn't bring them back
  const bury = (key) => (tomb[key] = Date.now());
  const saveTomb = () => save(KEY.tomb, tomb);

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ---------- Categories ----------
  // Words are sorted into categories automatically from what they mean.
  // The guess uses keyword lists below; you can always change it by hand.
  const CATEGORIES = ["business", "feelings", "thinking", "idioms", "daily"];
  const CAT_ICON = { business: "briefcase", feelings: "heart", thinking: "brain", idioms: "idioms", daily: "house" };
  // ---------- Icons: hand-drawn style, in Kuromame's colours (replace emoji) ----------
  const ICO_INK = "#161618", ICO_PINK = "#f2729c", ICO_SOFT = "#fbd5e2", ICO_GREY = "#8a8a90";
  const ICONS = {
    paw: '<ellipse cx="12" cy="16" rx="5.2" ry="4.4" fill="currentColor"/><ellipse cx="5.6" cy="10.4" rx="2.1" ry="2.7" fill="currentColor" transform="rotate(-20 5.6 10.4)"/><ellipse cx="9.6" cy="6.6" rx="2.1" ry="2.8" fill="currentColor"/><ellipse cx="14.4" cy="6.6" rx="2.1" ry="2.8" fill="currentColor"/><ellipse cx="18.4" cy="10.4" rx="2.1" ry="2.7" fill="currentColor" transform="rotate(20 18.4 10.4)"/>',
    bone: '<path d="M7 9.2 L17 9.2 A3 3 0 1 1 19.6 13.8 A3 3 0 1 1 17 18.4 L7 18.4 A3 3 0 1 1 4.4 13.8 A3 3 0 1 1 7 9.2z" transform="rotate(-25 12 13.8) translate(0 -2)" fill="#fff" stroke="' + ICO_INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    speaker: '<path d="M4 9.5h3.6L12.5 5v14l-4.9-4.5H4z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.5 9q2 3 0 6M18.2 6.5q4 5.5 0 11" fill="none" stroke="' + ICO_PINK + '" stroke-width="2" stroke-linecap="round"/>',
    turtle: '<path d="M4 15.5q1-7.5 8-7.5t8 7.5z" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 15.5l1.5-4.5h5l1.5 4.5" fill="none" stroke="' + ICO_INK + '" stroke-width="1.3"/><path d="M20 13.5q3 -0.5 3 1.5t-3 1" fill="' + ICO_GREY + '" stroke="' + ICO_INK + '" stroke-width="1.5"/><path d="M6.5 15.5v3M16.5 15.5v3" stroke="' + ICO_INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M7 6H4.5q0 4 3 4.5M17 6h2.5q0 4-3 4.5" fill="none" stroke="' + ICO_INK + '" stroke-width="1.6"/><path d="M12 14v3M8.5 20h7l-1-3h-5z" fill="' + ICO_SOFT + '" stroke="' + ICO_INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 7.5l1.4 1.2 2.6-2.4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>',
    book: '<path d="M12 6.5q-4-2.5-8.5-1.5v13q4.5-1 8.5 1.5q4-2.5 8.5-1.5V5q-4.5-1-8.5 1.5z" fill="#fff" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6.5v13" stroke="' + ICO_INK + '" stroke-width="1.5"/><path d="M6 9q2.5-.5 4 .6M6 12q2.5-.5 4 .6M14 9.6q1.5-1.1 4-.6" stroke="' + ICO_PINK + '" stroke-width="1.4" stroke-linecap="round" fill="none"/>',
    briefcase: '<rect x="3.5" y="8" width="17" height="11" rx="2.5" fill="' + ICO_GREY + '" stroke="' + ICO_INK + '" stroke-width="1.7"/><path d="M9 8V6.2q0-1.2 1.2-1.2h3.6q1.2 0 1.2 1.2V8" fill="none" stroke="' + ICO_INK + '" stroke-width="1.7"/><path d="M3.5 12.5h17" stroke="' + ICO_INK + '" stroke-width="1.4"/><rect x="10.5" y="11.2" width="3" height="2.6" rx=".6" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.2"/>',
    heart: '<path d="M12 20s-8-4.8-8-10.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15.2 12 20 12 20z" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M7.5 9.5q.5-1.5 2-1.8" stroke="#fff" stroke-width="1.5" stroke-linecap="round" fill="none"/>',
    brain: '<path d="M12 5.5q-2-2-4.5-.5q-2.5.2-3 2.8q-2 1.5-.8 4q-.8 2.6 1.6 3.8q.6 2.8 3.4 2.7q1.6 1.5 3.3 0q1.7 1.5 3.3 0q2.8.1 3.4-2.7q2.4-1.2 1.6-3.8q1.2-2.5-.8-4q-.5-2.6-3-2.8q-2.5-1.5-4.5.5z" fill="' + ICO_SOFT + '" stroke="' + ICO_INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 5.5v12.8M8 9q1.5 1 1 3M16 9q-1.5 1-1 3M7 14q2-.5 3 1M17 14q-2-.5-3 1" fill="none" stroke="' + ICO_INK + '" stroke-width="1.3" stroke-linecap="round"/>',
    idioms: '<path d="M4 6.5q0-2 2-2h12q2 0 2 2v7q0 2-2 2h-7l-4.5 3.8v-3.8H6q-2 0-2-2z" fill="#fff" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 8.5q-1 1 0 2.5M8.5 8.5h1.3v1.6H8.6M13 8.5q-1 1 0 2.5M13 8.5h1.3v1.6h-1.2" fill="none" stroke="' + ICO_PINK + '" stroke-width="1.6" stroke-linecap="round"/>',
    house: '<path d="M4 11L12 4l8 7" fill="none" stroke="' + ICO_INK + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 10v9h12v-9" fill="#fff" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 19v-4.5q2-1.6 4 0V19" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.5"/>',
    party: '<path d="M4 20l4.5-12 7.5 7.5z" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M7 12.5l4.5 4.5" stroke="#fff" stroke-width="1.4"/><circle cx="15" cy="5" r="1.3" fill="' + ICO_INK + '"/><circle cx="20" cy="9" r="1.3" fill="' + ICO_PINK + '"/><path d="M12 7q1-3 3.5-3.5M16.5 12q3-1 3.5-3.5" fill="none" stroke="' + ICO_INK + '" stroke-width="1.5" stroke-linecap="round"/>',
    user: '<circle cx="12" cy="8.5" r="4" fill="' + ICO_GREY + '" stroke="' + ICO_INK + '" stroke-width="1.8"/><path d="M4.5 20.5q0-6.5 7.5-6.5t7.5 6.5z" fill="' + ICO_GREY + '" stroke="' + ICO_INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    gear: '<path d="M12 2.8l1.6 2.3 2.7-.6.6 2.7 2.3 1.6-1.2 2.5 1.2 2.5-2.3 1.6-.6 2.7-2.7-.6L12 21.2l-1.6-2.3-2.7.6-.6-2.7-2.3-1.6L6 12.7 4.8 10.2l2.3-1.6.6-2.7 2.7.6z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="' + ICO_PINK + '"/>',
    map: '<path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z" fill="#fff" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 4.5v13M15 6.5v13" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 14q2.5-4 5-1.5t5.5-3.5" fill="none" stroke="' + ICO_PINK + '" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="1.5 2.2"/><circle cx="17.5" cy="8.6" r="1.7" fill="' + ICO_PINK + '"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    medal1: '<path d="M8 3l2.5 6M16 3l-2.5 6" stroke="' + ICO_PINK + '" stroke-width="3"/><circle cx="12" cy="15" r="6" fill="' + ICO_PINK + '" stroke="' + ICO_INK + '" stroke-width="1.8"/><text x="12" y="18.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff" font-family="sans-serif">1</text>',
    medal2: '<path d="M8 3l2.5 6M16 3l-2.5 6" stroke="' + ICO_GREY + '" stroke-width="3"/><circle cx="12" cy="15" r="6" fill="#d4d4d8" stroke="' + ICO_INK + '" stroke-width="1.8"/><text x="12" y="18.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="' + ICO_INK + '" font-family="sans-serif">2</text>',
    medal3: '<path d="M8 3l2.5 6M16 3l-2.5 6" stroke="' + ICO_INK + '" stroke-width="3"/><circle cx="12" cy="15" r="6" fill="#fff" stroke="' + ICO_INK + '" stroke-width="1.8"/><text x="12" y="18.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="' + ICO_INK + '" font-family="sans-serif">3</text>',
  };
  function ico(name, cls) {
    return '<svg class="ico ico-' + name + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }
  const icoText = (name, text) => ico(name) + "<span>" + esc(text) + "</span>";

  const CAT_KEYWORDS = {
    business: [
      "business", "company", "work", "job", "office", "meeting", "client", "customer", "boss", "manager", "employee", "staff",
      "contract", "budget", "project", "deadline", "market", "sales", "profit", "negotiat", "deal", "team", "workflow",
      "approval", "invest", "financ", "policy", "rules", "proposal", "revenue", "plan", "public support", "career", "hire",
      "仕事", "会社", "社員", "上司", "会議", "取引", "顧客", "先方", "契約", "予算", "交渉", "経営", "事業", "業務", "職場",
      "社長", "部下", "ビジネス", "手続", "支払", "締め切り", "締切", "提出", "打ち合わせ", "営業", "売上", "利益", "方針",
      "政府", "関係者", "従事", "費用", "景気", "対応",
    ],
    feelings: [
      "feel", "emotion", "happy", "sad", "anxious", "fear", "angry", "embarrass", "nervous", "mood", "personality", "kind",
      "sociable", "reserved", "calm", "excit", "love", "worry", "longing", "sympathy", "satisf", "comfort", "mercif", "polite",
      "気持ち", "心", "感じ", "不安", "怖", "嬉し", "うれし", "悲し", "怒", "恥ずかし", "性格", "愛想", "遠慮", "感動", "気分",
      "落ち着", "嫌", "心配", "楽し", "未練", "居心地", "厚かまし", "冷た", "いたわ", "うろたえ", "じれった", "温ま",
    ],
    thinking: [
      "idea", "argument", "evidence", "reason", "logic", "theory", "interpret", "claim", "opinion", "contradict", "conclusion",
      "analy", "examin", "think", "understand", "realiz", "believe", "true", "probable", "possible", "certain", "explain",
      "information", "meaning",
      "考え", "意見", "理由", "根拠", "判断", "理解", "論", "予想", "見込み", "認識", "証拠", "納得", "推し量", "はっきり",
      "必ずしも", "定説", "意向", "わかる",
    ],
  };
  function guessCategory(card, lang) {
    const word = String(card.word || "");
    const reading = String(card.reading || "").toLowerCase();
    if (reading === "idiom") return "idioms";
    if (lang === "en" && word.trim().split(/\s+/).length >= 3) return "idioms";
    if (lang === "ja" && (/^[一-鿿]{4}$/.test(word) || /[一-鿿].*[がにを].+/.test(word))) return "idioms";
    const text = (word + " " + plainKanji(card.meaning) + " " + plainKanji(card.example) + " " + plainKanji(card.notes)).toLowerCase();
    let best = "daily";
    let bestScore = 0;
    Object.keys(CAT_KEYWORDS).forEach((cat) => {
      const score = CAT_KEYWORDS[cat].reduce((n, kw) => n + (text.includes(kw) ? 1 : 0), 0);
      if (score > bestScore) {
        best = cat;
        bestScore = score;
      }
    });
    return best;
  }
  function catOf(card, lang) {
    if (!card.cat || CATEGORIES.indexOf(card.cat) < 0) card.cat = guessCategory(card, lang);
    return card.cat;
  }

  function templateDecks() {
    const overrides = window.STARTER_CATEGORIES || {};
    return (window.STARTER_DECKS || []).map((d) => ({
      id: d.id,
      lang: d.lang,
      name: d.name,
      description: d.description || "",
      cards: d.cards.map((c, i) => {
        const card = { id: d.id + "-" + i, word: c[0], reading: c[1] || "", meaning: c[2] || "", example: c[3] || "", notes: c[4] || "" };
        card.cat = overrides[c[0]] || d.cat || "daily";
        if (d.lang === "en") card.pron = c[5] || (window.STARTER_PRONUNCIATION || {})[c[0]] || "";
        return card;
      }),
    }));
  }
  function myWordsDeck(lang) {
    return {
      id: "mine-" + lang,
      lang,
      name: lang === "ja" ? "マイ単語" : "My words",
      description: lang === "ja" ? "出会った新しい言葉をここに。" : "New words you run into go here.",
      cards: [],
    };
  }
  function ensureMyWords() {
    LANGS.forEach((l) => {
      if (!decks.some((d) => d.id === "mine-" + l)) decks.unshift(myWordsDeck(l));
    });
  }

  if (!Array.isArray(decks)) {
    decks = templateDecks();
    ensureMyWords();
    save(KEY.decks, decks);
  } else {
    // Older saves: add pronunciation to English template words that don't have it yet.
    const prons = window.STARTER_PRONUNCIATION || {};
    let changed = false;
    decks.forEach((d) => d.lang === "en" && d.cards.forEach((c) => {
      if (!c.pron && prons[c.word]) {
        c.pron = prons[c.word];
        changed = true;
      }
    }));
    // New starter decks added in an update: give them to existing users too
    // (unless they deleted that deck on purpose).
    templateDecks().forEach((td) => {
      if (!decks.some((d) => d.id === td.id) && !tomb[td.id]) {
        td.cards.forEach((c) => (c.u = Date.now()));
        decks.push(td);
        changed = true;
      }
    });
    if (changed) save(KEY.decks, decks);
  }

  const saveDecks = () => save(KEY.decks, decks);
  const saveProgress = () => save(KEY.progress, progress);
  const saveSettings = () => save(KEY.settings, settings);
  const findDeck = (id) => decks.find((d) => d.id === id);
  const modeDecks = () => decks.filter((d) => d.lang === settings.mode);
  const pkey = (deckId, cardId) => deckId + "|" + cardId;
  const inFilter = (card, lang) => settings.cat === "all" || catOf(card, lang) === settings.cat;

  function dateStr(d) {
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function todayStr() {
    return dateStr(new Date());
  }
  function daysAgoStr(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return dateStr(d);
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

  // ---------- Streak: "walks with Kuromame" ----------
  // A day counts once you review at least one word. Every 7 days studied in a
  // row earns a treat (a bone, max 2). If you miss a day, Kuromame eats a treat and
  // the streak survives. Treats are worked out from the day list, so sync stays simple.
  const MILESTONES = [1, 3, 7, 14, 30, 50, 100, 200, 365];
  const MAX_TREATS = 2;
  function parseDay(s) {
    const [y, m, d] = String(s).split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
  }
  function dayGap(a, b) {
    return Math.round((parseDay(b) - parseDay(a)) / DAY);
  }
  // The current run of consecutive days ending at the last study day.
  function runInfo() {
    const days = Array.from(new Set(stats.days || [])).sort((x, y) => parseDay(x) - parseDay(y));
    const saved = stats.saved || [];
    let studied = 0;
    let used = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (i < days.length - 1 && dayGap(days[i], days[i + 1]) !== 1) break;
      if (saved.indexOf(days[i]) >= 0) used++;
      else studied++;
    }
    return { studied, used, treats: Math.max(0, Math.min(MAX_TREATS, Math.floor(studied / 7) - used)) };
  }
  let treatNews = 0; // how many treats were just used (shown on the start screen)
  function settleStreak() {
    if (!stats.last || !stats.streak) return;
    const missed = dayGap(stats.last, todayStr()) - 1;
    if (missed < 1) return;
    const info = runInfo();
    if (missed > info.treats) return; // the walk is over; currentStreak() shows 0
    stats.saved = (stats.saved || []).slice();
    for (let i = missed; i >= 1; i--) {
      const ds = daysAgoStr(i);
      stats.days = (stats.days || []).concat(ds);
      stats.saved.push(ds);
    }
    stats.saved = stats.saved.slice(-60);
    stats.streak += missed;
    stats.best = Math.max(stats.best || 0, stats.streak);
    stats.last = daysAgoStr(1);
    treatNews = missed;
    save(KEY.stats, stats);
  }
  function currentStreak() {
    return stats.last === todayStr() || stats.last === daysAgoStr(1) ? stats.streak : 0;
  }
  function rankFor(n) {
    let r = -1;
    MILESTONES.forEach((m, i) => {
      if (n >= m) r = i;
    });
    return r;
  }
  const rankName = (i) => (i < 0 ? "" : t("rank." + MILESTONES[i]));
  function recordStudyDay() {
    const today = todayStr();
    if (stats.last === today) return false;
    settleStreak();
    const before = currentStreak();
    stats.streak = stats.last === daysAgoStr(1) ? stats.streak + 1 : 1;
    stats.best = Math.max(stats.best || 0, stats.streak);
    stats.last = today;
    stats.days = (stats.days || []).concat(today).slice(-120);
    save(KEY.stats, stats);
    renderStreakBadge();
    const r = rankFor(stats.streak);
    return { rankUp: r > rankFor(before) ? r : -1, treat: stats.streak % 7 === 0 && runInfo().treats > 0 };
  }
  function renderStreakBadge() {
    const el = document.getElementById("streak");
    const n = currentStreak();
    el.innerHTML = '<span class="paw">' + ico("paw") + "</span>" + n;
    el.title = t("streak.title", { n });
    el.classList.toggle("cold", stats.last !== todayStr());
  }
  // The streak card: big count, rank, progress to the next rank, treats, 4-week paw calendar.
  function walkCard(compact) {
    const n = currentStreak();
    const done = stats.last === todayStr();
    const r = rankFor(n);
    const next = MILESTONES[r + 1];
    const prev = r >= 0 ? MILESTONES[r] : 0;
    const pct = next ? Math.round(((n - prev) / (next - prev)) * 100) : 100;
    const info = runInfo();
    const labels = t("streak.week");
    const saved = stats.saved || [];
    const days = stats.days || [];
    const STAR = '<svg class="pc-star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.4 5.1l5.6.6l-4.2 3.8l1.2 5.5L10 14l-5 2.8l1.2-5.5L2 7.5l5.6-.6z" fill="#f2729c" stroke="#161618" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    let cal = '<div class="paws">';
    let run = 0, walkedCount = 0;
    for (let i = 27; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = dateStr(d);
      const on = days.indexOf(ds) >= 0;
      const sv = on && saved.indexOf(ds) >= 0;
      run = on ? run + 1 : 0;
      if (on) walkedCount++;
      // a little date in the corner; the 1st of a month shows the month too
      const dl = d.getDate() === 1 || i === 27 ? (d.getMonth() + 1) + "/" + d.getDate() : String(d.getDate());
      const star = on && MILESTONES.indexOf(run) >= 0 && run > 1 ? STAR : "";
      const inner = i === 0 && on ? mascot("happy", 30) : sv ? ico("bone") : on ? ico("paw") : i === 0 ? '<span class="pc-q">?</span>' : '<span class="pc-dot"></span>';
      cal += '<div class="paw-cell' + (on ? (sv ? " saved" : " on") : "") + (i === 0 ? " today" : "") + '" title="' + esc(ds) + '">' +
        '<span class="pc-d">' + esc(dl) + "</span>" + inner + star + "</div>";
    }
    cal += "</div>";
    let head = "";
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      head += "<small>" + esc(labels[d.getDay()]) + "</small>";
    }
    const calBox = '<div class="walk-cal">' +
      '<div class="cal-title"><span class="cal-name">' + ico("paw") + esc(t("streak.log")) + '</span><span class="cal-count">' + esc(t("streak.logCount", { n: walkedCount })) + "</span></div>" +
      '<div class="paw-head">' + head + "</div>" + cal +
      '<div class="cal-legend"><span><i class="lg on">' + ico("paw") + "</i>" + esc(t("streak.lgWalk")) + '</span><span><i class="lg saved">' + ico("bone") + "</i>" + esc(t("streak.lgTreat")) + '</span><span><i class="lg star">' + STAR + "</i>" + esc(t("streak.lgRank")) + "</span></div>" +
      '<div class="cal-grass" aria-hidden="true"></div></div>';
    return '<div class="walk' + (compact ? " compact" : "") + (done ? " walked" : "") + '">' +
      '<div class="walk-top">' + mascot(done ? "happy" : n ? "think" : "calm", compact ? 54 : 64) +
      '<div class="walk-main"><div class="walk-num"><b>' + n + "</b><span>" + esc(t("streak.unit", { n })) + "</span></div>" +
      (r >= 0 ? '<div class="rank-badge">' + esc(rankName(r)) + "</div>" : "") +
      '<div class="walk-say">' + esc(done ? t("streak.doneToday") : n ? t("streak.waiting") : t("streak.zero")) + "</div></div></div>" +
      (next ? '<div class="walk-next"><div class="bar"><div style="width:' + pct + '%"></div><span class="bone">' + ico("bone") + '</span></div>' +
        '<div class="muted small">' + esc(t("streak.next", { d: next - n, rank: rankName(r + 1) })) + "</div></div>" : "") +
      '<div class="walk-foot"><span class="treats" title="' + esc(t("streak.treatHelp")) + '">' + esc(t("streak.treats")) + " " +
      (info.treats && n ? ico("bone").repeat(info.treats) : '<span class="muted">—</span>') + '</span><span class="muted small">' + esc(t("streak.best", { n: stats.best || 0 })) + "</span></div>" +
      (compact ? "" : calBox + '<div class="muted small walk-help">' + esc(t("streak.treatHelp")) + "</div>") +
      "</div>";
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
  function plainKanji(s) {
    return String(s || "").replace(FURI_RE, "$1");
  }
  function plainReading(s) {
    return String(s || "").replace(FURI_RE, "$2");
  }

  // ---------- i18n (the interface follows the mode) ----------
  const STR = {
    en: {
      "nav.add": "Add word",
      "nav.ranking": "Ranking",
      "nav.map": "Walk map",
      "nav.menu": "Menu",
      "nav.review": "Today's review",
      "nav.categories": "Categories",
      "nav.more": "More",
      "map.title": "Walk map",
      "map.intro": "Walk with Kuromame from stop to stop. Each stop has 10 words; meet them all to clear it.",
      "map.areas": ["Home street", "Neighbourhood park", "Riverside path", "Shopping street", "Shrine steps", "Cherry blossom avenue", "Seaside promenade", "Hilltop lookout", "Bamboo grove", "Mountain trail", "Summer festival", "Rice fields"],
      "map.stop": "Stop {n}",
      "map.start": "Start!",
      "map.continue": "Keep going!",
      "map.atStop": "Stop {n} of {total} · {area}",
      "map.allDone": "You've walked the whole map!",
      "map.open": "Map",
      "map.metUnit": "words met",
      "map.ofTotal": "of {n}",
      "map.metLabel": "words met",
      "map.wellLabel": "know well",
      "map.stopsLabel": "stops cleared",
      "map.pct": "{p}% of {n} words met",
      "map.goStop": "Walk to stop {n}",
      "map.back": "← Map",
      "map.cleared": "Stop {n} cleared!",
      "map.nextStop": "On to stop {n}",
      "map.metNow": "You've met {n} words so far.",
      "nav.settings": "Settings",
      "nav.home": "Home",
      footer: "Your words and progress are saved on this device. Log in to an account to share them with your other devices.",
      "home.hello": "Kuromame: Ready to keep your English sharp? Woof!",
      "home.todayCount": "{n} words to review today",
      "home.nothing": "All caught up! Nice work.",
      "home.start": "Start",
      "home.continue": "Continue ({n} left)",
      "home.practiceCat": "Practice every {cat} word",
      "home.decks": "Your decks",
      "home.new": "New",
      "home.due": "Due",
      "home.total": "words",
      "home.study": "Study",
      "home.edit": "Edit",
      "home.newDeck": "+ New deck",
      "home.importFile": "Import deck file",
      "home.importHelp": "Got a .csv deck from a friend? Import it here.",
      "home.focus": "Focus on",
      "cat.all": "All",
      "cat.business": "Business",
      "cat.feelings": "Feelings & people",
      "cat.thinking": "Thinking & logic",
      "cat.idioms": "Idioms",
      "cat.daily": "Everyday",
      "cat.auto": "Auto (guess for me)",
      "streak.title": "{n}-day streak",
      "streak.days": "{n}-day streak!",
      "streak.zero": "Study today to start a streak!",
      "streak.best": "Best: {n} days",
      "streak.week": ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
      "streak.log": "Walk log",
      "streak.logCount": "{n} walks in 4 weeks",
      "streak.lgWalk": "walked",
      "streak.lgTreat": "saved by a treat",
      "streak.lgRank": "new rank",
      "streak.up": "Walk streak: {n} days!",
      "streak.unit": "day streak with Kuromame",
      "streak.doneToday": "Today's walk: done! See you tomorrow.",
      "streak.waiting": "Kuromame is waiting at the door for today's walk…",
      "streak.next": "{d} more day(s) to “{rank}”",
      "streak.treats": "Treats:",
      "streak.treatHelp": "Every 7 days in a row earns a bone treat (max 2). Miss a day and Kuromame eats one to save your streak.",
      "streak.rankUp": "New rank: {rank}!",
      "streak.treatEarned": "7 more days! Kuromame earned a treat.",
      "streak.saved": "You missed {n} day(s), but Kuromame ate {n} treat(s) and your streak is safe!",
      "rank.1": "First walk",
      "rank.3": "Puppy steps",
      "rank.7": "Good boy!",
      "rank.14": "Bone collector",
      "rank.30": "Best buddy",
      "rank.50": "Shiba scholar",
      "rank.100": "Word wizard",
      "rank.200": "Living legend",
      "rank.365": "Kuromame's hero",
      "start.tagline": "Keep your English and Japanese sharp, one walk at a time.",
      "start.wordForYou": "Word for you",
      "start.listen": "Listen",
      "start.another": "Another word",
      "start.go": "Start learning with Kuromame",
      "start.browse": "Just look around",
      "start.keepItUp": "Keep the walk going today!",
      "study.showAnswer": "Show meaning",
      "study.tap": "Do you know it? Tap to check.",
      "study.forgot": "Forgot",
      "study.remembered": "Remembered",
      "study.next": "again {t}",
      "study.left": "{n} left",
      "study.back": "← Home",
      "study.doneTitle": "All done for now!",
      "study.doneText": "You remembered {r} of {n} words.",
      "study.nothing": "Nothing to review right now.",
      "study.nothingHint": "New words appear each day. You can raise the daily limit in Settings.",
      "study.practice": "Practice all words anyway",
      "study.min": "in a minute",
      "study.d1": "tomorrow",
      "study.d": "in {n} days",
      "study.mo": "in {n} months",
      "study.cheerGood": ["Nice!", "You got it!", "Woof!", "Good human!", "Yes!"],
      "study.cheerBad": ["No worries!", "Next time!", "It'll stick!", "Ruff... almost!"],
      "study.example": "Example",
      "study.notes": "Note",
      "add.title": "Add a new word",
      "add.intro": "Ran into a word you didn't know? Save it here so it comes back for review.",
      "add.deck": "Deck",
      "form.word": "Word or phrase",
      "form.reading": "Part of speech (optional)",
      "form.meaning": "Meaning (in English)",
      "form.example": "Example sentence (optional)",
      "form.notes": "Notes (optional)",
      "form.equiv": "In Japanese (optional, shown small on the back)",
      "study.equivTitle": "The closest Japanese word",
      "form.cat": "Category",
      "form.add": "Add word",
      "form.update": "Save changes",
      "form.cancel": "Cancel",
      "form.need": "Please fill in the word and its meaning.",
      "form.editTitle": "Edit word",
      "form.addedTo": "Added to {cat}!",
      "deck.title": "Edit deck",
      "deck.name": "Deck name",
      "deck.desc": "Description",
      "deck.save": "Save",
      "deck.words": "Words ({n})",
      "deck.del": "Delete",
      "deck.edit": "Edit",
      "deck.bulk": "Add many words at once",
      "deck.bulkHelp": "Paste from a spreadsheet or CSV. One word per line: word, part of speech, meaning, example, notes. Categories are guessed automatically.",
      "deck.bulkBtn": "Add these words",
      "deck.export": "Download deck (.csv)",
      "deck.resetProgress": "Reset progress",
      "deck.deleteDeck": "Delete deck",
      "deck.confirmDelete": "Delete this deck and all its words? This cannot be undone.",
      "deck.confirmReset": "Forget all study progress for this deck?",
      "deck.confirmCard": "Delete this word?",
      "rank.title": "Toughest words",
      "rank.intro": "The words you forget most, from hardest to easiest.",
      "rank.empty": "No data yet. Study a few words and your ranking will appear here.",
      "rank.forgot": "forgot {f} of {n}",
      "rank.practice": "Practice the top {n}",
      "settings.title": "Settings",
      "settings.mode": "Mode",
      "settings.newPerDay": "New words per day (all decks together)",
      "settings.readingOnFront": "Japanese mode: show the reading before flipping",
      "settings.autoSpeak": "Read words aloud automatically",
      "settings.sound": "Button sounds",
      "cards.title": "Photocards",
      "cards.intro": "Collect Kuromame's photocards as you walk the map: every stop and every area you clear unlocks the next one.",
      "cards.collected": "collected",
      "cards.how": "Next card: clear your next stop on the walk map.",
      "cards.new": "New photocard: No.{n}!",
      "cards.manyNew": "{n} new photocards!",
      "cards.sub": "{n} of {total} collected. Find them all in Photocards.",
      "cards.allTitle": "You collected them all!",
      "cards.allSub": "All {total} Kuromame photocards are yours. Kuromame is your biggest fan.",
      "cards.close": "Close",
      "cel.ok": "Woof!",
      "cel.dayBadge": "Today's walk",
      "cel.dayBig": "Day {n}",
      "cel.dayTitle": "Walk stamped: day {n}!",
      "cel.daySub": "Kuromame put his paw on today's walk. See you tomorrow!",
      "cel.rankBadge": "New rank",
      "cel.rankSub": "A {n}-day walk streak with Kuromame.",
      "cel.treatBadge": "Bone treat",
      "cel.treatSub": "If you miss a day, Kuromame eats it to save your streak.",
      "cel.stopSub": "Every word here is one you've met. On to the next stop!",
      "cel.areaTitle": "{area}: done!",
      "cel.areaSub": "A whole area of the walk, cleared. Kuromame is very proud.",
      "settings.on": "On",
      "settings.off": "Off",
      "acct.title": "Account",
      "acct.navOut": "Log in",
      "acct.introStart": "Log in to keep your progress on your laptop and phone. You can also skip this and just start.",
      "acct.stay": "Keep me logged in on this device",
      "acct.intro": "Log in with the same username and password on your laptop and phone, and your words, progress, streak and photocards stay the same on both.",
      "acct.login": "Log in",
      "acct.signup": "Create account",
      "acct.name": "Username",
      "acct.nameHelp": "3 to 20 letters, numbers, dots, dashes or underscores. You can use an email address instead.",
      "acct.password": "Password",
      "acct.password2": "Password again",
      "acct.pwHelp": "At least 6 characters. Write it down somewhere safe: a username account can't reset a forgotten password.",
      "acct.loginGo": "Log in",
      "acct.signupGo": "Create account",
      "acct.wait": "One moment…",
      "acct.welcome": "Welcome, {n}! Your progress is saved to your account.",
      "acct.welcomeBack": "Welcome back, {n}!",
      "acct.loggedInAs": "Logged in as",
      "acct.loggedHelp": "Your words and progress sync to your account by themselves whenever you open the app or study.",
      "acct.logout": "Log out on this device",
      "acct.confirmOut": "Log out on this device? Your words stay here, and your account keeps its copy.",
      "acct.expired": "Please log in again to keep syncing.",
      "acct.err.name": "Usernames are 3 to 20 letters, numbers, dots, dashes or underscores.",
      "acct.err.weak": "Passwords need at least 6 characters.",
      "acct.err.match": "The two passwords don't match.",
      "acct.err.taken": "That username is already taken. Try another one, or log in.",
      "acct.err.wrong": "Wrong username or password.",
      "acct.err.tooMany": "Too many tries. Please wait a few minutes and try again.",
      "acct.err.disabled": "This account has been switched off.",
      "acct.err.setup": "Accounts aren't switched on for this app yet.",
      "acct.err.network": "Couldn't connect. Check your internet and try again.",
      "sync.title": "Sync between devices",
      "sync.notReady": "Accounts aren't switched on for this copy of the app yet. You can still move your data with Backup in Settings.",
      "sync.intro": "Use the same code on your laptop and iPhone, and your words, progress and streak stay the same on both, automatically.",
      "sync.create": "Create a sync code",
      "sync.enterLabel": "Already made a code on your other device? Enter it here:",
      "sync.link": "Link",
      "sync.bad": "That code doesn't look right. It's 12 letters and numbers, like ABCD-EFGH-JKLM.",
      "sync.yourCode": "Your sync code",
      "sync.codeHelp": "Enter this code in Settings on your other device. Keep it to yourself: anyone with the code can see your flashcards.",
      "sync.now": "Sync now",
      "sync.last": "Last synced: {t}",
      "sync.never": "Not synced yet",
      "sync.syncing": "Syncing…",
      "sync.error": "Couldn't sync (offline?). It will try again automatically.",
      "sync.stop": "Stop syncing on this device",
      "sync.confirmStop": "Stop syncing on this device? Your words stay here, and your other device keeps its copy.",
      "sync.copy": "Copy",
      "sync.copied": "Copied",
      "sync.linked": "Linked! Syncing now…",
      "sync.done": "Synced ✓",
      "install.title": "Install on iPhone",
      "install.steps": "Open this page in Safari, tap the Share button (□↑), then “Add to Home Screen”. Kuromame will appear on your home screen and the app works offline.",
      "install.done": "You're using the installed app.",
      "settings.backup": "Backup",
      "settings.backupHelp": "Download all your decks and progress as one file, then load it on another device or browser.",
      "settings.export": "Download backup",
      "settings.import": "Load backup",
      "settings.restore": "Restore the 100-word templates",
      "settings.resetAll": "Erase everything",
      "settings.confirmResetAll": "Erase all decks and progress and start fresh?",
      "settings.confirmImport": "Replace all current decks and progress with this backup?",
      "toast.saved": "Saved",
      "toast.added": "Added {n}!",
      "toast.imported": "Imported \"{name}\" ({n} words)",
      "toast.bad": "Couldn't read that",
      "toast.restored": "Templates restored",
      "toast.saveFailed": "Couldn't save (browser storage full or blocked)",
      "toast.noVoice": "Your browser has no voice for this language",
      speak: "Play audio",
      speakSlow: "Play slowly",
      "ipa.title": "Pronunciation guide",
      "ipa.open": "Pronunciation guide",
      "ipa.intro": "The symbols between / / show how an English word sounds. Tap an example word to hear it.",
      "ipa.note": "Audio uses your device's built-in voice, so it plays whole example words rather than single sounds.",
      "ipa.inWord": "Sounds in “{w}”",
      "ipa.tapHint": "Tap a symbol to jump to its explanation.",
      "ipa.vowel": "Vowels",
      "ipa.diphthong": "Two-part vowels and r-vowels",
      "ipa.consonant": "Consonants",
      "ipa.mark": "Marks",
      "ipa.back": "← Back",
      "ipa.what": "What do these symbols mean?",
      "form.pron": "Pronunciation (IPA, optional)",
      "form.pronHelp": "Leave empty and it's looked up automatically.",
      notFound: "Not found",
    },
    ja: {
      "nav.add": "単語を追加",
      "nav.ranking": "ランキング",
      "nav.map": "おさんぽマップ",
      "nav.menu": "メニュー",
      "nav.review": "今日の復習",
      "nav.categories": "ジャンル",
      "nav.more": "その他",
      "map.title": "おさんぽマップ",
      "map.intro": "クロマメと一緒に、ひとつずつ進もう。1つのスポットに10語。全部に出会えばクリア！",
      "map.areas": ["おうちの前の道", "近所の公園", "川沿いの道", "商店街", "神社の石段", "桜並木", "海辺の遊歩道", "丘の上の展望台", "竹林", "山道", "夏祭りの夜道", "田んぼのあぜ道"],
      "map.stop": "スポット{n}",
      "map.start": "スタート！",
      "map.continue": "つづきから！",
      "map.atStop": "スポット{n}／{total}・{area}",
      "map.allDone": "マップを全部歩ききったよ！",
      "map.open": "マップ",
      "map.metUnit": "語に出会った",
      "map.ofTotal": "全{n}語",
      "map.metLabel": "出会った言葉",
      "map.wellLabel": "よく覚えた",
      "map.stopsLabel": "クリアしたスポット",
      "map.pct": "全{n}語のうち{p}%に出会いました",
      "map.goStop": "スポット{n}へ歩こう",
      "map.back": "← マップ",
      "map.cleared": "スポット{n}クリア！",
      "map.nextStop": "スポット{n}へ",
      "map.metNow": "これまでに{n}語に出会いました。",
      "nav.settings": "設定",
      "nav.home": "ホーム",
      footer: "単語と学習記録はこの端末に保存されます。アカウントにログインすると、ほかの端末と共有できます。",
      "home.hello": "クロマメ「今日も日本語をみがこうワン！」",
      "home.todayCount": "今日の復習：{n} 語",
      "home.nothing": "全部終わりました。おつかれさま！",
      "home.start": "スタート",
      "home.continue": "続きから（残り {n} 語）",
      "home.practiceCat": "「{cat}」の言葉を全部練習",
      "home.decks": "デッキ",
      "home.new": "新規",
      "home.due": "復習",
      "home.total": "語",
      "home.study": "学習",
      "home.edit": "編集",
      "home.newDeck": "+ 新しいデッキ",
      "home.importFile": "デッキを読み込む",
      "home.importHelp": "友達からもらった .csv のデッキはここから読み込めます。",
      "home.focus": "ジャンルをしぼる",
      "cat.all": "すべて",
      "cat.business": "ビジネス",
      "cat.feelings": "気持ち・人柄",
      "cat.thinking": "考え・論理",
      "cat.idioms": "慣用句・四字熟語",
      "cat.daily": "日常",
      "cat.auto": "自動（おまかせ）",
      "streak.title": "{n}日連続",
      "streak.days": "{n}日連続！",
      "streak.zero": "今日学習して連続記録をスタート！",
      "streak.best": "最高記録：{n}日",
      "streak.week": ["日", "月", "火", "水", "木", "金", "土"],
      "streak.log": "おさんぽ日記",
      "streak.logCount": "4週間で{n}回",
      "streak.lgWalk": "おさんぽした",
      "streak.lgTreat": "おやつで守った",
      "streak.lgRank": "ランクアップ",
      "streak.up": "{n}日連続でお散歩！",
      "streak.unit": "日連続 クロマメとお散歩",
      "streak.doneToday": "今日のお散歩、完了！また明日ね。",
      "streak.waiting": "クロマメが玄関で今日のお散歩を待ってるよ…",
      "streak.next": "あと{d}日で「{rank}」",
      "streak.treats": "おやつ：",
      "streak.treatHelp": "7日続けるごとにほねのおやつがもらえます（最大2個）。1日休んでも、クロマメがおやつを食べて記録を守ってくれます。",
      "streak.rankUp": "ランクアップ：{rank}！",
      "streak.treatEarned": "7日達成！クロマメがおやつをゲット。",
      "streak.saved": "{n}日休んじゃったけど、クロマメがおやつを{n}個食べて記録を守ったよ！",
      "rank.1": "はじめてのお散歩",
      "rank.3": "子犬の足あと",
      "rank.7": "いい子だね！",
      "rank.14": "ほねコレクター",
      "rank.30": "最高の相棒",
      "rank.50": "柴犬博士",
      "rank.100": "言葉の魔法使い",
      "rank.200": "生ける伝説",
      "rank.365": "クロマメのヒーロー",
      "start.tagline": "日本語も英語も、毎日のお散歩みたいにコツコツと。",
      "start.wordForYou": "あなたへの今日のことば",
      "start.listen": "聞く",
      "start.another": "別のことば",
      "start.go": "クロマメと学習をはじめる",
      "start.browse": "ホームを見る",
      "start.keepItUp": "今日もお散歩を続けよう！",
      "study.showAnswer": "意味を見る",
      "study.tap": "わかるかな？タップして確認。",
      "study.forgot": "忘れた",
      "study.remembered": "覚えてた",
      "study.next": "次は{t}",
      "study.left": "残り {n} 語",
      "study.back": "← ホーム",
      "study.doneTitle": "今日の分はおしまい！",
      "study.doneText": "{n} 語中 {r} 語を覚えていました。",
      "study.nothing": "今は復習する言葉がありません。",
      "study.nothingHint": "新しい言葉は毎日追加されます。1日の数は設定で増やせます。",
      "study.practice": "全部の言葉を練習する",
      "study.min": "すぐ",
      "study.d1": "明日",
      "study.d": "{n}日後",
      "study.mo": "{n}か月後",
      "study.cheerGood": ["やったワン！", "さすが！", "その調子！", "バッチリ！", "ワン！"],
      "study.cheerBad": ["ドンマイ！", "次こそワン！", "大丈夫！", "おしい！"],
      "study.example": "例文",
      "study.notes": "メモ",
      "add.title": "新しい言葉を追加",
      "add.intro": "知らない言葉に出会ったら、ここに保存。あとで復習に出てきます。",
      "add.deck": "デッキ",
      "form.word": "言葉",
      "form.reading": "読み方（ひらがな）",
      "form.meaning": "意味（日本語で）",
      "form.example": "例文（任意）",
      "form.notes": "メモ（任意）",
      "form.equiv": "英語では（任意・裏面に小さく表示）",
      "study.equivTitle": "いちばん近い英語",
      "form.cat": "ジャンル",
      "form.add": "追加する",
      "form.update": "変更を保存",
      "form.cancel": "キャンセル",
      "form.need": "言葉と意味を入力してください。",
      "form.editTitle": "言葉を編集",
      "form.addedTo": "「{cat}」に追加しました！",
      "deck.title": "デッキを編集",
      "deck.name": "デッキ名",
      "deck.desc": "説明",
      "deck.save": "保存",
      "deck.words": "言葉（{n} 語）",
      "deck.del": "削除",
      "deck.edit": "編集",
      "deck.bulk": "まとめて追加",
      "deck.bulkHelp": "スプレッドシートや CSV から貼り付け。1行に1語：言葉, 読み方, 意味, 例文, メモ。ジャンルは自動で分類されます。",
      "deck.bulkBtn": "まとめて追加する",
      "deck.export": "デッキをダウンロード (.csv)",
      "deck.resetProgress": "記録をリセット",
      "deck.deleteDeck": "デッキを削除",
      "deck.confirmDelete": "このデッキとすべての言葉を削除しますか？元に戻せません。",
      "deck.confirmReset": "このデッキの学習記録を消去しますか？",
      "deck.confirmCard": "この言葉を削除しますか？",
      "rank.title": "苦手ランキング",
      "rank.intro": "よく忘れる言葉の順に並んでいます。",
      "rank.empty": "まだデータがありません。いくつか学習すると、ここにランキングが出ます。",
      "rank.forgot": "{n} 回中 {f} 回忘れた",
      "rank.practice": "上位 {n} 語を練習する",
      "settings.title": "設定",
      "settings.mode": "モード",
      "settings.newPerDay": "1日の新しい言葉の数（全デッキ合計）",
      "settings.readingOnFront": "日本語モード：めくる前に読み方を表示",
      "settings.autoSpeak": "自動で読み上げる",
      "settings.sound": "ボタンの効果音",
      "cards.title": "フォトカード",
      "cards.intro": "おさんぽマップを進んでクロマメのフォトカードを集めよう。スポットやエリアをクリアするたびに1枚もらえるよ。",
      "cards.collected": "枚コレクト",
      "cards.how": "次のカード：マップの次のスポットをクリアしよう。",
      "cards.new": "新しいフォトカード No.{n}！",
      "cards.manyNew": "フォトカードが{n}枚！",
      "cards.sub": "{total}枚中{n}枚コレクト。フォトカードのページで見られるよ。",
      "cards.allTitle": "全部コレクトしたよ！",
      "cards.allSub": "クロマメのフォトカード{total}枚、コンプリート！クロマメもあなたの大ファンです。",
      "cards.close": "閉じる",
      "cel.ok": "ワン！",
      "cel.dayBadge": "今日のおさんぽ",
      "cel.dayBig": "{n}日目",
      "cel.dayTitle": "{n}日目のおさんぽ、スタンプ完了！",
      "cel.daySub": "クロマメが今日のおさんぽに肉球スタンプを押したよ。また明日ね！",
      "cel.rankBadge": "ランクアップ",
      "cel.rankSub": "クロマメと{n}日連続！",
      "cel.treatBadge": "ほねのおやつ",
      "cel.treatSub": "1日休んでも、クロマメがおやつを食べて記録を守ってくれるよ。",
      "cel.stopSub": "ここの言葉にはぜんぶ出会えたね。次のスポットへ！",
      "cel.areaTitle": "{area}、クリア！",
      "cel.areaSub": "エリアをまるごと歩ききったよ。クロマメも大よろこび！",
      "settings.on": "オン",
      "settings.off": "オフ",
      "acct.title": "アカウント",
      "acct.navOut": "ログイン",
      "acct.introStart": "ログインすると、パソコンとスマホで学習記録が同じになります。ログインせずにそのまま始めることもできます。",
      "acct.stay": "この端末でログインしたままにする",
      "acct.intro": "パソコンとスマホで同じユーザー名とパスワードでログインすると、単語・学習記録・連続記録・フォトカードが両方で同じになります。",
      "acct.login": "ログイン",
      "acct.signup": "アカウント作成",
      "acct.name": "ユーザー名",
      "acct.nameHelp": "半角英数字・ドット・ハイフン・アンダースコアで3〜20文字。メールアドレスも使えます。",
      "acct.password": "パスワード",
      "acct.password2": "パスワード（確認）",
      "acct.pwHelp": "6文字以上。ユーザー名のアカウントはパスワードを再設定できないので、安全な場所にメモしておいてください。",
      "acct.loginGo": "ログイン",
      "acct.signupGo": "アカウントを作る",
      "acct.wait": "少々お待ちください…",
      "acct.welcome": "ようこそ、{n}さん！学習記録をアカウントに保存しました。",
      "acct.welcomeBack": "おかえりなさい、{n}さん！",
      "acct.loggedInAs": "ログイン中",
      "acct.loggedHelp": "アプリを開いたときや学習したときに、単語と学習記録が自動でアカウントに同期されます。",
      "acct.logout": "この端末からログアウト",
      "acct.confirmOut": "この端末からログアウトしますか？単語はこの端末に残り、アカウントのデータもそのままです。",
      "acct.expired": "同期を続けるには、もう一度ログインしてください。",
      "acct.err.name": "ユーザー名は半角英数字・ドット・ハイフン・アンダースコアで3〜20文字です。",
      "acct.err.weak": "パスワードは6文字以上にしてください。",
      "acct.err.match": "2つのパスワードが一致しません。",
      "acct.err.taken": "そのユーザー名はすでに使われています。別の名前にするか、ログインしてください。",
      "acct.err.wrong": "ユーザー名またはパスワードが違います。",
      "acct.err.tooMany": "試行回数が多すぎます。数分待ってからもう一度お試しください。",
      "acct.err.disabled": "このアカウントは停止されています。",
      "acct.err.setup": "このアプリではまだアカウント機能が有効になっていません。",
      "acct.err.network": "接続できませんでした。インターネット接続を確認して、もう一度お試しください。",
      "sync.title": "端末間の同期",
      "sync.notReady": "このアプリではまだアカウント機能が有効になっていません。設定の「バックアップ」でデータを移すことはできます。",
      "sync.intro": "パソコンとiPhoneで同じコードを使うと、単語・学習記録・連続記録が自動で同じになります。",
      "sync.create": "同期コードを作る",
      "sync.enterLabel": "別の端末でコードを作った場合は、ここに入力：",
      "sync.link": "つなぐ",
      "sync.bad": "コードが正しくないようです。ABCD-EFGH-JKLM のような英数字12文字です。",
      "sync.yourCode": "あなたの同期コード",
      "sync.codeHelp": "もう一方の端末の「設定」でこのコードを入力してください。コードを知っている人は単語帳を見られるので、他の人には教えないでください。",
      "sync.now": "今すぐ同期",
      "sync.last": "最終同期：{t}",
      "sync.never": "まだ同期していません",
      "sync.syncing": "同期中…",
      "sync.error": "同期できませんでした（オフライン？）。自動でもう一度試します。",
      "sync.stop": "この端末の同期をやめる",
      "sync.confirmStop": "この端末の同期をやめますか？単語はこの端末に残り、もう一方の端末のデータもそのままです。",
      "sync.copy": "コピー",
      "sync.copied": "コピーしました",
      "sync.linked": "つながりました！同期しています…",
      "sync.done": "同期しました ✓",
      "install.title": "iPhoneにインストール",
      "install.steps": "Safariでこのページを開き、共有ボタン（□↑）→「ホーム画面に追加」をタップ。ホーム画面にクロマメが現れ、オフラインでも使えます。",
      "install.done": "インストールしたアプリで使っています。",
      "settings.backup": "バックアップ",
      "settings.backupHelp": "デッキと学習記録をファイルに保存し、別の端末やブラウザで読み込めます。",
      "settings.export": "バックアップを保存",
      "settings.import": "バックアップを読み込む",
      "settings.restore": "100語テンプレートを元に戻す",
      "settings.resetAll": "すべて消去",
      "settings.confirmResetAll": "すべてのデッキと記録を消去して、最初からやり直しますか？",
      "settings.confirmImport": "現在のデッキと記録を、このバックアップで置き換えますか？",
      "toast.saved": "保存しました",
      "toast.added": "{n} 語追加しました！",
      "toast.imported": "「{name}」を読み込みました（{n} 語）",
      "toast.bad": "読み込めませんでした",
      "toast.restored": "テンプレートを元に戻しました",
      "toast.saveFailed": "保存できませんでした（ブラウザの保存領域がいっぱいか無効です）",
      "toast.noVoice": "このブラウザにはこの言語の音声がありません",
      speak: "音声を再生",
      speakSlow: "ゆっくり再生",
      "ipa.title": "発音記号ガイド",
      "ipa.open": "発音記号ガイド",
      "ipa.intro": "/ / の中の記号は、英単語の発音を表します。例の単語をタップすると音声が聞けます。",
      "ipa.note": "音声は端末の読み上げ機能を使うため、記号ひとつではなく例の単語全体を再生します。",
      "ipa.inWord": "「{w}」の発音",
      "ipa.tapHint": "記号をタップすると、その説明に移動します。",
      "ipa.vowel": "母音",
      "ipa.diphthong": "二重母音・r のつく母音",
      "ipa.consonant": "子音",
      "ipa.mark": "記号",
      "ipa.back": "← 戻る",
      "ipa.what": "この記号の意味は？",
      notFound: "見つかりません",
    },
  };
  function t(key, vars) {
    let s = (STR[settings.mode] || STR.en)[key];
    if (s == null) s = STR.en[key] != null ? STR.en[key] : key;
    if (vars) Object.keys(vars).forEach((k) => (s = s.split("{" + k + "}").join(vars[k])));
    return s;
  }
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const catLabel = (c) => t("cat." + c);
  const catHtml = (c) => (CAT_ICON[c] ? ico(CAT_ICON[c]) : "") + esc(t("cat." + c));

  // ---------- Mascot: Kuromame (クロマメ) ----------
  // The app's main character, a black shiba drawn from a photo of Yosuke's dog.
  // mood: calm | happy | oops | think
  // Kuromame's face, drawn from Yosuke's photo: black shiba with cream ear insides,
  // tan edge around the white cheeks and muzzle, tan eyebrow spots, beige harness.
  // Eyes stay small and calm (Yosuke's choice).
  function mascotFace(mood) {
    const FUR = "#2a2a30", INK = "#18181b", WHITE = "#fffaf2", IRIS = "#3b2219", TONGUE = "#ff8aa1",
      CREAM = "#efdcbf", TAN = "#d9ad7c", BEIGE = "#dcc7a1";
    // Small calm eyes with a light rim and a warm brown iris, so they stand out from his black fur
    const eye = (x, y, up) =>
      '<ellipse cx="' + x + '" cy="' + (y + 0.5) + '" rx="5.4" ry="5.8" fill="' + CREAM + '"/>' +
      '<ellipse cx="' + x + '" cy="' + (y + 0.5) + '" rx="4.2" ry="4.6" fill="#7a4a2c"/>' +
      '<ellipse cx="' + x + '" cy="' + (y + 1) + '" rx="2.5" ry="2.9" fill="' + IRIS + '"/>' +
      '<circle cx="' + (x + 1.5) + '" cy="' + (y - (up ? 1.8 : 1.1)) + '" r="1.4" fill="#fff"/>';
    const lineEyes = (d, w) =>
      '<path d="' + d + '" fill="none" stroke="' + CREAM + '" stroke-width="' + (w + 3.4) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
    const eyes = {
      calm: eye(36, 54) + eye(64, 54),
      think: eye(36, 53, true) + eye(64, 53, true),
      happy: lineEyes("M29.5 56q6.5-8 13 0M57.5 56q6.5-8 13 0", 3.4),
      oops: lineEyes("M31 50.5l8 4l-8 4M69 50.5l-8 4l8 4", 3.2),
    }[mood] || "";
    const mouth = {
      calm: '<path d="M44 70.5q3 3.2 6 0.3q3 2.9 6-0.3" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M47.8 72.6q2.2 5 4.4 0" fill="' + TONGUE + '" stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round"/>',
      happy: '<path d="M41.5 70q8.5 11 17 0z" fill="#4a1f2a" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M45.5 73q0 11 4.5 11t4.5-11q-4.5 2.2-9 0z" fill="' + TONGUE + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M50 75.5v5" stroke="#e0607a" stroke-width="1.4" stroke-linecap="round"/>',
      oops: '<path d="M43 73q2.3-2.6 4.6 0t4.7 0t4.7 0" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M83 34q-5 7.5 0 9.5q5-2 0-9.5z" fill="#9ad8ff" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
      think: '<ellipse cx="50" cy="73" rx="2.6" ry="3" fill="#4a1f2a" stroke="' + INK + '" stroke-width="1.8"/>',
    }[mood] || "";
    return (
      // ears: upright shiba triangles with soft tips and cream fluff inside
      '<path d="M19 45C15 32 15 19 19 10.5c1.3-2.6 4-3.2 6.2-1.6C31 13 37 20 42 27z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<path d="M81 45C85 32 85 19 81 10.5c-1.3-2.6-4-3.2-6.2-1.6C69 13 63 20 58 27z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<path d="M23 37c-2-7-2-14 0-19c4 2.6 8.5 7 12 11.5z" fill="' + CREAM + '"/>' +
      '<path d="M77 37c2-7 2-14 0-19c-4 2.6-8.5 7-12 11.5z" fill="' + CREAM + '"/>' +
      // beige harness strap with a silver ring
      '<path d="M25 83q25 12 50 0l1.2 7q-26.2 13.5-52.4 0z" fill="' + BEIGE + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      // head: wide and round
      '<path d="M50 22c24 0 41 14 41 35c0 19-18 30-41 30S9 76 9 57c0-21 17-35 41-35z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<circle cx="50" cy="94.5" r="3.8" fill="none" stroke="#b9b9c0" stroke-width="2.4"/>' +
      // tan edge, then the white cheeks and muzzle (urajiro)
      '<path d="M12.3 62.8c0-9.3 10.5-12.6 19.7-7.9c5.9-3.6 12.2-4.2 18-3.1c5.8-1.1 12.1-.5 18 3.1c9.2-4.7 19.7-1.4 19.7 7.9c0 14.2-15.3 23.3-37.7 23.3S12.3 77 12.3 62.8z" fill="' + TAN + '"/>' +
      '<path d="M14 63c0-8.6 10-11.6 18.6-7.2c5.8-3.4 11.6-4 17.4-2.9c5.8-1.1 11.6-.5 17.4 2.9c8.6-4.4 18.6-1.4 18.6 7.2c0 13.4-14.6 22-36 22S14 76.4 14 63z" fill="' + WHITE + '"/>' +
      // a little grey around the nose, like his greying muzzle
      '<ellipse cx="50" cy="66" rx="9" ry="6.5" fill="#ebe8e3"/>' +
      // tan eyebrow spots
      '<ellipse cx="35" cy="43" rx="4.2" ry="3.2" fill="' + TAN + '"/><ellipse cx="65" cy="43" rx="4.2" ry="3.2" fill="' + TAN + '"/>' +
      // soft blush
      '<ellipse cx="26" cy="68" rx="5" ry="3" fill="#ffb3c3" opacity=".7"/><ellipse cx="74" cy="68" rx="5" ry="3" fill="#ffb3c3" opacity=".7"/>' +
      eyes +
      // nose
      '<path d="M44.5 62q5.5-3.6 11 0q-.6 5-5.5 6.2q-4.9-1.2-5.5-6.2z" fill="' + INK + '"/><ellipse cx="47.9" cy="62.2" rx="1.8" ry=".9" fill="#77777f"/>' +
      '<path d="M50 68.2v1.6" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
      mouth
    );
  }
  function mascot(mood, size) {
    size = size || 56;
    return '<svg class="mascot mascot-' + mood + '" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" role="img" aria-label="Kuromame">' +
      mascotFace(mood) + "</svg>";
  }

  // Kuromame walking (drawn from Yosuke's photo): a small, round black body on short legs,
  // tan legs with white paws, short straight tail pointing up, beige harness (no leash: Yosuke's call),
  // and his happy face turned towards you. Legs and tail move with CSS while .walking is set.
  function walker(size, opts) {
    opts = opts || {};
    const FUR = "#2a2a30", INK = "#18181b", WHITE = "#fffaf2", TAN = "#d9ad7c", TAN_FAR = "#c09066"; const LEG = "#2a2a30", LEG_FAR = "#1f1f24";
    // Stubby cartoon legs tucked under the body; the far pair is a shade darker for depth.
    const leg = (x, cls, far) =>
      '<g class="leg ' + cls + '" style="transform-origin:' + (x + 4) + 'px 64px">' +
      '<path d="M' + x + ' 60h8v14.5a4 4 0 0 1-8 0z" fill="' + (far ? LEG_FAR : LEG) + '" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<ellipse cx="' + (x + 4) + '" cy="78.6" rx="5.2" ry="3" fill="' + WHITE + '" stroke="' + INK + '" stroke-width="1.6"/></g>';
    return '<svg class="walker' + (opts.walking ? " walking" : "") + '" width="' + size + '" height="' + Math.round(size * 0.78) + '" viewBox="0 0 110 86" role="img" aria-label="Kuromame">' +
      '<g class="w-body">' +
      leg(38, "lb", true) + leg(62, "la", true) +
      leg(32, "la") + leg(56, "lb") +
      // short, fluffy tail pointing straight up
      '<g class="tail" style="transform-origin:34px 54px">' +
      '<path d="M30.5 54 C 29 48, 29 44, 30.5 39 Q 33.8 34.5 37 39 C 38.2 44, 38 49, 37.5 54z" fill="' + FUR + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '</g>' +
      // small round body
      '<path d="M30 60c0-10 9-15 22-15s21 5 21 14c0 8-8 11-21 11s-22-2-22-10z" fill="' + FUR + '"/>' +
      // shiba white: a white chest bib and a little belly (clipped to the body), with a soft cream edge
      '<clipPath id="wk-body"><path d="M30 60c0-10 9-15 22-15s21 5 21 14c0 8-8 11-21 11s-22-2-22-10z"/></clipPath>' +
      '<g clip-path="url(#wk-body)">' +
      '<path d="M40 74C46 67 54 64.5 58 60C62 54 68 51 76 51V74z" fill="#efe3cf"/>' +
      '<path d="M42 74C48 68.5 55 66 59.5 61.5C63 56 69 53 76 53V74z" fill="' + WHITE + '"/></g>' +
      '<path d="M30 60c0-10 9-15 22-15s21 5 21 14c0 8-8 11-21 11s-22-2-22-10z" fill="none" stroke="' + INK + '" stroke-width="2.4"/>' +
      // head: the same happy face, sitting low on the body (no separate neck), chibi size, no collar
      '<g class="w-head"><g transform="translate(51 19) scale(.47)">' + mascotFace("happy").replace(/<path d="M25 83[^>]*>/, "").replace(/<circle cx="50" cy="94.5"[^>]*>/, "") + "</g></g>" +
      "</g></svg>";
  }
  // Logo: a grey paw outlined in brown, in a black circle (Kuromame's paw; the toe pads are little beans, "mame")
  // next to a clean lowercase wordmark.
  function logoMark(size) {
    return '<svg class="logo-mark" width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true">' +
      '<circle cx="20" cy="20" r="19" fill="#161618"/>' +
      '<path d="M20 19.5c4.6 0 8.2 3.6 8.2 7.2c0 2.9-2.3 4.3-4.6 4.3c-1.5 0-2.4-.8-3.6-.8s-2.1.8-3.6.8c-2.3 0-4.6-1.4-4.6-4.3c0-3.6 3.6-7.2 8.2-7.2z" fill="#9b9ba3" stroke="#8b5e3c" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<ellipse cx="11.3" cy="16.6" rx="2.5" ry="3.2" transform="rotate(-24 11.3 16.6)" fill="#9b9ba3" stroke="#8b5e3c" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<ellipse cx="16.4" cy="11.6" rx="2.5" ry="3.4" transform="rotate(-8 16.4 11.6)" fill="#9b9ba3" stroke="#8b5e3c" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<ellipse cx="23.6" cy="11.6" rx="2.5" ry="3.4" transform="rotate(8 23.6 11.6)" fill="#9b9ba3" stroke="#8b5e3c" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<ellipse cx="28.7" cy="16.6" rx="2.5" ry="3.2" transform="rotate(24 28.7 16.6)" fill="#9b9ba3" stroke="#8b5e3c" stroke-width="1.5" stroke-linejoin="round"/>' +
      "</svg>";
  }
  const wordmark = () => '<span class="wordmark" aria-label="mamemorise"><span class="wm-mame">mame</span><span class="wm-rest">morise</span></span>';
  const logo = (size) => '<span class="logo">' + logoMark(size) + wordmark() + "</span>";

  // Long words: shrink the font until the word fits on one line (iPhone screens).
  function fitOneLine(root) {
    (root || document).querySelectorAll(".fit1").forEach((el) => {
      el.style.fontSize = "";
      el.style.whiteSpace = "nowrap";
      let fs = parseFloat(getComputedStyle(el).fontSize);
      const min = Math.max(14, fs * 0.45);
      if (el.scrollWidth > el.clientWidth + 1) {
        fs = Math.max(min, Math.floor((fs * el.clientWidth) / el.scrollWidth));
        el.style.fontSize = fs + "px";
      }
      let guard = 30;
      while (el.scrollWidth > el.clientWidth + 1 && fs > min && guard--) {
        fs -= 1;
        el.style.fontSize = fs + "px";
      }
      if (el.scrollWidth > el.clientWidth + 1) el.style.whiteSpace = "normal";
    });
  }
  window.addEventListener("resize", () => fitOneLine());

  // ---------- UI helpers ----------
  const app = document.getElementById("app");
  let toastTimer;
  // ---------- Sounds: little synthesized blips (no audio files to download) ----------
  const Sfx = (() => {
    let ctx = null;
    function ac() {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        // Safari: "ambient" means the iPhone's silent switch mutes us, like a game would.
        try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) {}
        ctx = new C();
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function tone(c, freq, at, dur, o) {
      o = o || {};
      const t0 = c.currentTime + at;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.vol || 0.14, t0 + (o.attack || 0.006));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    function thump(c, at, vol) {
      const t0 = c.currentTime + at;
      const len = Math.floor(c.sampleRate * 0.18);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 420;
      const g = c.createGain();
      g.gain.value = vol || 0.9;
      src.connect(f).connect(g).connect(c.destination);
      src.start(t0);
      tone(c, 150, at, 0.16, { to: 55, vol: 0.35 });
    }
    const SOUNDS = {
      tap: (c) => tone(c, 620, 0, 0.08, { type: "triangle", to: 930, vol: 0.12 }),
      soft: (c) => tone(c, 520, 0, 0.06, { type: "sine", to: 700, vol: 0.09 }),
      toggle: (c) => { tone(c, 700, 0, 0.05, { type: "square", vol: 0.04 }); tone(c, 1050, 0.05, 0.06, { type: "square", vol: 0.04 }); },
      flip: (c) => { tone(c, 380, 0, 0.12, { type: "triangle", to: 760, vol: 0.1 }); tone(c, 1200, 0.06, 0.05, { vol: 0.04 }); },
      good: (c) => { tone(c, 660, 0, 0.09, { type: "triangle" }); tone(c, 880, 0.07, 0.09, { type: "triangle" }); tone(c, 1320, 0.14, 0.18, { type: "triangle", vol: 0.12 }); },
      bad: (c) => { tone(c, 330, 0, 0.12, { type: "triangle", to: 260, vol: 0.12 }); tone(c, 247, 0.11, 0.2, { type: "triangle", to: 220, vol: 0.1 }); },
      stamp: (c) => thump(c, 0, 0.9),
      fanfare: (c) => {
        [523, 659, 784, 1047].forEach((f, i) => tone(c, f, i * 0.09, 0.22, { type: "triangle", vol: 0.13 }));
        [1568, 2093, 2637].forEach((f, i) => tone(c, f, 0.42 + i * 0.06, 0.12, { vol: 0.05 }));
      },
    };
    return {
      play(name) {
        if (settings.sound === false) return;
        const c = ac();
        if (!c || !SOUNDS[name]) return;
        try { SOUNDS[name](c); } catch (e) {}
      },
    };
  })();
  // Every button gets a sound; the study buttons play their own (see flip/grade).
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("button, a.btn, a.dr-link, a.stop, a.map-card, a.map-review, .cat-chip, #nav-menu, .brand");
    if (!el || el.closest("#card") || el.matches("[data-grade], #show, #cel-ok")) return;
    if (el.closest("[data-seg], #mode-switch")) Sfx.play("toggle");
    else if (el.matches("a.dr-link, .brand")) Sfx.play("soft");
    else Sfx.play("tap");
  }, true);

  // ---------- Celebrations: Kuromame stamps his paw ----------
  const celQueue = [];
  let celOpen = null;
  function celebrate(c) {
    celQueue.push(c);
    if (!celOpen) nextCelebration();
  }
  function nextCelebration() {
    const c = celQueue.shift();
    if (!c) return;
    const el = document.createElement("div");
    el.className = "celebrate cel-k-" + (c.kind || "day");
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", c.title);
    let bits = "";
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      bits += '<span class="cel-bit ' + (i % 3 === 0 ? "bone" : i % 3 === 1 ? "paw" : "dot") + '" style="--dx:' + Math.round(Math.cos(a) * 150) + "px;--dy:" + Math.round(Math.sin(a) * 120 - 20) + "px;--r:" + (i * 47) % 360 + 'deg">' +
        (i % 3 === 0 ? ico("bone") : i % 3 === 1 ? ico("paw") : "") + "</span>";
    }
    const stage = c.card
      ? '<div class="cel-stage cel-pstage"><div class="pflip"><div class="pflip-in"><div class="pcard back"><span class="pback-logo">' + logoMark(40) + "</span></div>" +
        photocard(c.card) + "</div></div>" + bits + "</div>"
      : null;
    el.innerHTML =
      '<div class="cel-card">' +
      (stage || '<div class="cel-stage">' +
      '<div class="cel-kuro">' + mascot("happy", 104) + "</div>" +
      '<div class="cel-ticket"><div class="cel-ticket-top">' + esc(c.badge || "mamemorise") + '</div><div class="cel-ticket-big">' + esc(c.big || "") + "</div>" +
      '<div class="cel-imprint">' + ico("paw") + "</div></div>" +
      '<div class="cel-paw"><svg viewBox="0 0 60 80" aria-hidden="true"><path d="M18 0h24v44H18z" fill="#2a2a30" stroke="#18181b" stroke-width="3"/><path d="M19 30h22v16H19z" fill="#d9ad7c"/>' +
      '<ellipse cx="30" cy="58" rx="22" ry="17" fill="#fffaf2" stroke="#18181b" stroke-width="3"/><ellipse cx="30" cy="64" rx="8" ry="6" fill="#4a4a52"/><circle cx="19" cy="55" r="3.6" fill="#4a4a52"/><circle cx="26" cy="50" r="3.6" fill="#4a4a52"/><circle cx="34" cy="50" r="3.6" fill="#4a4a52"/><circle cx="41" cy="55" r="3.6" fill="#4a4a52"/></svg></div>' +
      bits + "</div>") +
      "<h2>" + esc(c.title) + "</h2>" + (c.sub ? '<p class="muted">' + esc(c.sub) + "</p>" : "") +
      '<button type="button" class="btn btn-primary btn-big" id="cel-ok">' + esc(t("cel.ok")) + "</button></div>";
    document.body.appendChild(el);
    celOpen = el;
    const timers = c.card
      ? [setTimeout(() => Sfx.play("flip"), 550), setTimeout(() => Sfx.play("fanfare"), 850)]
      : [setTimeout(() => Sfx.play("stamp"), 720), setTimeout(() => Sfx.play("fanfare"), 900)];
    const close = () => {
      if (celOpen !== el) return;
      timers.forEach(clearTimeout);
      el.classList.add("out");
      celOpen = null;
      setTimeout(() => { el.remove(); nextCelebration(); }, 220);
    };
    el.addEventListener("click", (e) => { if (e.target === el || e.target.closest("#cel-ok")) close(); });
    el._close = close;
    setTimeout(() => { const b = el.querySelector("#cel-ok"); if (b) b.focus({ preventScroll: true }); }, 50);
  }
  // While a celebration is up, Enter/Space/Esc close it and nothing reaches the study keys.
  document.addEventListener("keydown", (e) => {
    if (!celOpen) return;
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") celOpen._close();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }
  // In-page yes/no dialog (browser confirm() popups are blocked in some places).
  function ask(message) {
    return new Promise((resolve) => {
      const wrap = document.createElement("div");
      wrap.className = "modal";
      wrap.innerHTML = '<div class="modal-box" role="dialog" aria-modal="true">' + mascot("think", 56) + "<p>" + esc(message) + "</p>" +
        '<div class="row center"><button type="button" data-a="0">' + esc(t("form.cancel")) + '</button><button type="button" class="btn-primary btn-danger-fill" data-a="1">OK</button></div></div>';
      document.body.appendChild(wrap);
      const done = (v) => {
        wrap.remove();
        document.removeEventListener("keydown", onKey, true);
        resolve(v);
      };
      const onKey = (e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          done(false);
        }
      };
      document.addEventListener("keydown", onKey, true);
      wrap.addEventListener("click", (e) => {
        const b = e.target.closest("[data-a]");
        if (b) done(b.dataset.a === "1");
        else if (e.target === wrap) done(false);
      });
      wrap.querySelector('[data-a="1"]').focus();
    });
  }
  function applyChrome() {
    document.documentElement.lang = settings.mode;
    document.body.dataset.mode = settings.mode;
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
      el.setAttribute("aria-label", el.title);
    });
    document.querySelectorAll("#mode-switch button").forEach((b) => {
      b.classList.toggle("on", b.dataset.mode === settings.mode);
      b.setAttribute("aria-pressed", b.dataset.mode === settings.mode);
    });
    document.getElementById("brand-mascot").innerHTML = logoMark(34);
    renderStreakBadge();
  }
  document.getElementById("mode-switch").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.dataset.mode === settings.mode) return;
    setMode(b.dataset.mode);
  });
  // Each mode remembers the screen you were on, so switching back takes you
  // right where you left off (study sessions are saved too, see below).
  function setMode(m) {
    settings.lastRoute = settings.lastRoute || {};
    settings.lastRoute[settings.mode] = location.hash || "#/";
    settings.mode = m;
    saveSettings();
    applyChrome();
    const back = settings.lastRoute[m] || "#/";
    if ((location.hash || "#/") === back) render();
    else location.hash = back;
  }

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
  function speak(text, lang, rate) {
    if (!("speechSynthesis" in window) || !text) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "ja" ? "ja-JP" : "en-US";
    const voices = synth.getVoices();
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    else if (voices.length) toast(t("toast.noVoice"));
    u.rate = rate || (lang === "ja" ? 0.95 : 1);
    synth.speak(u);
  }
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();

  // ---------- English pronunciation lookup ----------
  // English words you add get their pronunciation (IPA) filled in from a free
  // online dictionary (dictionaryapi.dev). Only the word itself is sent.
  const pronPending = {};
  function lookupPron(word) {
    const w = String(word || "").trim().toLowerCase();
    if (!w || !window.fetch) return Promise.resolve(null);
    return fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(w))
      .then((r) => (r.status === 404 ? [] : r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return null; // network or server problem: try again another time
        for (const entry of data) {
          const text = entry.phonetic || ((entry.phonetics || []).find((ph) => ph.text) || {}).text;
          if (text) return text.startsWith("/") || text.startsWith("[") ? text : "/" + text + "/";
        }
        return ""; // the dictionary doesn't know this one
      })
      .catch(() => null);
  }
  function fillPron(card, onDone) {
    if (card.pron || card.pronChecked || pronPending[card.id]) return;
    pronPending[card.id] = true;
    lookupPron(card.word).then((ipa) => {
      delete pronPending[card.id];
      if (ipa === null) return;
      if (ipa) {
        card.pron = ipa;
        card.u = Date.now();
      }
      else card.pronChecked = true;
      saveDecks();
      if (ipa && onDone) onDone(ipa);
    });
  }

  // ---------- CSV ----------
  function parseDelimited(text, lang) {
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
    const cleaned = rows.map((r) => r.map((x) => x.trim())).filter((r) => r[0]);
    if (cleaned.length && /^(word|言葉|単語)$/i.test(cleaned[0][0])) cleaned.shift();
    // Accept both "word, reading, meaning, ..." and the short "word, meaning" form.
    return cleaned
      .map((r) =>
        r.length === 2
          ? { word: r[0], reading: "", meaning: r[1], example: "", notes: "", cat: "" }
          : { word: r[0], reading: r[1] || "", meaning: r[2] || "", example: r[3] || "", notes: r[4] || "", cat: CATEGORIES.indexOf(r[5]) >= 0 ? r[5] : "", pron: r[6] || "", equiv: r[7] || "" }
      )
      .filter((c) => c.meaning)
      .map((c) => {
        c.id = uid();
        if (!c.cat) c.cat = guessCategory(c, lang);
        return c;
      });
  }
  function csvCell(s) {
    s = String(s || "");
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  // The closest word in the other language (a quiet hint for bilinguals).
  function equivOf(card, lang) {
    return card.equiv || ((window.EQUIVALENTS || {})[lang] || {})[card.word] || "";
  }
  function deckToCsv(deck) {
    const lines = [["word", "reading", "meaning", "example", "notes", "category", "pronunciation", "equivalent"].join(",")];
    deck.cards.forEach((c) => lines.push([c.word, c.reading, c.meaning, c.example, c.notes, catOf(c, deck.lang), c.pron, equivOf(c, deck.lang)].map(csvCell).join(",")));
    return "﻿" + lines.join("\r\n") + "\r\n";
  }

  // ---------- Spaced repetition ----------
  // Two buttons: Remembered pushes the word further out each time
  // (1 day, 3 days, then ~2.5x longer). Forgot brings it back in a minute
  // and starts its schedule over.
  function schedule(p, remembered) {
    const s = p ? Object.assign({}, p) : { reps: 0, interval: 0, ease: 2.5, reviews: 0, forgot: 0 };
    s.reviews = (s.reviews || 0) + 1;
    s.lastSeen = Date.now();
    if (!remembered) {
      s.forgot = (s.forgot || 0) + 1;
      s.reps = 0;
      s.interval = 0;
      s.ease = Math.max(1.3, s.ease - 0.2);
      s.due = Date.now() + 60 * 1000;
      return s;
    }
    let iv;
    if (s.reps === 0) iv = 1;
    else if (s.reps === 1) iv = 3;
    else iv = Math.max(s.interval + 1, Math.round(s.interval * s.ease));
    s.ease = Math.min(3, s.ease + 0.05);
    s.interval = iv;
    s.reps++;
    s.due = startOfToday() + iv * DAY;
    return s;
  }
  function fmtNext(s) {
    let txt;
    if (s.interval === 0) txt = t("study.min");
    else if (s.interval === 1) txt = t("study.d1");
    else if (s.interval < 31) txt = t("study.d", { n: s.interval });
    else txt = t("study.mo", { n: Math.round(s.interval / 30) });
    return t("study.next", { t: txt });
  }

  // The daily new-word limit is shared by all decks of one language.
  function newLeft(deck) {
    const seen = daily().newSeen;
    let used = 0;
    decks.forEach((d) => {
      if (d.lang === deck.lang) used += seen[d.id] || 0;
    });
    return Math.max(0, settings.newPerDay - used);
  }
  function deckCounts(deck, filtered) {
    const now = Date.now();
    let due = 0;
    let fresh = 0;
    let total = 0;
    deck.cards.forEach((c) => {
      if (filtered && !inFilter(c, deck.lang)) return;
      total++;
      const p = progress[pkey(deck.id, c.id)];
      if (!p) fresh++;
      else if (p.due <= now) due++;
    });
    return { due, fresh: Math.min(fresh, newLeft(deck)), total };
  }

  // Struggle score: how often you forget a word (smoothed so one miss
  // doesn't outrank a word you've missed many times).
  function struggleList() {
    const list = [];
    modeDecks().forEach((d) =>
      d.cards.forEach((c) => {
        const p = progress[pkey(d.id, c.id)];
        if (!p || !p.reviews || !p.forgot) return;
        list.push({ deck: d, card: c, p, score: (p.forgot + 1) / (p.reviews + 2) });
      })
    );
    return list.sort((a, b) => b.score - a.score || b.p.forgot - a.p.forgot);
  }

  // ---------- Walk map: a road map through the starter words ----------
  // The starter decks of one language are cut into stops of 10 words, taking a
  // stop from each deck in turn so the walk mixes categories. Every 5 stops is a
  // new area of Kuromame's walk. A stop is cleared once you've met all its words.
  const STOP_SIZE = 10;
  const AREA_SIZE = 5;
  function mapStops(lang) {
    lang = lang || settings.mode;
    const starterIds = (window.STARTER_DECKS || []).map((d) => d.id);
    const ds = decks.filter((d) => d.lang === lang && starterIds.indexOf(d.id) >= 0 && d.cards.length);
    const chunks = ds.map((d) => {
      const out = [];
      for (let i = 0; i < d.cards.length; i += STOP_SIZE) out.push({ deck: d, cards: d.cards.slice(i, i + STOP_SIZE) });
      return out;
    });
    const stops = [];
    for (let i = 0; chunks.some((c) => i < c.length); i++) chunks.forEach((c) => { if (i < c.length) stops.push(c[i]); });
    stops.forEach((st, i) => {
      st.n = i + 1;
      st.met = st.cards.filter((c) => progress[pkey(st.deck.id, c.id)]).length;
      st.done = st.met === st.cards.length;
      const cats = {};
      st.cards.forEach((c) => { const k = catOf(c, lang); cats[k] = (cats[k] || 0) + 1; });
      st.cat = Object.keys(cats).sort((a, b) => cats[b] - cats[a])[0] || "daily";
    });
    const cur = stops.findIndex((st) => !st.done);
    stops.forEach((st, i) => (st.state = st.done ? "done" : i === cur ? "current" : "locked"));
    return stops;
  }
  // How many words you've met (seen at least once) and know well, in one language.
  function wordsMet(lang) {
    lang = lang || settings.mode;
    let met = 0, well = 0, total = 0;
    decks.forEach((d) => {
      if (d.lang !== lang) return;
      d.cards.forEach((c) => {
        total++;
        const p = progress[pkey(d.id, c.id)];
        if (p) met++;
        if (p && p.interval >= 21) well++;
      });
    });
    return { met, well, total };
  }
  const areaName = (i) => {
    const names = t("map.areas");
    return names[i % names.length] + (i >= names.length ? " " + (Math.floor(i / names.length) + 1) : "");
  };
  const stopOf = (target) => {
    const m = /^stop-(\d+)$/.exec(target);
    return m ? mapStops()[+m[1] - 1] || null : null;
  };
  function mapSummary() {
    const stops = mapStops();
    const cur = stops.find((st) => st.state === "current");
    const w = wordsMet();
    const pct = w.total ? Math.round((w.met / w.total) * 100) : 0;
    return { stops, cur, w, pct };
  }
  // The small card on the home screen
  function mapCard() {
    const { stops, cur, w, pct } = mapSummary();
    if (!stops.length) return "";
    return '<a class="map-card" href="#/map">' +
      '<div class="map-card-top"><span class="map-card-ico">' + ico("map") + '</span><div class="map-card-text"><b>' + esc(t("map.title")) + "</b>" +
      '<span class="muted small">' + esc(cur ? t("map.atStop", { n: cur.n, total: stops.length, area: areaName(Math.floor((cur.n - 1) / AREA_SIZE)) }) : t("map.allDone")) + "</span></div>" +
      '<span class="map-card-go">' + esc(t("map.open")) + " →</span></div>" +
      '<div class="met-row"><span class="met-num"><b>' + w.met + "</b> " + esc(t("map.metUnit")) + '</span><span class="muted small">' + esc(t("map.ofTotal", { n: w.total })) + "</span></div>" +
      '<div class="met-bar"><div style="width:' + pct + '%"></div></div></a>';
  }

  // ---------- Study session ----------
  // One session per mode is saved (which words are left, how many done),
  // so you can switch language, leave, or even close the page and resume.
  let session = null; // the live session on screen
  const savedSessions = load(KEY.sessions, {});
  function persistSession() {
    if (!session) return;
    savedSessions[session.mode] = {
      id: session.id, route: session.route, date: session.date, keys: session.queue.map((i) => i.key),
      done: session.done, steps: session.steps || 0, remembered: session.remembered, total: session.total, flipped: session.flipped,
    };
    save(KEY.sessions, savedSessions);
  }
  function dropSession(mode) {
    delete savedSessions[mode];
    save(KEY.sessions, savedSessions);
  }
  function resolveKey(key) {
    const i = key.indexOf("|");
    const d = findDeck(key.slice(0, i));
    const c = d && d.cards.find((x) => x.id === key.slice(i + 1));
    return c ? { deck: d, card: c, key } : null;
  }
  function savedFor(mode) {
    const st = savedSessions[mode];
    return st && st.date === todayStr() && st.keys && st.keys.length ? st : null;
  }
  function restoreSession(id) {
    const st = savedFor(settings.mode);
    if (!st || st.id !== id) return null;
    const queue = st.keys.map(resolveKey).filter(Boolean);
    if (!queue.length) return null;
    return {
      id, route: st.route, date: st.date, mode: settings.mode, queue, done: st.done || 0, steps: st.steps || 0, remembered: st.remembered || 0,
      total: Math.max(st.total || 0, queue.length), flipped: !!st.flipped, scheduling: /:due(:|$)/.test(id), reaction: null,
    };
  }
  const sessionId = (target, kind) => target + ":" + kind + (target === "all" ? ":" + settings.cat : "");

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // target: "all" (every deck in this mode, using the category filter), "tough" (ranking), or a deck id
  // kind: "due" (normal, scheduled) or "practice" (every word, schedule unchanged)
  function buildSession(target, kind) {
    const now = Date.now();
    const all = target === "all";
    const stop = stopOf(target);
    const list = all ? modeDecks() : target === "tough" || stop ? [] : [findDeck(target)].filter(Boolean);
    let queue = [];
    if (stop) {
      // A map stop: practice = all its words; otherwise the words you haven't met yet, then any that are due
      const items = stop.cards.map((c) => ({ deck: stop.deck, card: c, key: pkey(stop.deck.id, c.id) }));
      if (kind === "practice") queue = shuffle(items);
      else queue = items.filter((x) => !progress[x.key]).concat(shuffle(items.filter((x) => progress[x.key] && progress[x.key].due <= now)));
    } else if (target === "tough") {
      queue = shuffle(struggleList().slice(0, 20).map((x) => ({ deck: x.deck, card: x.card, key: pkey(x.deck.id, x.card.id) })));
    } else if (kind === "practice") {
      list.forEach((d) => d.cards.forEach((c) => {
        if (!all || inFilter(c, d.lang)) queue.push({ deck: d, card: c, key: pkey(d.id, c.id) });
      }));
      shuffle(queue);
    } else {
      const due = [];
      const fresh = [];
      const unseen = []; // new words per deck, in deck order
      list.forEach((d) => {
        const mine = [];
        d.cards.forEach((c) => {
          if (all && !inFilter(c, d.lang)) return;
          const key = pkey(d.id, c.id);
          const p = progress[key];
          const item = { deck: d, card: c, key };
          if (!p) mine.push(item);
          else if (p.due <= now) due.push(item);
        });
        unseen.push(mine);
      });
      // Take new words from each deck in turn, so every deck gets a look-in.
      const n = list.length ? newLeft(list[0]) : 0;
      for (let i = 0; fresh.length < n; i++) {
        let any = false;
        unseen.forEach((mine) => {
          if (i < mine.length && fresh.length < n) {
            fresh.push(mine[i]);
            any = true;
          }
        });
        if (!any) break;
      }
      due.sort((a, b) => progress[a.key].due - progress[b.key].due);
      // Mix new words in among the reviews
      queue = due.slice();
      fresh.forEach((item, i) => {
        const pos = Math.min(queue.length, Math.round(((i + 1) * due.length) / (fresh.length + 1)) + i);
        queue.splice(pos, 0, item);
      });
    }
    return { id: sessionId(target, kind), route: location.hash, date: todayStr(), mode: settings.mode, queue, done: 0, remembered: 0, total: queue.length, flipped: false, scheduling: kind === "due", reaction: null, streakUp: false };
  }

  // Kuromame walks along the progress bar to where you are now.
  // How far along the trail: every press (Forgot or Remembered) is a step forward.
  const trailPct = (s) => {
    const steps = Math.max(s.steps || 0, s.done);
    return !s.queue.length ? 100 : Math.round((steps / (steps + s.queue.length)) * 100);
  };
  function trailWalk(s) {
    const pct = trailPct(s);
    const from = s.shownPct == null ? pct : s.shownPct;
    s.shownPct = pct;
    if (from === pct) return;
    const fill = app.querySelector(".trail .progress > div");
    const dog = app.querySelector(".trail-dog");
    const w = dog && dog.querySelector(".walker");
    if (!fill || !dog || !w) return;
    // he always walks on the spot; while moving forward he trots a little faster
    w.classList.add("striding");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fill.style.width = pct + "%";
      dog.style.left = pct + "%";
      dog.style.transform = "translateX(-" + pct + "%)";
    }));
    setTimeout(() => w.classList.remove("striding"), 1100);
  }

  function renderStudy(target, kind) {
    const isStop = /^stop-\d+$/.test(target);
    if (isStop && !stopOf(target)) return renderNotFound();
    if (target !== "all" && target !== "tough" && !isStop) {
      const d = findDeck(target);
      if (!d) return renderNotFound();
      if (d.lang !== settings.mode) {
        settings.mode = d.lang;
        saveSettings();
        applyChrome();
      }
    }
    const sid = sessionId(target, kind);
    if (!session || session.id !== sid || session.mode !== settings.mode) {
      session = restoreSession(sid) || buildSession(target, kind);
      persistSession();
    }
    const s = session;
    const pct = trailPct(s);
    const bar =
      '<div class="study-top"><a class="btn" href="' + (isStop ? "#/map" : "#/") + '">' + esc(isStop ? t("map.back") : t("study.back")) + "</a>" +
      '<div class="trail"><div class="progress"><div style="width:' + (s.shownPct == null ? pct : s.shownPct) + '%"></div></div>' +
      '<div class="trail-dog" style="left:' + (s.shownPct == null ? pct : s.shownPct) + "%;transform:translateX(-" + (s.shownPct == null ? pct : s.shownPct) + '%)">' + walker(88, { walking: true }) + "</div></div>" +
      '<span class="muted small">' + esc(t("study.left", { n: s.queue.length })) + "</span></div>";

    if (!s.queue.length) {
      if (s.total === 0) {
        app.innerHTML = bar +
          '<div class="done panel">' + mascot("calm", 96) + "<h2>" + esc(t("study.nothing")) + '</h2><p class="muted">' + esc(t("study.nothingHint")) + "</p>" +
          (target !== "tough" ? '<a class="btn btn-primary" href="#/practice/' + encodeURIComponent(target) + '">' + esc(t("study.practice")) + "</a>" : "") +
          "</div>";
      } else if (isStop) {
        const st = stopOf(target);
        const next = mapStops()[st.n];
        app.innerHTML = bar +
          '<div class="done panel stop-done">' + walker(120) + "<h2>" + esc(st.done ? t("map.cleared", { n: st.n }) : t("study.doneTitle")) + '</h2><p class="muted">' + esc(t("study.doneText", { r: s.remembered, n: s.total })) + "</p>" +
          '<p class="met-line">' + esc(t("map.metNow", { n: wordsMet().met })) + "</p>" +
          '<div class="row center"><a class="btn" href="#/map">' + esc(t("map.back")) + "</a>" +
          (st.done && next ? '<a class="btn btn-primary" href="#/study/stop-' + next.n + '">' + esc(t("map.nextStop", { n: next.n })) + " →</a>" : "") + "</div></div>";
      } else {
        app.innerHTML = bar +
          '<div class="done panel">' + mascot("happy", 96) + "<h2>" + esc(t("study.doneTitle")) + '</h2><p class="muted">' + esc(t("study.doneText", { r: s.remembered, n: s.total })) + "</p>" +
          '<div class="streak-card">' + walkCard(true) + "</div>" +
          '<div class="row center"><a class="btn" href="#/ranking">' + ico("trophy") + esc(t("nav.ranking")) + '</a><a class="btn btn-primary" href="#/">' + esc(t("study.back")) + "</a></div></div>";
      }
      dropSession(settings.mode);
      session = null;
      return;
    }

    const reaction = s.reaction ? '<div class="bubble bubble-' + s.reaction.mood + '">' + (s.reaction.icon ? ico(s.reaction.icon) : "") + esc(s.reaction.text) + "</div>" : "";
    const buddy = '<div class="buddy">' + mascot(s.reaction ? s.reaction.mood : s.flipped ? "think" : "calm", 64) + reaction + "</div>";
    s.reaction = null;

    const item = s.queue[0];
    const c = item.card;
    const lang = item.deck.lang;
    const isJa = lang === "ja";
    const speakBtn = (what, icon, label) => '<button class="speak" type="button" data-speak="' + what + '" aria-label="' + esc(label || t("speak")) + '" title="' + esc(label || t("speak")) + '">' + (icon || ico("speaker")) + "</button>";
    const showReadingNow = c.reading && (s.flipped || !isJa || settings.readingOnFront);

    let inner = '<span class="cat-tag">' + catHtml(catOf(c, lang)) + "</span>" +
      '<div class="word-wrap"><div class="word fit1" lang="' + lang + '">' + esc(c.word) + "</div>" +
      (isJa ? "" : '<a class="pron" id="pron" href="#/ipa/' + encodeURIComponent(c.word) + '" title="' + esc(t("ipa.what")) + '"><span id="pron-text">' + esc(c.pron || "") + '</span> <span class="pron-help">?</span></a>') +
      (showReadingNow ? '<div class="reading' + (isJa ? "" : " pos") + '">' + esc(c.reading) + "</div>" : "") +
      '<div class="speak-row">' + speakBtn("word") + (isJa ? "" : speakBtn("slow", ico("turtle"), t("speakSlow"))) + "</div></div>";
    if (s.flipped) {
      inner += '<div class="answer" lang="' + lang + '"><div class="meaning">' + ruby(c.meaning) + "</div>";
      if (c.example) inner += '<div class="example"><span class="tag">' + esc(t("study.example")) + "</span> " + ruby(c.example) + " " + speakBtn("example") + "</div>";
      if (c.notes) inner += '<div class="notes"><span class="tag">' + esc(t("study.notes")) + "</span> " + ruby(c.notes) + "</div>";
      const eq = equivOf(c, lang);
      if (eq) inner += '<div class="equiv" title="' + esc(t("study.equivTitle")) + '"><span class="equiv-lab">' + (isJa ? "EN" : "JP") + '</span><span lang="' + (isJa ? "en" : "ja") + '">' + esc(eq) + "</span></div>";
      inner += "</div>";
    } else {
      inner += '<div class="tap-hint">' + esc(t("study.tap")) + "</div>";
    }

    let controls;
    if (!s.flipped) {
      controls = '<button class="btn-primary show-btn" id="show" type="button">' + esc(t("study.showAnswer")) + ' <span class="kbd">Space</span></button>';
    } else {
      const p = progress[item.key];
      const nextBad = s.scheduling ? "<small>" + esc(fmtNext(schedule(p, false))) + "</small>" : "";
      const nextGood = s.scheduling ? "<small>" + esc(fmtNext(schedule(p, true))) + "</small>" : "";
      controls = '<div class="grades">' +
        '<button type="button" class="g-forgot" data-grade="0"><span class="g-emoji">' + mascot("oops", 40) + '</span><span class="g-label">' + esc(t("study.forgot")) + "</span>" + nextBad + '<span class="kbd">1</span></button>' +
        '<button type="button" class="g-remembered" data-grade="1"><span class="g-emoji">' + mascot("happy", 40) + '</span><span class="g-label">' + esc(t("study.remembered")) + "</span>" + nextGood + '<span class="kbd">2</span></button>' +
        "</div>";
    }

    app.innerHTML = bar + buddy + '<div class="flashcard' + (s.flipped ? " flipped" : "") + '" id="card">' + inner + "</div>" + controls;
    fitOneLine(app);
    trailWalk(s);

    const say = (what) => {
      if (what === "word") speak(isJa && c.reading ? c.reading : c.word, lang);
      else if (what === "slow") speak(c.word, lang, 0.6);
      else speak(isJa ? plainReading(c.example) : c.example, lang);
    };
    app.querySelectorAll("[data-speak]").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        say(b.dataset.speak);
      })
    );
    const flip = () => {
      if (s.flipped) return;
      Sfx.play("flip");
      s.flipped = true;
      persistSession();
      renderStudy(target, kind);
    };
    document.getElementById("card").addEventListener("click", flip);
    const pronLink = document.getElementById("pron");
    if (pronLink) {
      if (!c.pron) pronLink.classList.add("empty");
      pronLink.addEventListener("click", (e) => e.stopPropagation());
    }
    if (!isJa && !c.pron) fillPron(c, (ipa) => {
      const el = document.getElementById("pron-text");
      if (el && s.queue[0] === item) {
        el.textContent = ipa;
        el.parentNode.classList.remove("empty");
      }
    });
    const showBtn = document.getElementById("show");
    if (showBtn) showBtn.addEventListener("click", flip);
    app.querySelectorAll("[data-grade]").forEach((b) => b.addEventListener("click", () => grade(b.dataset.grade === "1")));

    if (!s.flipped && settings.autoSpeak && s.lastSpoken !== item) {
      s.lastSpoken = item;
      say("word");
    }

    function grade(remembered) {
      Sfx.play(remembered ? "good" : "bad");
      const stopBefore = isStop ? stopOf(target) : null;
      const wasNew = !progress[item.key];
      if (s.scheduling) {
        progress[item.key] = schedule(progress[item.key], remembered);
        if (wasNew) markNewSeen(item.deck.id);
      } else {
        // Practice still counts toward your ranking, without changing the schedule.
        const p = progress[item.key];
        if (p) {
          p.reviews = (p.reviews || 0) + 1;
          p.lastSeen = Date.now();
          if (!remembered) p.forgot = (p.forgot || 0) + 1;
        }
      }
      saveProgress();
      const streakUp = recordStudyDay();
      if (streakUp) {
        const n = currentStreak();
        if (streakUp.rankUp >= 0) celebrate({ kind: "rank", badge: t("cel.rankBadge"), big: rankName(streakUp.rankUp), title: t("streak.rankUp", { rank: rankName(streakUp.rankUp) }), sub: t("cel.rankSub", { n }) });
        else if (streakUp.treat) celebrate({ kind: "treat", badge: t("cel.treatBadge"), big: t("cel.dayBig", { n }), title: t("streak.treatEarned"), sub: t("cel.treatSub") });
        else celebrate({ kind: "day", badge: t("cel.dayBadge"), big: t("cel.dayBig", { n }), title: t("cel.dayTitle", { n }), sub: t("cel.daySub") });
      }
      if (stopBefore && !stopBefore.done) {
        const after = stopOf(target);
        if (after && after.done) {
          celebrate({ kind: "stop", badge: t("map.title"), big: t("map.stop", { n: after.n }), title: t("map.cleared", { n: after.n }), sub: t("cel.stopSub") });
          const a = Math.floor((after.n - 1) / AREA_SIZE);
          const area = mapStops().slice(a * AREA_SIZE, a * AREA_SIZE + AREA_SIZE);
          if (area.length && area.every((x) => x.done)) celebrate({ kind: "area", badge: t("map.title"), big: areaName(a), title: t("cel.areaTitle", { area: areaName(a) }), sub: t("cel.areaSub") });
        }
      }
      checkCards();
      s.steps = Math.max(s.steps || 0, s.done) + 1;
      s.queue.shift();
      if (remembered) {
        s.done++;
        s.remembered++;
      } else {
        // Show it again a few words later
        s.queue.splice(Math.min(3, s.queue.length), 0, item);
      }
      s.reaction = streakUp
        ? {
            mood: "happy",
            icon: streakUp.rankUp >= 0 ? "party" : streakUp.treat ? "bone" : "paw",
            text: streakUp.rankUp >= 0 ? t("streak.rankUp", { rank: rankName(streakUp.rankUp) }) : streakUp.treat ? t("streak.treatEarned") : t("streak.up", { n: currentStreak() }),
          }
        : remembered
        ? { mood: "happy", text: pick(t("study.cheerGood")) }
        : { mood: "oops", text: pick(t("study.cheerBad")) };
      s.flipped = false;
      persistSession();
      renderStudy(target, kind);
    }
    s.keyHandler = (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (!s.flipped && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        flip();
      } else if (s.flipped && (e.key === "1" || e.key === "ArrowLeft")) grade(false);
      else if (s.flipped && (e.key === "2" || e.key === "ArrowRight")) grade(true);
    };
  }

  document.addEventListener("keydown", (e) => {
    if (session && session.keyHandler && /^#\/(study|practice)\//.test(location.hash)) session.keyHandler(e);
  });

  // ---------- Home ----------
  function renderHome() {
    session = null;
    const ds = modeDecks();
    let dueTotal = 0;
    let wordsInCat = 0;
    const catCounts = { all: 0 };
    let freshTotal = 0;
    ds.forEach((d) => {
      const c = deckCounts(d, true);
      dueTotal += c.due;
      freshTotal += c.fresh;
      wordsInCat += c.total;
      d.cards.forEach((card) => {
        const k = catOf(card, d.lang);
        catCounts[k] = (catCounts[k] || 0) + 1;
        catCounts.all++;
      });
    });
    if (ds.length) dueTotal += Math.min(freshTotal, newLeft(ds[0])); // the new-word limit is shared
    saveDecks(); // keeps any categories guessed just now
    const resume = savedFor(settings.mode);

    let html = '<section class="hero panel"><div class="hero-top">' + mascot(dueTotal ? "calm" : "happy", 84) +
      '<div class="hero-text"><div class="muted">' + esc(t("home.hello")) + "</div>" +
      '<div class="hero-count">' + esc(dueTotal ? t("home.todayCount", { n: dueTotal }) : t("home.nothing")) + "</div></div></div>" +
      '<div class="cats-label muted small">' + esc(t("home.focus")) + '</div><div class="cats">' +
      ["all"].concat(CATEGORIES).filter((k) => k === "all" || catCounts[k]).map((k) =>
        '<button type="button" class="cat-chip' + (settings.cat === k ? " on" : "") + '" data-cat="' + k + '">' + (k === "all" ? esc(t("cat.all")) : catHtml(k)) + ' <small>' + (catCounts[k] || 0) + "</small></button>"
      ).join("") + "</div>" +
      '<div class="row hero-actions">' +
      (resume ? '<a class="btn btn-primary btn-big" href="#/resume">' + esc(t("home.continue", { n: resume.keys.length })) + " →</a>" : "") +
      (dueTotal && !(resume && resume.id === sessionId("all", "due")) ? '<a class="btn btn-primary btn-big" href="#/study/all">' + esc(t("home.start")) + " →</a>" : "") +
      (settings.cat !== "all" && wordsInCat ? '<a class="btn" href="#/practice/all">' + esc(t("home.practiceCat", { cat: t("cat." + settings.cat) })) + "</a>" : "") +
      "</div></section>";
    html += '<section class="walk-wrap">' + walkCard(false) + "</section>";
    html += '<div class="quick row"><a class="btn btn-add" href="#/add">' + ico("plus") + esc(t("nav.add")) + '</a><a class="btn" href="#/ranking">' + ico("trophy") + esc(t("nav.ranking")) + "</a>" +
      (settings.mode === "en" ? '<a class="btn" href="#/ipa">' + ico("book") + esc(t("ipa.open")) + "</a>" : "") + "</div>";
    html += "<h2>" + esc(t("home.decks")) + '</h2><div class="deck-list">' + ds.map((d) => {
      const c = deckCounts(d, false);
      return '<div class="deck"><div class="deck-info"><div class="deck-name">' + esc(d.name) + "</div>" +
        (d.description ? '<div class="deck-desc">' + esc(d.description) + "</div>" : "") +
        '<div class="counts"><span class="pill pill-new">' + esc(t("home.new")) + " " + c.fresh + '</span><span class="pill pill-due">' + esc(t("home.due")) + " " + c.due +
        '</span><span class="muted small">' + c.total + " " + esc(t("home.total")) + "</span></div></div>" +
        '<div class="row"><a class="btn" href="#/deck/' + encodeURIComponent(d.id) + '">' + esc(t("home.edit")) + "</a>" +
        '<a class="btn btn-primary" href="#/study/' + encodeURIComponent(d.id) + '">' + esc(t("home.study")) + "</a></div></div>";
    }).join("") + "</div>";
    html += '<div class="row" style="margin-top:14px"><button id="new-deck" type="button">' + esc(t("home.newDeck")) +
      '</button><button id="import-deck" type="button" title="' + esc(t("home.importHelp")) + '">' + esc(t("home.importFile")) + "</button></div>";
    app.innerHTML = html;

    app.querySelectorAll("[data-cat]").forEach((b) =>
      b.addEventListener("click", () => {
        settings.cat = b.dataset.cat;
        saveSettings();
        renderHome();
      })
    );
    document.getElementById("new-deck").addEventListener("click", () => {
      const d = { id: uid(), u: Date.now(), lang: settings.mode, name: settings.mode === "ja" ? "新しいデッキ" : "New deck", description: "", cards: [] };
      decks.push(d);
      saveDecks();
      location.hash = "#/deck/" + encodeURIComponent(d.id);
    });
    document.getElementById("import-deck").addEventListener("click", () =>
      pickFile(".csv,.tsv,.txt,text/csv", (text, filename) => {
        const cards = parseDelimited(text, settings.mode);
        if (!cards.length) return toast(t("toast.bad"));
        const name = filename.replace(/\.(csv|tsv|txt)$/i, "");
        decks.push({ id: uid(), u: Date.now(), lang: settings.mode, name, description: "", cards });
        saveDecks();
        toast(t("toast.imported", { name, n: cards.length }));
        render();
      })
    );
  }

  // ---------- Word form (shared by "Add word" and the deck editor) ----------
  function wordFormHtml(lang, deckSelect) {
    const isJa = lang === "ja";
    return '<div class="panel" id="card-form"><h2 class="form-title" id="form-title">' + esc(deckSelect ? t("add.title") : t("nav.add")) + "</h2>" +
      (deckSelect || "") +
      '<div class="grid2"><div><label for="f-word">' + esc(t("form.word")) + '</label><input type="text" id="f-word" lang="' + lang + '" autocomplete="off"></div>' +
      '<div><label for="f-reading">' + esc(t("form.reading")) + '</label><input type="text" id="f-reading" lang="' + lang + '" autocomplete="off" placeholder="' + (isJa ? "あいまい" : "noun / verb / adj.") + '"></div></div>' +
      (isJa ? "" : '<label for="f-pron">' + esc(t("form.pron")) + '</label><input type="text" id="f-pron" lang="en" autocomplete="off" placeholder="/juːˈbɪkwɪtəs/"><div class="help">' + esc(t("form.pronHelp")) + "</div>") +
      '<label for="f-meaning">' + esc(t("form.meaning")) + '</label><textarea id="f-meaning" lang="' + lang + '" rows="2"></textarea>' +
      '<label for="f-example">' + esc(t("form.example")) + '</label><input type="text" id="f-example" lang="' + lang + '" autocomplete="off">' +
      (isJa ? '<div class="help">漢字の後ろに [ ] でふりがなを付けられます：曖昧[あいまい]</div>' : "") +
      '<label for="f-equiv">' + esc(t("form.equiv")) + '</label><input type="text" id="f-equiv" lang="' + (isJa ? "en" : "ja") + '" autocomplete="off" placeholder="' + (isJa ? "vague, ambiguous" : "曖昧な") + '">' +
      '<div class="grid2"><div><label for="f-notes">' + esc(t("form.notes")) + '</label><input type="text" id="f-notes" lang="' + lang + '" autocomplete="off"></div>' +
      '<div><label for="f-cat">' + esc(t("form.cat")) + '</label><select id="f-cat"><option value="">' + esc(t("cat.auto")) + "</option>" +
      CATEGORIES.map((k) => '<option value="' + k + '">' + esc(catLabel(k)) + "</option>").join("") + "</select></div></div>" +
      '<div class="row" style="margin-top:14px"><button class="btn-primary" id="f-save" type="button">' + esc(t("form.add")) + '</button><button id="f-cancel" type="button" hidden>' + esc(t("form.cancel")) + "</button></div></div>";
  }
  function wireWordForm(getDeck, onSaved) {
    const $ = (id) => document.getElementById(id);
    const fields = { word: $("f-word"), reading: $("f-reading"), meaning: $("f-meaning"), example: $("f-example"), notes: $("f-notes") };
    if ($("f-pron")) fields.pron = $("f-pron");
    fields.equiv = $("f-equiv");
    const catSel = $("f-cat");
    const title = $("form-title");
    const origTitle = title.textContent;
    const api = { editingId: null };
    api.reset = () => {
      api.editingId = null;
      Object.values(fields).forEach((f) => (f.value = ""));
      catSel.value = "";
      title.textContent = origTitle;
      $("f-save").textContent = t("form.add");
      $("f-cancel").hidden = true;
    };
    api.edit = (c) => {
      api.editingId = c.id;
      Object.keys(fields).forEach((k) => (fields[k].value = c[k] || ""));
      catSel.value = c.cat || "";
      title.textContent = t("form.editTitle");
      $("f-save").textContent = t("form.update");
      $("f-cancel").hidden = false;
      $("card-form").scrollIntoView({ behavior: "smooth", block: "center" });
    };
    $("f-save").addEventListener("click", () => {
      const deck = getDeck();
      const v = {};
      Object.keys(fields).forEach((k) => (v[k] = fields[k].value.trim()));
      if (!v.word || !v.meaning) return toast(t("form.need"));
      v.cat = catSel.value || guessCategory(v, deck.lang);
      if (api.editingId) {
        var card = deck.cards.find((c) => c.id === api.editingId);
        if (card.word !== v.word) delete card.pronChecked;
        Object.assign(card, v, { u: Date.now() });
        toast(t("toast.saved"));
      } else {
        var card = Object.assign({ id: uid(), u: Date.now() }, v);
        deck.cards.push(card);
        toast(t("form.addedTo", { cat: catLabel(v.cat) }));
      }
      saveDecks();
      api.reset();
      fields.word.focus();
      if (onSaved) onSaved();
      if (deck.lang === "en" && !card.pron) fillPron(card, () => onSaved && onSaved());
    });
    [fields.word, fields.reading, fields.pron, fields.example, fields.notes].filter(Boolean).forEach((f) =>
      f.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) $("f-save").click();
      })
    );
    $("f-cancel").addEventListener("click", api.reset);
    return api;
  }

  function renderAdd() {
    session = null;
    const ds = modeDecks();
    const lastId = settings.lastAddDeck && ds.some((d) => d.id === settings.lastAddDeck) ? settings.lastAddDeck : "mine-" + settings.mode;
    const select = '<label for="f-deck">' + esc(t("add.deck")) + '</label><select id="f-deck">' +
      ds.map((d) => '<option value="' + esc(d.id) + '"' + (d.id === lastId ? " selected" : "") + ">" + esc(d.name) + "</option>").join("") + "</select>";
    app.innerHTML = '<div class="add-head">' + mascot("happy", 64) + '<p class="muted">' + esc(t("add.intro")) + "</p></div>" + wordFormHtml(settings.mode, select);
    const sel = document.getElementById("f-deck");
    sel.addEventListener("change", () => {
      settings.lastAddDeck = sel.value;
      saveSettings();
    });
    wireWordForm(() => findDeck(sel.value));
    document.getElementById("f-word").focus();
  }

  // ---------- Deck editor ----------
  function renderDeck(deckId) {
    session = null;
    const deck = findDeck(deckId);
    if (!deck) return renderNotFound();
    if (deck.lang !== settings.mode) {
      settings.mode = deck.lang;
      saveSettings();
      applyChrome();
    }

    function rows() {
      return deck.cards.map((c) =>
        '<tr><td class="w-cell" lang="' + deck.lang + '"><strong>' + esc(c.word) + "</strong>" + (c.pron ? '<div class="help">' + esc(c.pron) + "</div>" : "") + (c.reading ? '<div class="help">' + esc(c.reading) + "</div>" : "") +
        '</td><td lang="' + deck.lang + '">' + esc(plainKanji(c.meaning)) + '<div class="help">' + catHtml(catOf(c, deck.lang)) + "</div></td>" +
        '<td class="actions"><button type="button" data-edit="' + esc(c.id) + '">' + esc(t("deck.edit")) + '</button> <button type="button" class="btn-danger" data-del="' + esc(c.id) + '">' + esc(t("deck.del")) + "</button></td></tr>"
      ).join("");
    }

    app.innerHTML =
      '<div class="row"><a class="btn" href="#/">' + esc(t("study.back")) + '</a><span class="spacer"></span><a class="btn btn-primary" href="#/study/' + encodeURIComponent(deck.id) + '">' + esc(t("home.study")) + "</a></div>" +
      "<h1>" + esc(t("deck.title")) + "</h1>" +
      '<div class="panel"><label for="d-name">' + esc(t("deck.name")) + '</label><input type="text" id="d-name" value="' + esc(deck.name) + '">' +
      '<label for="d-desc">' + esc(t("deck.desc")) + '</label><input type="text" id="d-desc" value="' + esc(deck.description || "") + '">' +
      '<div class="row" style="margin-top:12px"><button id="d-save" type="button">' + esc(t("deck.save")) + "</button></div></div>" +
      '<div style="height:14px"></div>' + wordFormHtml(deck.lang) +
      '<details class="panel" style="margin-top:14px"><summary>' + esc(t("deck.bulk")) + '</summary><p class="help">' + esc(t("deck.bulkHelp")) + "</p>" +
      '<textarea id="bulk" lang="' + deck.lang + '" placeholder="' + (deck.lang === "ja" ? "曖昧,あいまい,はっきりしないこと。" : "ubiquitous,adj.,Found everywhere.") + '"></textarea><div class="row" style="margin-top:8px"><button id="bulk-add" type="button">' + esc(t("deck.bulkBtn")) + "</button></div></details>" +
      '<h2 id="card-count">' + esc(t("deck.words", { n: deck.cards.length })) + '</h2><table class="card-table"><tbody id="rows">' + rows() + "</tbody></table>" +
      '<div class="row" style="margin-top:24px"><button id="export" type="button">' + esc(t("deck.export")) + '</button><button id="reset" type="button">' + esc(t("deck.resetProgress")) +
      '</button><span class="spacer"></span><button id="delete" type="button" class="btn-danger">' + esc(t("deck.deleteDeck")) + "</button></div>";

    const $ = (id) => document.getElementById(id);
    function refresh() {
      $("rows").innerHTML = rows();
      $("card-count").textContent = t("deck.words", { n: deck.cards.length });
    }
    const form = wireWordForm(() => deck, refresh);

    $("d-save").addEventListener("click", () => {
      deck.name = $("d-name").value.trim() || deck.name;
      deck.description = $("d-desc").value.trim();
      deck.u = Date.now();
      saveDecks();
      toast(t("toast.saved"));
    });
    $("rows").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.edit) {
        const c = deck.cards.find((x) => x.id === btn.dataset.edit);
        if (c) form.edit(c);
      } else if (btn.dataset.del) {
        if (!(await ask(t("deck.confirmCard")))) return;
        deck.cards = deck.cards.filter((x) => x.id !== btn.dataset.del);
        delete progress[pkey(deck.id, btn.dataset.del)];
        bury(deck.id + "|" + btn.dataset.del);
        saveTomb();
        saveDecks();
        saveProgress();
        if (form.editingId === btn.dataset.del) form.reset();
        refresh();
      }
    });
    $("bulk-add").addEventListener("click", () => {
      const cards = parseDelimited($("bulk").value, deck.lang);
      if (!cards.length) return toast(t("toast.bad"));
      cards.forEach((c) => (c.u = Date.now()));
      deck.cards.push(...cards);
      saveDecks();
      $("bulk").value = "";
      refresh();
      toast(t("toast.added", { n: cards.length }));
    });
    $("export").addEventListener("click", () => download(deck.name.replace(/[\\/:*?"<>|]/g, "_") + ".csv", deckToCsv(deck), "text/csv;charset=utf-8"));
    $("reset").addEventListener("click", async () => {
      if (!(await ask(t("deck.confirmReset")))) return;
      Object.keys(progress).forEach((k) => {
        if (k.startsWith(deck.id + "|")) {
          delete progress[k];
          bury("p:" + k);
        }
      });
      saveProgress();
      saveTomb();
      toast(t("toast.saved"));
    });
    $("delete").addEventListener("click", async () => {
      if (!(await ask(t("deck.confirmDelete")))) return;
      decks = decks.filter((d) => d !== deck);
      bury(deck.id);
      Object.keys(progress).forEach((k) => {
        if (k.startsWith(deck.id + "|")) {
          delete progress[k];
          bury("p:" + k);
        }
      });
      ensureMyWords();
      saveDecks();
      saveProgress();
      saveTomb();
      location.hash = "#/";
    });
  }

  // ---------- Side bar (slides in on phones, always open on wide screens) ----------
  const drawerEl = document.getElementById("drawer");
  const scrimEl = document.getElementById("drawer-scrim");
  const menuBtn = document.getElementById("nav-menu");
  function setDrawer(open) {
    document.body.classList.toggle("drawer-open", open);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", open);
  }
  function todayCount() {
    const ds = modeDecks();
    let due = 0, fresh = 0;
    ds.forEach((d) => { const c = deckCounts(d, false); due += c.due; fresh += c.fresh; });
    return due + (ds.length ? Math.min(fresh, newLeft(ds[0])) : 0);
  }
  function buildDrawer() {
    if (!drawerEl) return;
    const h = location.hash || "#/";
    const link = (href, icon, label, extra, on) =>
      '<a class="dr-link' + (on || h === href ? " on" : "") + '" href="' + href + '">' + (icon ? ico(icon) : "") + "<span>" + esc(label) + "</span>" + (extra != null && extra !== "" ? '<small class="dr-count">' + esc(extra) + "</small>" : "") + "</a>";
    const ds = modeDecks();
    const catCounts = {};
    ds.forEach((d) => d.cards.forEach((c) => { const k = catOf(c, d.lang); catCounts[k] = (catCounts[k] || 0) + 1; }));
    const { cur, w } = mapSummary();
    const n = todayCount();
    drawerEl.innerHTML =
      '<div class="dr-head">' + logo(30) + '<button type="button" class="dr-close" id="dr-close" aria-label="Close">×</button></div>' +
      '<div class="dr-section">' +
      link("#/", "map", t("map.title"), cur ? t("map.stop", { n: cur.n }) : "", h === "#/map") +
      link("#/review", "paw", t("nav.review"), n || "", h === "#/review" && settings.cat === "all") +
      '<div class="dr-met">' + esc(t("map.metNow", { n: w.met })) + "</div></div>" +
      '<div class="dr-title">' + esc(t("nav.categories")) + "</div><div class=\"dr-section\">" +
      CATEGORIES.filter((k) => catCounts[k]).map((k) => link("#/cat/" + k, CAT_ICON[k], t("cat." + k), catCounts[k], h === "#/review" && settings.cat === k)).join("") + "</div>" +
      '<div class="dr-title">' + esc(t("home.decks")) + "</div><div class=\"dr-section\">" +
      ds.map((d) => link("#/deck/" + encodeURIComponent(d.id), "book", d.name, d.cards.length, h === "#/deck/" + encodeURIComponent(d.id))).join("") + "</div>" +
      '<div class="dr-title">' + esc(t("nav.more")) + "</div><div class=\"dr-section\">" +
      link("#/cards", "heart", t("cards.title"), cardsUnlocked() + "/" + CARD_TOTAL) +
      link("#/ranking", "trophy", t("nav.ranking")) +
      link("#/add", "plus", t("nav.add")) +
      (settings.mode === "en" ? link("#/ipa", "speaker", t("ipa.open")) : "") +
      link("#/account", "user", syncState && syncState.user ? syncState.user.name : t("acct.navOut")) +
      link("#/settings", "gear", t("nav.settings")) + "</div>";
    document.getElementById("dr-close").addEventListener("click", () => setDrawer(false));
  }
  if (menuBtn) menuBtn.addEventListener("click", () => setDrawer(!document.body.classList.contains("drawer-open")));
  if (scrimEl) scrimEl.addEventListener("click", () => setDrawer(false));
  if (drawerEl) drawerEl.addEventListener("click", (e) => { if (e.target.closest("a")) setDrawer(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setDrawer(false); });

  // ---------- Photocards: collectible photos of Kuromame ----------
  // You collect them as you go along the walk map: each cleared stop and each
  // cleared area (in either language) unlocks the next card. The list lives in
  // js/photocards.js, so adding a photo there adds a card.
  const PHOTOS = window.PHOTOCARDS || [];
  const CARD_TOTAL = PHOTOS.length;
  const cardSrc = (n) => "img/cards/" + PHOTOS[n - 1];
  const cardState = Object.assign({ seen: 0, allAt: 0 }, load(KEY.cards, {}));
  function milestoneCount() {
    let n = 0;
    LANGS.forEach((l) => {
      const st = mapStops(l);
      n += st.filter((x) => x.done).length;
      for (let a = 0; a * AREA_SIZE < st.length; a++) {
        const area = st.slice(a * AREA_SIZE, a * AREA_SIZE + AREA_SIZE);
        if (area.length === AREA_SIZE && area.every((x) => x.done)) n++;
      }
    });
    return n;
  }
  const cardsUnlocked = () => Math.min(CARD_TOTAL, milestoneCount());
  function photocard(n, opts) {
    opts = opts || {};
    return '<div class="pcard' + (opts.big ? " big" : "") + '"><img src="' + cardSrc(n) + '" alt="Kuromame photocard ' + n + '"' + (opts.lazy ? ' loading="lazy"' : "") + ">" +
      '<span class="pcard-shine"></span>' +
      '<span class="pcard-no">No.' + (n < 10 ? "0" : "") + n + "</span>" +
      '<span class="pcard-sign">Kuromame <i>' + ico("heart") + "</i></span></div>";
  }
  // Show any cards unlocked since last time (a big catch-up shows as one reveal).
  function checkCards() {
    const u = cardsUnlocked();
    if (u > cardState.seen) {
      const fresh = u - cardState.seen;
      if (fresh > 3) celebrate({ kind: "card", card: u, title: t("cards.manyNew", { n: fresh }), sub: t("cards.sub", { n: u, total: CARD_TOTAL }) });
      else for (let n = cardState.seen + 1; n <= u; n++) celebrate({ kind: "card", card: n, title: t("cards.new", { n }), sub: t("cards.sub", { n, total: CARD_TOTAL }) });
      cardState.seen = u;
    }
    // "all" is checked against the current total, so new photos reopen the collection
    if (CARD_TOTAL && u >= CARD_TOTAL && cardState.allAt !== CARD_TOTAL) {
      cardState.allAt = CARD_TOTAL;
      celebrate({ kind: "allcards", card: CARD_TOTAL, title: t("cards.allTitle"), sub: t("cards.allSub", { total: CARD_TOTAL }) });
    }
    save(KEY.cards, cardState);
  }
  function renderCards() {
    session = null;
    const u = cardsUnlocked();
    let grid = "";
    for (let n = 1; n <= CARD_TOTAL; n++) {
      grid += n <= u
        ? '<button type="button" class="pslot" data-card="' + n + '">' + photocard(n, { lazy: true }) + "</button>"
        : '<div class="pslot locked"><div class="pcard back"><span class="pback-logo">' + logoMark(34) + '</span><span class="pback-no">No.' + (n < 10 ? "0" : "") + n + "</span>" + ico("lock") + "</div></div>";
    }
    app.innerHTML =
      '<div class="cards-head panel"><div class="cards-head-top">' + mascot(u >= CARD_TOTAL ? "happy" : "calm", 60) +
      "<div><h1>" + esc(t("cards.title")) + '</h1><div class="muted small">' + esc(t("cards.intro")) + "</div></div></div>" +
      '<div class="met-bar"><div style="width:' + Math.round((u / CARD_TOTAL) * 100) + '%"></div></div>' +
      '<div class="cards-count"><b>' + u + "</b> / " + CARD_TOTAL + " " + esc(t("cards.collected")) + "</div>" +
      (u >= CARD_TOTAL ? '<div class="cards-all">' + ico("trophy") + esc(t("cards.allTitle")) + "</div>"
        : '<div class="muted small center">' + esc(t("cards.how")) + "</div>") +
      '<div class="row center"><a class="btn btn-primary" href="#/">' + ico("map") + esc(t("map.title")) + "</a></div>" +
      "</div>" +
      '<div class="pgrid">' + grid + "</div>";
    app.querySelectorAll("[data-card]").forEach((b) => b.addEventListener("click", () => openCard(+b.dataset.card)));
  }
  // A little fan of your newest cards, linking to the album
  function cardsLink() {
    const u = cardsUnlocked();
    let fan = "";
    for (let k = 3; k >= 1; k--) {
      const n = u - k + 1;
      fan += n >= 1 ? '<img src="' + cardSrc(n) + '" alt="">' : '<span class="fan-back">' + logoMark(18) + "</span>";
    }
    return '<a class="cards-link" href="#/cards"><span class="cards-link-fan">' + fan + "</span>" +
      '<span class="cards-link-text"><b>' + esc(t("cards.title")) + "</b><small>" + u + " / " + CARD_TOTAL + " " + esc(t("cards.collected")) + '</small></span><b class="go">→</b></a>';
  }
  function openCard(n) {
    const el = document.createElement("div");
    el.className = "celebrate pview";
    el.innerHTML = '<div class="pview-inner">' + photocard(n, { big: true }) + '<button type="button" class="btn" id="pview-close">' + esc(t("cards.close")) + "</button></div>";
    document.body.appendChild(el);
    el.addEventListener("click", (e) => { if (e.target === el || e.target.closest("#pview-close")) el.remove(); });
  }

  // ---------- Walk map page ----------
  function renderMap() {
    session = null;
    setTimeout(checkCards, 400);
    const { stops, cur, w, pct } = mapSummary();
    const STEP = 104, BANNER = 64, TOP = 30;
    const xs = (i) => 50 + 27 * Math.sin((i * Math.PI) / 2.5);
    let y = TOP;
    const pts = [];
    let nodes = "";
    stops.forEach((st, i) => {
      if (i % AREA_SIZE === 0) {
        const a = i / AREA_SIZE;
        const areaStops = stops.slice(i, i + AREA_SIZE);
        const cleared = areaStops.every((x) => x.done);
        nodes += '<div class="area-banner' + (cleared ? " cleared" : "") + '" style="top:' + y + 'px"><span class="area-num">' + (a + 1) + "</span>" +
          '<span class="area-name">' + esc(areaName(a)) + "</span>" + (cleared ? '<span class="area-flag">' + ico("check") + "</span>" : "") + "</div>";
        y += BANNER;
      }
      const x = xs(i);
      pts.push([x, y + 32]);
      const href = st.state === "locked" ? "" : st.state === "current" ? "#/study/stop-" + st.n : "#/practice/stop-" + st.n;
      const tag = href ? "a" : "div";
      const inner = st.state === "done" ? ico(CAT_ICON[st.cat] || "paw") + '<span class="stop-tick">' + ico("check") + "</span>"
        : st.state === "current" ? ico(CAT_ICON[st.cat] || "paw") : ico("lock");
      const side = x > 50 ? "left" : "right";
      nodes += '<' + tag + (href ? ' href="' + href + '"' : "") + ' class="stop s-' + st.state + '" style="top:' + y + "px;left:" + x + '%"' +
        ' title="' + esc(t("map.stop", { n: st.n }) + " · " + catLabel(st.cat)) + '">' +
        '<span class="stop-node">' + inner + "</span>" +
        (st.state === "current" ? "" : '<span class="stop-label ' + side + '"><b>' + esc(t("map.stop", { n: st.n })) + "</b><small>" + esc(catLabel(st.cat)) + " · " + st.met + "/" + st.cards.length + "</small></span>") +
        (st.state === "current" ? '<span class="stop-here ' + side + '"><span class="stop-bubble"><span><b>' + esc(t("map.stop", { n: st.n })) + "</b> " + esc(st.met ? t("map.continue") : t("map.start")) + "</span>" +
          "<small>" + esc(catLabel(st.cat)) + " · " + st.met + "/" + st.cards.length + "</small></span>" + walker(64) + "</span>" : "") +
        "</" + tag + ">";
      y += STEP;
    });
    const H = y + 40;
    let path = "", donePath = "";
    const lastDone = stops.reduce((acc, st, i) => (st.done ? i : acc), -1);
    pts.forEach((p, i) => {
      if (!i) { path = "M" + p[0] + " " + p[1]; donePath = path; return; }
      const q = pts[i - 1], my = (q[1] + p[1]) / 2;
      const seg = " C" + q[0] + " " + my + " " + p[0] + " " + my + " " + p[0] + " " + p[1];
      path += seg;
      if (i <= lastDone + 1 && stops[i - 1].done) donePath += seg;
    });
    // little flowers and tufts of grass along the walk
    let deco = "";
    for (let i = 0; i < stops.length; i++) {
      const x = xs(i) > 50 ? 93 : 7; // the side away from the stop's label
      deco += '<span class="map-deco ' + (i % 3 === 0 ? "flower" : i % 3 === 1 ? "tuft" : "bone") + '" style="top:' + (pts[i][1] + 10) + "px;left:" + x + '%">' +
        (i % 3 === 2 ? ico("bone") : "") + "</span>";
    }
    app.innerHTML =
      '<div class="map-head panel">' +
      '<div class="map-head-top">' + mascot(cur ? "happy" : "happy", 64) + '<div><h1>' + esc(t("map.title")) + '</h1><div class="muted small">' + esc(t("map.intro")) + "</div></div></div>" +
      '<div class="met-stats"><div class="met-big"><b>' + w.met + "</b><span>" + esc(t("map.metLabel")) + '</span></div><div class="met-big"><b>' + w.well + "</b><span>" + esc(t("map.wellLabel")) + '</span></div><div class="met-big"><b>' + stops.filter((x) => x.done).length + "/" + stops.length + "</b><span>" + esc(t("map.stopsLabel")) + "</span></div></div>" +
      '<div class="met-bar"><div style="width:' + pct + '%"></div></div><div class="muted small center">' + esc(t("map.pct", { p: pct, n: w.total })) + "</div>" +
      '<div class="row center map-actions">' +
      (savedFor(settings.mode) ? '<a class="btn btn-big" href="#/resume">' + esc(t("home.continue", { n: savedFor(settings.mode).keys.length })) + "</a>" : "") +
      (cur ? '<a class="btn btn-primary btn-big" href="#/study/stop-' + cur.n + '">' + esc(t("map.goStop", { n: cur.n })) + " →</a>" : "") +
      "</div>" +
      (todayCount() ? '<a class="map-review" href="#/study/all">' + ico("paw") + "<span>" + esc(t("home.todayCount", { n: todayCount() })) + '</span><b>' + esc(t("home.start")) + " →</b></a>" : "") +
      "</div>" +
      '<div class="streak-card map-streak">' + walkCard(true) + "</div>" +
      cardsLink() +
      '<div class="map" style="height:' + H + 'px">' +
      '<svg class="map-path" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + path + '" fill="none" stroke="#e2dccf" stroke-width="18" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + path + '" fill="none" stroke="#c9c0ae" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      (donePath.indexOf("C") > 0 ? '<path d="' + donePath + '" fill="none" stroke="#3e8e7c" stroke-width="5" stroke-dasharray="1 11" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' : "") +
      "</svg>" + deco + nodes + "</div>";
    const here = app.querySelector(".stop.s-current");
    if (here && here.scrollIntoView) setTimeout(() => here.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
  }

  // ---------- Ranking ----------
  function renderRanking() {
    session = null;
    const list = struggleList();
    let html = '<div class="add-head">' + mascot(list.length ? "oops" : "calm", 64) + "<div><h1>" + esc(t("rank.title")) + '</h1><p class="muted">' + esc(t("rank.intro")) + "</p></div></div>";
    if (!list.length) {
      html += '<div class="panel muted">' + esc(t("rank.empty")) + "</div>";
    } else {
      html += '<div class="row" style="margin-bottom:12px"><a class="btn btn-primary" href="#/practice/tough">' + esc(t("rank.practice", { n: Math.min(20, list.length) })) + "</a></div>";
      html += '<ol class="rank">' + list.slice(0, 50).map((x, i) => {
        const medal = i < 3 ? ico("medal" + (i + 1), "medal") : String(i + 1);
        const pct = Math.round((x.p.forgot / x.p.reviews) * 100);
        return '<li><span class="rank-no">' + medal + '</span><div class="rank-main"><div><strong lang="' + x.deck.lang + '">' + esc(x.card.word) + "</strong>" +
          (x.card.reading ? ' <span class="muted small">' + esc(x.card.reading) + "</span>" : "") + ' <span class="muted small">· ' + catHtml(catOf(x.card, x.deck.lang)) + "</span></div>" +
          '<div class="bar"><div style="width:' + pct + '%"></div></div><div class="muted small">' + esc(t("rank.forgot", { f: x.p.forgot, n: x.p.reviews })) + "</div></div></li>";
      }).join("") + "</ol>";
    }
    app.innerHTML = html;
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
      '<div class="setting"><div class="title">' + esc(t("settings.mode")) + "</div>" + seg("mode", [["ja", "日本語"], ["en", "English"]], settings.mode) + "</div>" +
      '<div class="setting"><div class="title">' + esc(t("settings.newPerDay")) + '</div><input type="number" id="s-new" min="0" max="500" style="max-width:120px" value="' + settings.newPerDay + '"></div>' +
      '<div class="setting"><div class="title">' + esc(t("settings.readingOnFront")) + "</div>" + seg("readingOnFront", [["true", t("settings.on")], ["false", t("settings.off")]], settings.readingOnFront) + "</div>" +
      '<div class="setting"><div class="title">' + esc(t("settings.autoSpeak")) + "</div>" + seg("autoSpeak", [["true", t("settings.on")], ["false", t("settings.off")]], settings.autoSpeak) + "</div>" +
      '<div class="setting"><div class="title">' + esc(t("settings.sound")) + "</div>" + seg("sound", [["true", t("settings.on")], ["false", t("settings.off")]], settings.sound !== false) + "</div>" +
      "</div>" +
      "<h2>" + esc(t("acct.title")) + '</h2><div class="panel" id="sync-panel">' + syncPanelHtml() + "</div>" +
      "<h2>" + esc(t("install.title")) + '</h2><div class="panel"><p style="margin:0">' + esc(isStandalone() ? t("install.done") : t("install.steps")) + "</p></div>" +
      "<h2>" + esc(t("settings.backup")) + '</h2><div class="panel"><p class="help" style="margin-top:0">' + esc(t("settings.backupHelp")) + "</p>" +
      '<div class="row"><button id="s-export" type="button">' + esc(t("settings.export")) + '</button><button id="s-import" type="button">' + esc(t("settings.import")) + "</button></div>" +
      '<div class="row" style="margin-top:16px"><button id="s-restore" type="button">' + esc(t("settings.restore")) + '</button><span class="spacer"></span><button id="s-reset" type="button" class="btn-danger">' + esc(t("settings.resetAll")) + "</button></div></div>";

    app.querySelectorAll("[data-seg]").forEach((el) =>
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        const name = el.dataset.seg;
        if (name === "authTab") return; // the account panel handles its own tabs
        let val = b.dataset.val;
        if (val === "true" || val === "false") val = val === "true";
        if (name === "mode") return setMode(val);
        settings[name] = val;
        saveSettings();
        renderSettings();
      })
    );
    wireSyncPanel();
    document.getElementById("s-new").addEventListener("change", (e) => {
      const n = Math.max(0, Math.min(500, parseInt(e.target.value, 10) || 0));
      settings.newPerDay = n;
      e.target.value = n;
      saveSettings();
      toast(t("toast.saved"));
    });
    document.getElementById("s-export").addEventListener("click", () => {
      const data = { app: "bilingual-flashcards", version: 2, exportedAt: new Date().toISOString(), decks, progress, settings, stats };
      download("flashcards-backup-" + todayStr() + ".json", JSON.stringify(data, null, 2), "application/json");
    });
    document.getElementById("s-import").addEventListener("click", () =>
      pickFile(".json,application/json", async (text) => {
        let data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          return toast(t("toast.bad"));
        }
        if (!data || !Array.isArray(data.decks)) return toast(t("toast.bad"));
        if (!(await ask(t("settings.confirmImport")))) return;
        decks = data.decks;
        progress = data.progress || {};
        if (data.settings) settings = Object.assign({}, DEFAULT_SETTINGS, data.settings);
        if (data.stats) stats = Object.assign({ streak: 0, best: 0, last: null, days: [] }, data.stats);
        ensureMyWords();
        saveDecks();
        saveProgress();
        saveSettings();
        save(KEY.stats, stats);
        applyChrome();
        toast(t("toast.saved"));
        location.hash = "#/";
      })
    );
    document.getElementById("s-restore").addEventListener("click", () => {
      templateDecks().forEach((td) => {
        const existing = findDeck(td.id);
        td.cards.forEach((c) => (c.u = Date.now()));
        if (!existing) decks.push(td);
        else {
          // Put back any template words that were deleted, keep everything else.
          td.cards.forEach((c) => {
            if (!existing.cards.some((x) => x.id === c.id)) existing.cards.push(c);
          });
        }
      });
      saveDecks();
      toast(t("toast.restored"));
    });
    document.getElementById("s-reset").addEventListener("click", async () => {
      if (!(await ask(t("settings.confirmResetAll")))) return;
      decks = templateDecks();
      ensureMyWords();
      progress = {};
      stats = { streak: 0, best: 0, last: null, days: [] };
      localStorage.removeItem(KEY.daily);
      LANGS.forEach(dropSession);
      tomb = {};
      saveTomb();
      syncState = { user: null, last: 0 }; // erasing only this device: log it out so the old data doesn't sync back
      save(KEY.sync, syncState);
      save(KEY.stats, stats);
      saveDecks();
      saveProgress();
      renderStreakBadge();
      location.hash = "#/";
    });
  }

  // ---------- Accounts and sync between devices (see js/sync.js) ----------
  // syncState.user = { uid, name, idToken, refresh, exp } while logged in.
  let syncState = load(KEY.sync, { user: null, last: 0 });
  if (!syncState.user) syncState = { user: null, last: 0 }; // older copies kept a sync code here
  // "Keep me logged in" off: the login only lasts until the app/browser is closed.
  try {
    if (syncState.user && syncState.temp && !sessionStorage.getItem("bf.v2.tempLogin")) {
      syncState = { user: null, last: 0 };
      save(KEY.sync, syncState);
    }
  } catch (e) {}
  let syncBusy = false;
  let syncAgain = false;
  let syncTimer = null;
  let syncApplying = false;
  let syncStatus = ""; // "", "syncing", "error"
  let authTab = "login"; // "login" | "signup"
  syncReady = true;
  const canSync = () => !!(window.Sync && window.Sync.configured() && syncState.user && window.fetch);
  function isStandalone() {
    return window.navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }
  function scheduleSync() {
    if (syncApplying || !canSync()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncNow, 3000);
  }
  function setSyncStatus(st) {
    syncStatus = st;
    const el = document.getElementById("sync-status");
    if (el) el.textContent = syncStatusText();
  }
  function syncStatusText() {
    if (syncStatus === "syncing") return t("sync.syncing");
    if (syncStatus === "error") return t("sync.error");
    if (!syncState.last) return t("sync.never");
    const when = new Date(syncState.last).toLocaleString(settings.mode === "ja" ? "ja-JP" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    return t("sync.last", { t: when });
  }
  function logOutHere() {
    syncState = { user: null, last: 0 };
    save(KEY.sync, syncState);
    refreshAccountUi();
  }
  function syncNow() {
    clearTimeout(syncTimer);
    if (!canSync()) return Promise.resolve(false);
    if (syncBusy) {
      syncAgain = true;
      return Promise.resolve(false);
    }
    syncBusy = true;
    setSyncStatus("syncing");
    const local = { decks, progress, stats, tomb };
    const localJson = JSON.stringify(local);
    let user = syncState.user;
    return window.Sync.fresh(user)
      .then((u) => {
        if (!syncState.user || syncState.user.uid !== u.uid) throw new Error("logged out");
        user = syncState.user = u;
        save(KEY.sync, syncState);
        return window.Sync.pull(user);
      })
      .then((remote) => {
        const merged = remote ? window.Sync.merge(local, remote) : local;
        const mergedJson = JSON.stringify(merged);
        if (mergedJson !== localJson) applySynced(merged);
        if (!remote || mergedJson !== JSON.stringify(remote)) return window.Sync.push(user, merged);
      })
      .then(() => {
        syncState.last = Date.now();
        save(KEY.sync, syncState);
        setSyncStatus("");
        return true;
      })
      .catch((e) => {
        if (e && e.kind === "expired") {
          logOutHere();
          toast(t("acct.expired"));
        } else setSyncStatus("error");
        return false;
      })
      .finally(() => {
        syncBusy = false;
        if (syncAgain) {
          syncAgain = false;
          scheduleSync();
        }
      });
  }
  function applySynced(m) {
    syncApplying = true;
    decks = m.decks;
    ensureMyWords();
    progress = m.progress;
    stats = Object.assign({ streak: 0, best: 0, last: null, days: [] }, m.stats);
    tomb = m.tomb || {};
    saveDecks();
    saveProgress();
    save(KEY.stats, stats);
    saveTomb();
    syncApplying = false;
    renderStreakBadge();
    // Refresh the screen unless you're in the middle of studying or typing.
    const typing = document.activeElement && /input|textarea|select/i.test(document.activeElement.tagName);
    if (!typing && !/^#\/(study|practice|add|deck)\//.test(location.hash + "/")) render();
  }

  function syncPanelHtml(onStart) {
    if (!window.Sync || !window.Sync.configured()) return '<p class="help" style="margin:0">' + esc(t("sync.notReady")) + "</p>";
    const u = syncState.user;
    if (u && onStart) return '<div class="acct-chip">' + ico("user") + "<span>" + esc(t("acct.loggedInAs")) + " <b>" + esc(u.name) + "</b></span></div>";
    if (!u) {
      const signup = authTab === "signup";
      return '<p style="margin-top:0">' + esc(onStart ? t("acct.introStart") : t("acct.intro")) + "</p>" +
        seg("authTab", [["login", t("acct.login")], ["signup", t("acct.signup")]], authTab) +
        '<form id="acct-form" class="acct-form" novalidate>' +
        '<label for="acct-name">' + esc(t("acct.name")) + '</label><input type="text" id="acct-name" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="60">' +
        (signup ? '<p class="help">' + esc(t("acct.nameHelp")) + "</p>" : "") +
        '<label for="acct-pw">' + esc(t("acct.password")) + '</label><input type="password" id="acct-pw" autocomplete="' + (signup ? "new-password" : "current-password") + '" maxlength="100">' +
        (signup ? '<label for="acct-pw2">' + esc(t("acct.password2")) + '</label><input type="password" id="acct-pw2" autocomplete="new-password" maxlength="100"><p class="help">' + esc(t("acct.pwHelp")) + "</p>" : "") +
        '<label class="acct-stay"><input type="checkbox" id="acct-stay" checked> ' + esc(t("acct.stay")) + "</label>" +
        '<p class="acct-err" id="acct-err" role="alert"></p>' +
        '<button type="submit" class="btn-primary" id="acct-go">' + esc(signup ? t("acct.signupGo") : t("acct.loginGo")) + "</button></form>";
    }
    return '<div class="acct-who">' + mascot("happy", 44) + "<div><div class=\"muted small\">" + esc(t("acct.loggedInAs")) + '</div><div class="acct-name">' + esc(u.name) + "</div></div></div>" +
      '<p class="help">' + esc(t("acct.loggedHelp")) + "</p>" +
      '<div class="row"><button type="button" class="btn-primary" id="sync-now">' + esc(t("sync.now")) + '</button><span class="muted small" id="sync-status">' + esc(syncStatusText()) + "</span></div>" +
      '<div class="row" style="margin-top:14px"><button type="button" class="btn-danger" id="acct-out">' + esc(t("acct.logout")) + "</button></div>";
  }
  function refreshAccountUi() {
    const panel = document.getElementById("sync-panel");
    if (panel) {
      panel.innerHTML = syncPanelHtml(!!panel.closest("#start"));
      panel.classList.toggle("in", !!syncState.user);
      wireSyncPanel();
    }
    buildDrawer();
  }
  function wireSyncPanel() {
    const $ = (id) => document.getElementById(id);
    const panel = $("sync-panel");
    if (!panel) return;
    const tabs = panel.querySelector('[data-seg="authTab"]');
    if (tabs) tabs.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.dataset.val === authTab) return;
      authTab = b.dataset.val;
      refreshAccountUi();
      $("acct-name").focus();
    });
    if ($("acct-form")) $("acct-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const err = (key) => {
        $("acct-err").textContent = key ? t("acct.err." + key) : "";
      };
      const signup = authTab === "signup";
      const name = window.Sync.cleanName($("acct-name").value);
      const pw = $("acct-pw").value;
      const stay = !$("acct-stay") || $("acct-stay").checked;
      if (!name) return err("name");
      if (pw.length < 6) return err("weak");
      if (signup && pw !== $("acct-pw2").value) return err("match");
      err("");
      const btn = $("acct-go");
      btn.disabled = true;
      btn.textContent = t("acct.wait");
      (signup ? window.Sync.signUp(name, pw) : window.Sync.logIn(name, pw))
        .then((user) => {
          syncState = { user, last: 0 };
          if (!stay) syncState.temp = true;
          try {
            if (stay) sessionStorage.removeItem("bf.v2.tempLogin");
            else sessionStorage.setItem("bf.v2.tempLogin", "1");
          } catch (e3) {}
          save(KEY.sync, syncState);
          refreshAccountUi();
          toast(t(signup ? "acct.welcome" : "acct.welcomeBack", { n: user.name }));
          return syncNow().then((ok) => {
            if (ok) toast(t("sync.done"));
            refreshAccountUi();
          });
        })
        .catch((e2) => {
          btn.disabled = false;
          btn.textContent = signup ? t("acct.signupGo") : t("acct.loginGo");
          err((e2 && e2.kind) || "network");
        });
    });
    if ($("sync-now")) $("sync-now").addEventListener("click", () => syncNow().then((ok) => ok && toast(t("sync.done"))));
    if ($("acct-out")) $("acct-out").addEventListener("click", async () => {
      if (!(await ask(t("acct.confirmOut")))) return;
      logOutHere();
    });
  }
  function renderAccount() {
    session = null;
    app.innerHTML = "<h1>" + esc(t("acct.title")) + '</h1><div class="panel" id="sync-panel">' + syncPanelHtml() + "</div>";
    wireSyncPanel();
  }
  document.addEventListener("visibilitychange", () => {
    if (canSync() && document.visibilityState === "visible") syncNow();
  });
  window.addEventListener("online", () => canSync() && syncNow());

  // ---------- Pronunciation guide ----------
  const IPA = window.IPA_GUIDE || [];
  const IPA_TOKENS = (() => {
    const list = [];
    IPA.forEach((g, i) => [g.sym].concat(g.alt || []).forEach((sym) => list.push({ sym, i })));
    return list.sort((a, b) => b.sym.length - a.sym.length);
  })();
  // Split "/ˈɛləkwənt/" into the guide entries it uses.
  function ipaTokens(text) {
    const out = [];
    let i = 0;
    text = String(text || "").replace(/\([^)]*\)/g, " "); // drop labels like "(verb)"
    while (i < text.length) {
      const ch = text[i];
      if ("/[]() ,·".includes(ch)) {
        i++;
        continue;
      }
      const hit = IPA_TOKENS.find((tk) => text.startsWith(tk.sym, i));
      if (hit) {
        out.push({ text: hit.sym, i: hit.i });
        i += hit.sym.length;
      } else {
        out.push({ text: ch, i: -1 });
        i++;
      }
    }
    return out;
  }
  const exHtml = (ex) => esc(ex).replace(/&lt;(.*?)&gt;/g, "<mark>$1</mark>");
  const exPlain = (ex) => ex.replace(/[<>]/g, "").replace(/\(.*?\)/g, "").replace(/\./g, "").trim();

  function renderIpa(word) {
    session = null;
    let card = null;
    if (word) decks.some((d) => d.lang === "en" && (card = d.cards.find((c) => c.word === word)));
    let html = '<div class="row"><button type="button" id="ipa-back">' + esc(t("ipa.back")) + "</button></div>" +
      '<div class="add-head">' + mascot("think", 64) + "<div><h1>" + esc(t("ipa.title")) + '</h1><p class="muted">' + esc(t("ipa.intro")) + "</p></div></div>";
    if (card && card.pron) {
      const toks = ipaTokens(card.pron).filter((tk) => tk.i >= 0 && IPA[tk.i].kind !== "mark" || tk.text === "ˈ" || tk.text === "ˌ");
      html += '<div class="panel ipa-word"><div class="ipa-word-top"><div><div class="word small-word fit1" lang="en">' + esc(card.word) + '</div><div class="pron big-pron">' + esc(card.pron) + "</div></div>" +
        '<button class="speak" type="button" data-say="' + esc(card.word) + '">' + ico("speaker") + '</button><button class="speak" type="button" data-say="' + esc(card.word) + '" data-slow="1">' + ico("turtle") + "</button></div>" +
        "<h2>" + esc(t("ipa.inWord", { w: card.word })) + '</h2><div class="ipa-chips">' +
        toks.map((tk) => '<button type="button" class="ipa-chip" data-jump="' + tk.i + '">' + esc(tk.text) + "</button>").join("") +
        '</div><p class="help">' + esc(t("ipa.tapHint")) + "</p></div>";
    }
    ["vowel", "diphthong", "consonant", "mark"].forEach((kind) => {
      html += "<h2>" + esc(t("ipa." + kind)) + '</h2><div class="ipa-list">' + IPA.map((g, i) => (g.kind !== kind ? "" :
        '<div class="ipa-item" id="ipa-' + i + '"><div class="ipa-sym">' + esc(g.sym) + "</div>" +
        '<div class="ipa-body"><div class="ipa-ex">' + g.ex.map((ex) => '<button type="button" class="ipa-exbtn" data-say="' + esc(exPlain(ex)) + '">' + ico("speaker") + '<span>' + exHtml(ex) + "</span></button>").join("") + "</div>" +
        '<div class="ipa-tip" lang="en">' + esc(g.en) + '</div><div class="ipa-tip ja" lang="ja">' + esc(g.ja) + "</div>" +
        (g.alt && g.alt.length ? '<div class="help">= ' + g.alt.map(esc).join("  ") + "</div>" : "") + "</div></div>"
      )).join("") + "</div>";
    });
    html += '<p class="help">' + esc(t("ipa.note")) + "</p>";
    app.innerHTML = html;
    document.getElementById("ipa-back").addEventListener("click", () => {
      if (history.length > 1) history.back();
      else location.hash = "#/";
    });
    app.querySelectorAll("[data-say]").forEach((b) => b.addEventListener("click", () => speak(b.dataset.say, "en", b.dataset.slow ? 0.6 : 0.9)));
    app.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => {
      const el = document.getElementById("ipa-" + b.dataset.jump);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("flash");
      void el.offsetWidth;
      el.classList.add("flash");
    }));
  }

  function renderNotFound() {
    app.innerHTML = '<div class="done panel">' + mascot("oops", 80) + '<p class="muted">' + esc(t("notFound")) + '</p><a class="btn" href="#/">' + esc(t("study.back")) + "</a></div>";
  }

  // ---------- Start screen + "Word for you" ----------
  // Shown every time the app opens: Kuromame, a word picked for you with an
  // example sentence starring Kuromame, and a big button to start studying.
  function pickWordForYou(avoid) {
    const sents = (window.KURO_SENTENCES || {})[settings.mode] || {};
    const pool = [];
    modeDecks().forEach((d) => d.cards.forEach((c) => {
      if (sents[c.word] && c.word !== avoid) {
        const p = progress[pkey(d.id, c.id)];
        // Words you keep forgetting come up most, then words you haven't met yet.
        const w = !p ? 3 : p.forgot ? 3 + Math.min(p.forgot, 4) : 1;
        pool.push({ deck: d, card: c, w, sentence: sents[c.word] });
      }
    }));
    let total = pool.reduce((a, x) => a + x.w, 0);
    let roll = Math.random() * total;
    for (const x of pool) {
      roll -= x.w;
      if (roll < 0) return x;
    }
    return pool[0] || null;
  }
  function markWord(sentence, word) {
    const html = esc(sentence);
    const w = esc(word);
    const i = html.toLowerCase().indexOf(w.toLowerCase());
    if (i < 0) return html;
    return html.slice(0, i) + "<mark>" + html.slice(i, i + w.length) + "</mark>" + html.slice(i + w.length);
  }
  function startTarget() {
    if (savedFor(settings.mode)) return "#/resume";
    let n = 0;
    modeDecks().forEach((d) => {
      const c = deckCounts(d, true);
      n += c.due + c.fresh;
    });
    return n ? "#/study/all" : "#/"; // (only needs to know if there is anything at all)
  }
  let startEl = null;
  let startWord = null;
  function closeStart() {
    if (!startEl) return;
    startEl.remove();
    startEl = null;
    document.body.classList.remove("start-open");
    document.removeEventListener("keydown", startKeys);
  }
  function startKeys(e) {
    if (e.key === "Escape") closeStart();
  }
  // Log in / create account right on the welcome screen (or a small "logged in as" line).
  function startAccountHtml() {
    if (!window.Sync || !window.Sync.configured()) return "";
    if (document.querySelector("#app #sync-panel")) return ""; // the page underneath already shows it
    return '<div class="panel start-acct' + (syncState.user ? " in" : "") + '" id="sync-panel">' + syncPanelHtml(true) + "</div>";
  }
  function showStart(newWord) {
    if (newWord || !startWord || startWord.deck.lang !== settings.mode) startWord = pickWordForYou(startWord && startWord.card.word);
    if (!startEl) {
      startEl = document.createElement("div");
      startEl.id = "start";
      startEl.className = "start";
      startEl.setAttribute("role", "dialog");
      startEl.setAttribute("aria-modal", "true");
      document.body.appendChild(startEl);
      document.body.classList.add("start-open");
      document.addEventListener("keydown", startKeys);
    }
    const n = currentStreak();
    const done = stats.last === todayStr();
    const x = startWord;
    let word = "";
    if (x) {
      const c = x.card;
      const en = x.deck.lang === "en";
      word = '<div class="wfy panel">' +
        '<div class="wfy-label">' + esc(t("start.wordForYou")) + "</div>" +
        '<div class="wfy-word fit1">' + esc(c.word) + "</div>" +
        (en ? (c.pron ? '<div class="wfy-sub pron">' + esc(c.pron) + "</div>" : "") : c.reading && c.reading !== c.word ? '<div class="wfy-sub">' + esc(c.reading) + "</div>" : "") +
        '<div class="wfy-meaning">' + ruby(c.meaning) + "</div>" +
        (equivOf(c, x.deck.lang) ? '<div class="equiv"><span class="equiv-lab">' + (en ? "JP" : "EN") + "</span><span>" + esc(equivOf(c, x.deck.lang)) + "</span></div>" : "") +
        '<div class="wfy-kuro">' + mascot("happy", 40) + '<p lang="' + x.deck.lang + '">' + markWord(x.sentence, c.word) + "</p></div>" +
        '<div class="row center wfy-actions"><button type="button" id="start-say" class="btn">' + ico("speaker") + esc(t("start.listen")) + '</button>' +
        '<button type="button" id="start-next" class="btn">↻ ' + esc(t("start.another")) + "</button></div></div>";
    }
    startEl.innerHTML = '<div class="start-inner">' +
      '<div class="mode-switch start-mode" role="group" aria-label="Mode"><button type="button" data-m="ja"' + (settings.mode === "ja" ? ' class="on"' : "") + '>日本語</button><button type="button" data-m="en"' + (settings.mode === "en" ? ' class="on"' : "") + ">English</button></div>" +
      '<div class="start-hero"><div class="start-halo">' + mascot("happy", 116) + "</div><h1 class=\"start-title\">" + logo(44) + '</h1><div class="start-tag">' + esc(t("start.tagline")) + "</div></div>" +
      (treatNews ? '<div class="start-note">' + ico("bone") + esc(t("streak.saved", { n: treatNews })) + "</div>" : "") +
      '<div class="start-streak' + (done ? " done" : "") + '">' + ico("paw") + ' <b>' + n + "</b> " + esc(t("streak.unit", { n })) + " · " + esc(done ? t("streak.doneToday") : n ? t("start.keepItUp") : t("streak.zero")) + "</div>" +
      startAccountHtml() +
      word +
      '<button type="button" id="start-go" class="btn btn-primary btn-big start-go">' + esc(t("start.go")) + " →</button>" +
      '<button type="button" id="start-close" class="linkish">' + esc(t("start.browse")) + "</button></div>";
    startEl.querySelector("#start-go").addEventListener("click", () => {
      const target = startTarget();
      closeStart();
      if (location.hash === target) render();
      else location.hash = target;
    });
    startEl.querySelector("#start-close").addEventListener("click", closeStart);
    const next = startEl.querySelector("#start-next");
    if (next) next.addEventListener("click", () => showStart(true));
    const say = startEl.querySelector("#start-say");
    if (say) say.addEventListener("click", () => speak(x.card.word + (x.deck.lang === "ja" ? "。" : ". ") + x.sentence, x.deck.lang, 1));
    startEl.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.m !== settings.mode) {
        setMode(b.dataset.m);
        showStart(true);
      }
    }));
    if (startEl.querySelector("#sync-panel")) wireSyncPanel();
    fitOneLine(startEl);
    const go = startEl.querySelector("#start-go");
    if (go && !startEl.querySelector("#acct-form")) go.focus();
  }

  // ---------- Router ----------
  function render() {
    const h = location.hash || "#/";
    let m;
    if (h === "#/resume") {
      // Jump back into this mode's saved session (with the category it was started with).
      const st = savedFor(settings.mode);
      if (!st) return location.replace("#/");
      const parts = st.id.split(":");
      if (parts[0] === "all" && parts[2]) {
        settings.cat = parts[2];
        saveSettings();
      }
      return location.replace(st.route || "#/");
    }
    if ((m = h.match(/^#\/study\/(.+)$/))) renderStudy(decodeURIComponent(m[1]), "due");
    else if ((m = h.match(/^#\/practice\/(.+)$/))) renderStudy(decodeURIComponent(m[1]), "practice");
    else if ((m = h.match(/^#\/deck\/(.+)$/))) renderDeck(decodeURIComponent(m[1]));
    else if (h === "#/add") renderAdd();
    else if (h === "#/ipa") renderIpa("");
    else if ((m = h.match(/^#\/ipa\/(.+)$/))) renderIpa(decodeURIComponent(m[1]));
    else if (h === "#/ranking") renderRanking();
    else if (h === "#/map" || h === "#/") renderMap();
    else if (h === "#/review") renderHome();
    else if (h === "#/cards") renderCards();
    else if ((m = h.match(/^#\/cat\/(.+)$/))) {
      settings.cat = CATEGORIES.indexOf(m[1]) >= 0 ? m[1] : "all";
      saveSettings();
      return location.replace("#/review");
    }
    else if (h === "#/settings") renderSettings();
    else if (h === "#/account") renderAccount();
    else renderHome();
    document.querySelectorAll(".topbar nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === h));
    buildDrawer();
    fitOneLine(app);
  }
  window.addEventListener("hashchange", () => {
    session = null;
    render();
    window.scrollTo(0, 0);
  });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitOneLine());
  settleStreak();
  applyChrome();
  render();
  showStart();
  if (canSync()) syncNow();

  // Offline support + "Add to Home Screen" (only works when served over http/https).
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    try {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register("sw.js").then((reg) => reg.update()).catch(() => {});
      // When a new version takes over, reload once so you see it straight away.
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || reloaded) return;
        reloaded = true;
        location.reload();
      });
    } catch (e) {}
  }
})();
