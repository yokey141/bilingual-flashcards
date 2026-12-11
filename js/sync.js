// Accounts and sync between devices.
// Each device keeps everything in its own browser storage. When you log in
// with the same username and password on your laptop and phone, the app merges
// both copies and saves the result to your account (a Firebase Firestore
// document that only you can read, protected by Firebase Authentication).
// Merging, rather than overwriting, means nothing is lost if you study on both
// devices before they sync.
(function () {
  "use strict";
  const cfg = window.SYNC_CONFIG || {};
  const configured = () => !!(cfg.firebaseProjectId && cfg.firebaseApiKey);
  const key = () => "?key=" + encodeURIComponent(cfg.firebaseApiKey);

  // Usernames are turned into a login id that Firebase accepts. If someone types
  // an email address instead, it is used as it is.
  const USER_DOMAIN = "@users.mamemorise.yokey141.github.io";
  function cleanName(input) {
    const s = String(input || "").trim().toLowerCase();
    if (s.indexOf("@") > 0) return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? s : null;
    return /^[a-z0-9_.-]{3,20}$/.test(s) ? s : null;
  }
  const loginId = (name) => (name.indexOf("@") > 0 ? name : name + USER_DOMAIN);

  // Firebase error codes -> short names the app shows messages for.
  function authError(code) {
    code = String(code || "");
    if (/EMAIL_EXISTS/.test(code)) return "taken";
    if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(code)) return "wrong";
    if (/WEAK_PASSWORD/.test(code)) return "weak";
    if (/TOO_MANY_ATTEMPTS/.test(code)) return "tooMany";
    if (/USER_DISABLED/.test(code)) return "disabled";
    if (/OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND|API_KEY|PERMISSION_DENIED/.test(code)) return "setup";
    return "network";
  }
  function authCall(path, body) {
    return fetch("https://identitytoolkit.googleapis.com/v1/accounts:" + path + key(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.assign({ returnSecureToken: true }, body)),
    }).then(
      (r) => r.json().catch(() => ({})).then((j) => {
        if (!r.ok || !j.idToken) {
          const e = new Error("auth");
          e.kind = authError(j.error && j.error.message);
          throw e;
        }
        return { uid: j.localId, idToken: j.idToken, refresh: j.refreshToken, exp: Date.now() + (parseInt(j.expiresIn, 10) || 3600) * 1000 };
      }),
      () => {
        const e = new Error("auth");
        e.kind = "network";
        throw e;
      }
    );
  }
  // name must already be cleaned with cleanName().
  const signUp = (name, password) => authCall("signUp", { email: loginId(name), password }).then((u) => Object.assign(u, { name }));
  const logIn = (name, password) => authCall("signInWithPassword", { email: loginId(name), password }).then((u) => Object.assign(u, { name }));

  // Login tokens last an hour; this swaps the long-lived refresh token for a new one.
  // Resolves to the (updated) user, or rejects with kind "expired" if they must log in again.
  function fresh(user) {
    if (user.idToken && user.exp - 60000 > Date.now()) return Promise.resolve(user);
    return fetch("https://securetoken.googleapis.com/v1/token" + key(), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(user.refresh),
    }).then((r) => r.json().catch(() => ({})).then((j) => {
      if (!r.ok || !j.id_token) {
        const e = new Error("token");
        e.kind = r.status === 400 ? "expired" : "network";
        throw e;
      }
      return Object.assign({}, user, { idToken: j.id_token, refresh: j.refresh_token || user.refresh, exp: Date.now() + (parseInt(j.expires_in, 10) || 3600) * 1000 });
    }));
  }

  const docUrl = (uid) =>
    "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(cfg.firebaseProjectId) +
    "/databases/(default)/documents/users/" + encodeURIComponent(uid) + key();
  const authHeader = (user) => ({ Authorization: "Bearer " + user.idToken });

  // Returns the stored data, null if nothing is stored yet; throws on network/server errors.
  function pull(user) {
    return fetch(docUrl(user.uid), { cache: "no-store", headers: authHeader(user) }).then((r) => {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("sync " + r.status);
      return r.json().then((doc) => {
        const s = doc.fields && doc.fields.data && doc.fields.data.stringValue;
        return s ? JSON.parse(s) : null;
      });
    });
  }
  function push(user, data) {
    const body = JSON.stringify({ fields: { data: { stringValue: JSON.stringify(data) }, updated: { integerValue: String(Date.now()) } } });
    return fetch(docUrl(user.uid), { method: "PATCH", headers: Object.assign({ "Content-Type": "application/json" }, authHeader(user)), body }).then((r) => {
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

  window.Sync = { configured, cleanName, signUp, logIn, fresh, pull, push, merge };
})();
