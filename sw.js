// Service worker: lets the app open and work offline once it has been
// visited. Bump VERSION whenever app files change so phones pick up updates.
const VERSION = "mamemorise-v22";
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/starter-decks.js",
  "js/decks/ja-business.js",
  "js/decks/ja-feelings.js",
  "js/decks/ja-thinking.js",
  "js/decks/ja-idioms.js",
  "js/decks/en-business.js",
  "js/decks/en-feelings.js",
  "js/decks/en-thinking.js",
  "js/decks/en-idioms.js",
  "js/kuromame-words.js",
  "js/equivalents.js",
  "js/photocards.js",
  "js/ipa.js",
  "js/sync.js",
  "js/sync-config.js",
  "js/app.js",
  "icons/icon.svg",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  // cache: "reload" skips the browser's own HTTP cache, so a new version never stores old files.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// App files and fonts: answer from the cache right away, refresh it in the
// background. Everything else (dictionary lookups, sync) goes straight to the network.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!sameOrigin && !isFont) return;
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: sameOrigin }).then((hit) => {
        const fresh = (sameOrigin ? fetch(req.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(req))
          .then((res) => {
            if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit || (req.mode === "navigate" ? cache.match("index.html") : undefined));
        return hit || fresh;
      })
    )
  );
});
