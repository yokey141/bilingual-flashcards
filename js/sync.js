// Sync between devices.
// Each device keeps everything in its own browser storage. When you link
// devices with the same sync code, the app merges both copies and saves the
// result to a small online store (a Firebase Firestore document named after
// the code). Merging, rather than overwriting, means nothing is lost if you
// study on both devices before they sync.
(function () {
  "use strict";
  const cfg = window.SYNC_CONFIG || {};
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I mix-ups

  function newCode() {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => ALPHABET[b % 32]).join("");
    return chars.slice(0, 4) + "-" + chars.slice(4, 8) + "-" + chars.slice(8, 12);
  }
  function normalizeCode(input) {
    const raw = String(input || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/I/g, "1");
    if (raw.length !== 12 || /[01]/.test(raw)) return null;
    return raw.slice(0, 4) + "-" + raw.slice(4, 8) + "-" + raw.slice(8, 12);
  }

  const configured = () => !!(cfg.firebaseProjectId && cfg.firebaseApiKey);
  const docUrl = (code) =>
    "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(cfg.firebaseProjectId) +
    "/databases/(default)/documents/sync/" + encodeURIComponent(code) + "?key=" + encodeURIComponent(cfg.firebaseApiKey);

  // Returns the stored data, null if nothing is stored yet; throws on network/server errors.
  function pull(code) {
    return fetch(docUrl(code), { cache: "no-store" }).then((r) => {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("sync " + r.status);
      return r.json().then((doc) => {
        const s = doc.fields && doc.fields.data && doc.fields.data.stringValue;
        return s ? JSON.parse(s) : null;
      });
    });
  }
  function push(code, data, keepalive) {
    const body = JSON.stringify({ fields: { data: { stringValue: JSON.stringify(data) }, updated: { integerValue: String(Date.now()) } } });
    return fetch(docUrl(code), { method: "PATCH", headers: { "Content-Type": "application/json" }, body, keepalive: !!keepalive && body.length < 60000 }).then((r) => {
      if (!r.ok) throw new Error("sync " + r.status);
    });
  }

  // ---------- Merging two copies ----------
  // data = { decks, progress, stats, tomb }
  //   card.u / deck.u: when it was last added or edited (ms)
  //   progress[key].lastSeen: when the word was last reviewed
  //   tomb: when something was deleted ("deckId", "deckId|cardId", "p:deckId|cardId" for reset progress)
  function merge(a, b) {
    a = a || {};
    b = b || {};
    const tomb = Object.assign({}, a.tomb || {});
    Object.entries(b.tomb || {}).forEach(([k, v]) => (tomb[k] = Math.max(tomb[k] || 0, v)));
    const dead = (key, u) => tomb[key] != null && tomb[key] >= (u || 0);

    const decksB = new Map((b.decks || []).map((d) => [d.id, d]));
    const out = [];
    const seen = new Set();
    (a.decks || []).concat(b.decks || []).forEach((d) => {
      if (seen.has(d.id)) return;
      seen.add(d.id);
      const da = (a.decks || []).find((x) => x.id === d.id);
      const db = decksB.get(d.id);
      const newest = !da ? db : !db ? da : (db.u || 0) > (da.u || 0) ? db : da;
      const cardsA = (da && da.cards) || [];
      const cardsB = (db && db.cards) || [];
      const deckU = Math.max((da && da.u) || 0, (db && db.u) || 0, ...cardsA.concat(cardsB).map((c) => c.u || 0));
      if (dead(d.id, deckU)) return;
      const byB = new Map(cardsB.map((c) => [c.id, c]));
      const cards = [];
      const cseen = new Set();
      cardsA.concat(cardsB).forEach((c) => {
        if (cseen.has(c.id)) return;
        cseen.add(c.id);
        const ca = cardsA.find((x) => x.id === c.id);
        const cb = byB.get(c.id);
        const pick = !ca ? cb : !cb ? ca : (cb.u || 0) > (ca.u || 0) ? cb : ca;
        if (!dead(d.id + "|" + c.id, pick.u)) cards.push(pick);
      });
      out.push(Object.assign({}, newest, { cards }));
    });

    const progress = {};
    const pa = a.progress || {};
    const pb = b.progress || {};
    new Set(Object.keys(pa).concat(Object.keys(pb))).forEach((k) => {
      const x = pa[k];
      const y = pb[k];
      const pick = !x ? y : !y ? x : (y.lastSeen || 0) > (x.lastSeen || 0) || ((y.lastSeen || 0) === (x.lastSeen || 0) && (y.reviews || 0) > (x.reviews || 0)) ? y : x;
      if (!dead("p:" + k, pick.lastSeen)) progress[k] = pick;
    });

    const sa = a.stats || {};
    const sb = b.stats || {};
    const days = Array.from(new Set((sa.days || []).concat(sb.days || [])));
    const toTime = (s) => {
      const [y, m, d] = s.split("-").map(Number);
      return new Date(y, m - 1, d).getTime();
    };
    days.sort((x, y) => toTime(x) - toTime(y));
    // Streak = consecutive days ending on the most recent study day.
    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (i === days.length - 1 || Math.round((toTime(days[i + 1]) - toTime(days[i])) / 86400000) === 1) streak++;
      else break;
    }
    const saved = Array.from(new Set((sa.saved || []).concat(sb.saved || []))).slice(-60); // days kept alive by a treat
    const stats = { streak, best: Math.max(sa.best || 0, sb.best || 0, streak), last: days[days.length - 1] || null, days: days.slice(-120), saved };

    return { decks: out, progress, stats, tomb };
  }

  window.Sync = { configured, newCode, normalizeCode, pull, push, merge };
})();
