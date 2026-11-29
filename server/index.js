// GetTogether standalone server — plain Node + Express, no build step.
// Serves, from ONE address: the landing page at /, the app at /app
// (hash routes inside), the Super Admin dashboard at /admin, the REST API
// at /api/*, and the PWA manifest + service worker at the root.
const fs = require("fs");
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");

// BUILD_VERSION — bump this on EVERY redeploy. It is the single source of
// truth for the build number and is injected into the files below:
//   * the service worker script URL (/sw.v7.js) and its cache name
//     (gettogether-v7) — a fresh URL per build, so the browser's worker
//     update check can never be served a stale cached sw.js. This is the
//     durable fix for the host forcing max-age=7d on .js files, which
//     defeated the no-cache header on /sw.js (the user stayed on worker v5
//     for days after the 13:30 redeploy even though the server already
//     served v6). A new script URL for the same scope replaces the old
//     registration; the new worker deletes old caches on activate.
//   * the ?v= params on the app shell assets (/app.css?v=7 …).
// The old unversioned /sw.js is kept as an alias (same file, no-cache) so
// the previous registration's update check still has something to fetch.
const BUILD_VERSION = "21";
const PUB = path.join(__dirname, "..", "public");

// Templates are read once at startup and served from memory with the
// version token replaced — no per-request disk reads, and the token can
// never leak to a client (a missing token would show up in verification).
function withVersion(file) {
  return fs.readFileSync(path.join(PUB, file), "utf8").split("__BUILD_VERSION__").join(BUILD_VERSION);
}
const SW_SCRIPT = withVersion("sw.js");
const INDEX_HTML = withVersion("index.html");
const APP_HTML = withVersion("app.html");
const PRIVACY_HTML = withVersion("privacy.html");
const TERMS_HTML = withVersion("terms.html");
const SW_URL = "/sw.v" + BUILD_VERSION + ".js";

const { initDb } = require("./db");
const api = require("./api"); // safe before initDb: it only touches the db inside request handlers

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(cookieParser());
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: false, limit: "15mb" }));

// Health check (also useful for Hostinger's process monitor).
app.get("/api/health", (req, res) => res.json({ ok: true, app: "GetTogether standalone", time: new Date().toISOString() }));

app.use("/api", api);

// Uploaded files (event photos, vendor photos, gift proof screenshots).
app.use("/uploads", express.static(path.join(__dirname, "..", "data", "uploads"), { maxAge: "7d" }));

// The service worker must never be served stale: browsers only pick up
// a new worker when they fetch a fresh sw.js, so it gets no-cache.
// NOTE: the no-cache header alone was NOT enough — the host's front
// server overrides Cache-Control for .js files with max-age=604800 (7d),
// so the browser's update check kept seeing the old cached script. That
// is why the worker is now also served at a VERSIONED URL (see
// BUILD_VERSION above): a URL the browser has never fetched cannot be
// served stale from any cache. Both routes sit BEFORE express.static,
// because static overwrites a Cache-Control header set by earlier
// middleware with its own maxAge value.

// Public files: landing page + app shell + PWA files + assets.
function serveSw(req, res) {
  res.set("Cache-Control", "no-cache, no-store, must-revalidate");
  res.set("Service-Worker-Allowed", "/");
  res.type("application/javascript");
  res.send(SW_SCRIPT);
}
app.get("/sw.js", serveSw); // legacy alias — the previous registration's update check
app.get(SW_URL, serveSw); // versioned URL — the one pages register now
// v18: Digital Asset Links for the GetTogether APK (package
// net.appsnation.gettogether) — Chrome checks this to hide the URL bar
// in the Trusted Web Activity. It MUST be served as JSON at exactly
// /.well-known/assetlinks.json. express.static ignores dotfiles by
// default, so without this explicit route the request would fall
// through to the landing-page SPA fallback (as .webmanifest did).
app.get("/.well-known/assetlinks.json", (req, res) => {
  res.type("application/json");
  res.sendFile(path.join(PUB, ".well-known", "assetlinks.json"));
});
app.use(express.static(PUB, { maxAge: "1h", index: false }));

// App shell (hash routing inside) and admin shell (same file, boots admin).
app.get(["/app", "/app/*"], (req, res) => res.send(APP_HTML));
app.get(["/admin", "/admin/*"], (req, res) => res.send(APP_HTML));

// Public legal pages — plain HTML, no sign-in needed.
app.get(["/privacy", "/privacy.html"], (req, res) => res.send(PRIVACY_HTML));
app.get(["/terms", "/terms.html"], (req, res) => res.send(TERMS_HTML));

// Landing page at / (and any other unknown path falls back to it).
app.get(["/", "/index.html"], (req, res) => res.send(INDEX_HTML));
app.use((req, res) => res.send(INDEX_HTML));

// The database (sql.js) loads its WebAssembly module asynchronously, so
// the server only starts listening once initDb() has created/loaded
// data/gettogether.db and seeded the vendor directory.
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`GetTogether standalone listening on http://localhost:${PORT}`);
    console.log(`Landing: /   App: /app   Admin: /admin   API: /api/health`);
  });
}).catch((err) => {
  console.error("Failed to start: database could not be initialised.", err);
  process.exit(1);
});
