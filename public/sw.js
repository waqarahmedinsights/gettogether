/* GetTogether standalone service worker — served from the site root so
   its scope covers /, /app and /admin. That is what lets Chrome fire
   beforeinstallprompt and lets the app install from the website.
   Strategy: app shell + landing cached for offline; API always network.
   CACHE name carries __BUILD_VERSION__ — the server replaces that token
   with the build number (see server/index.js BUILD_VERSION), so every
   redeploy gets a fresh cache name and the activate handler below deletes
   all older caches. */
var CACHE = "gettogether-v__BUILD_VERSION__";
var CORE = [
  "/",
  "/index.html",
  "/app",
  "/app.html",
  "/app.js",
  "/app.css",
  "/privacy",
  "/terms",
  "/premium.js",
  "/qr.js",
  "/manifest.webmanifest",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/icon-maskable-512.png",
  "/assets/apple-touch-icon.png",
  "/assets/gettogether-logo.png",
  "/assets/hero-invite.webp",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () { /* keep installing if one asset fails */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  // API + uploads are always network (fresh data, user content).
  if (url.pathname.indexOf("/api/") === 0 || url.pathname.indexOf("/uploads/") === 0) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      // Shell pages AND shell code (app.js / app.css / premium.js):
      // network first, fall back to cache offline — so a redeploy's new
      // code reaches the phone instead of the old cached copy.
      var isShell = url.pathname === "/" || url.pathname === "/app" || url.pathname === "/admin" || url.pathname === "/privacy" || url.pathname === "/terms" || url.pathname === "/index.html" || url.pathname === "/app.html" || url.pathname === "/app.js" || url.pathname === "/app.css" || url.pathname === "/premium.js" || url.pathname.indexOf("/app/") === 0;
      // cache:"reload" matters: a plain fetch() consults the HTTP cache,
      // and the host forces max-age=7d on .js/.css files, so a plain
      // "network-first" fetch could still return a week-old file without
      // ever reaching the server. "reload" bypasses the HTTP cache (and
      // refreshes it) — the only fetch the worker makes that must be
      // truly fresh. On failure it still falls back to the cache below.
      var network = fetch(req, isShell ? { cache: "reload" } : undefined).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      if (isShell) {
        return network.catch(function () { return cached || caches.match("/app.html"); });
      }
      return cached || network;
    })
  );
});
