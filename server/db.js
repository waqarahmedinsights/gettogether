// SQLite database for the GetTogether standalone app.
// Schema is a port of the original app's Drizzle migrations (0001-0041)
// plus multi-user tables (users, sessions) — the original kept a single
// profile row; a real web app needs real accounts.
//
// PURE-JS SQLite (sql.js): Hostinger's Node Web App cannot build or load the
// better-sqlite3 native module (startup crash: "Could not locate the bindings
// file"), so the database runs on sql.js — SQLite compiled to WebAssembly,
// zero native code, zero build step on the server. The rest of the server
// keeps using the same better-sqlite3-style call pattern through the small
// compatibility wrapper below: db.prepare(sql).run/.get/.all, db.exec and
// db.transaction. sql.js keeps the database in memory, so every mutating
// call writes the whole DB file back to disk (persist) — data survives
// restarts.
const fs = require("fs");
const os = require("os");
const path = require("path");
const initSqlJs = require("sql.js");
const { VENDORS } = require("./seed");

const DATA_DIR = path.join(__dirname, "..", "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, "gettogether.db");

// v15 — data-safety: the DB file lives INSIDE the deployment directory,
// so a Hostinger redeploy replaces the directory and the live data is
// lost (this wiped the 10 demo vendors / 5 users / 3 events on the v14
// redeploy). A backup copy lives in a sibling directory OUTSIDE the
// deployment folder — gettogether-data next to the app directory —
// which a redeploy does not touch. Every persist also writes the
// backup; on boot, a missing primary DB is restored from it before
// seeding fresh. Never a hardcoded VM path: it is computed relative
// to the app root, so it works on Hostinger and in local test copies.
//
// v17 — WHY THE v15 BACKUP DID NOT SAVE THE LIVE DATA (27 Nov 2026):
// The v16 deploy (11:00 PKT) reset the live DB to seed again —
// demo-host-02 came back isNew:true with user id 2 (was id 12),
// demo-host-01 id 1 (was id 11), demo-guest-01 id 3 (was id 14).
// The v15 code was correct in isolation (its local round-trip passed),
// but it had ONE backup location and NO observability: backupDb()
// swallowed every failure with a console.warn, and nothing logged
// whether a backup file existed at boot. From code alone we cannot
// tell whether (H1) the sibling write never succeeded on Hostinger —
// the Node process may not be allowed to create a folder next to the
// app directory, so no backup ever existed — or (H2) the redeploy
// wiped the sibling folder together with the app folder. v17 therefore:
//   (a) writes the backup to SEVERAL independent locations and restores
//       from the first one that has a file, so one bad path cannot lose
//       the data;
//   (b) logs the resolved paths + per-location status at boot and every
//       backup failure as an ERROR, so the Hostinger Node logs now show
//       exactly what happened;
//   (c) verifies each backup write (size match) and never lets a fresh
//       seed overwrite a backup that was present at boot but failed to
//       restore (protectBackups flag).
// What v17 still cannot prove from code alone: which Hostinger folder
// the app runs from and what a redeploy deletes. After the v17 deploy,
// read the Node app logs in hPanel for the "[db] backup" lines and
// check in File Manager whether a gettogether-data folder exists next
// to the app folder and in the account home — that settles H1 vs H2.
const BACKUP_DIR = path.join(__dirname, "..", "..", "gettogether-data");
const BACKUP_UPLOADS_DIR = path.join(BACKUP_DIR, "uploads");
const BACKUP_DB_PATH = path.join(BACKUP_DIR, "gettogether.db");

// v17: every place a backup is kept. Order = restore preference.
//   1. sibling of the app folder (v15 behaviour — survives a redeploy
//      that only replaces the app folder);
//   2. the account home directory (Hostinger runs the Node app as the
//      hosting user, whose home is outside any deployment folder and is
//      normally writable — the most likely durable spot on shared hosting);
//   3. sibling of the app folder's PARENT, in case the app root is
//      nested one level deeper than assumed;
//   4. GT_BACKUP_DIR, when the operator pins a known-durable path.
// Each entry is { dir, db, uploads, label }.
function backupCandidates() {
  const list = [];
  const seen = new Set();
  function add(dir, label) {
    if (!dir) return;
    const norm = path.resolve(dir);
    if (seen.has(norm)) return;
    seen.add(norm);
    list.push({ dir: norm, db: path.join(norm, "gettogether.db"), uploads: path.join(norm, "uploads"), label });
  }
  if (process.env.GT_BACKUP_DIR) add(process.env.GT_BACKUP_DIR, "env GT_BACKUP_DIR");
  add(BACKUP_DIR, "sibling of app folder");
  try { add(path.join(os.homedir(), "gettogether-data"), "account home"); } catch {}
  add(path.join(__dirname, "..", "..", "..", "gettogether-data"), "sibling of app parent");
  return list;
}

let lastBackupError = null;   // v17: last backup failure, for the admin status
let lastBackupOkAt = null;    // v17: ISO time of the last verified backup write
let protectBackups = false;   // v17: set at boot when a backup existed but the restore failed — a fresh seed must never overwrite it
let bootBackupLogged = false; // v17: log the one-line "backup healthy" note once per boot

let SQL = null;   // sql.js module, set by initDb()
let sqlDb = null; // sql.js Database instance (in-memory copy of the file)
let initialised = false;
let suppressPersist = 0; // >0 while inside db.transaction()

function assertReady() {
  if (!initialised || !sqlDb) throw new Error("Database is not initialised yet — call initDb() first.");
}

// Write the in-memory database back to disk so data survives restarts.
function persist() {
  if (!sqlDb || suppressPersist > 0) return;
  fs.writeFileSync(DB_PATH, Buffer.from(sqlDb.export()));
  backupDb(); // v15: keep the sibling backup in step with every save
}

// Recursively copy files that are new or changed (compared by size)
// from srcDir into dstDir. Used both ways: live uploads -> backup and
// backup uploads -> live on restore.
function syncDir(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const name of fs.readdirSync(srcDir)) {
    const src = path.join(srcDir, name);
    const dst = path.join(dstDir, name);
    const st = fs.statSync(src);
    if (st.isDirectory()) { syncDir(src, dst); continue; }
    if (!st.isFile()) continue;
    let copy = true;
    try { copy = fs.statSync(dst).size !== st.size; } catch {}
    if (copy) fs.copyFileSync(src, dst);
  }
}

// v15: copy the DB file (and any new/changed uploads) to the sibling
// backup directory outside the deployment folder. Best-effort by
// design: a failed backup must never break a save or crash the server
// — the live DB is still safe; the worst case is a stale backup.
// v17: the same copy now goes to EVERY backup location (see
// backupCandidates), each write is verified (backup size must equal
// the primary size), and every failure is logged as an ERROR with the
// location that failed — the v15 version swallowed failures with a
// single warn, which is how the missing live backup went unnoticed.
// A location that fails is skipped; the others still protect the data.
function backupDb() {
  let okCount = 0;
  const errors = [];
  let primarySize = 0;
  try { primarySize = fs.statSync(DB_PATH).size; } catch {}
  for (const loc of backupCandidates()) {
    try {
      // v17: never let a fresh seed destroy the only copy — if a backup
      // was present at boot but the restore failed, do not overwrite it
      // (the admin restores it via Dashboard → /api/admin/restore).
      if (protectBackups && fs.existsSync(loc.db)) {
        errors.push(loc.label + ": protected (backup present at boot, restore failed — not overwriting)");
        continue;
      }
      fs.mkdirSync(loc.uploads, { recursive: true });
      fs.copyFileSync(DB_PATH, loc.db);
      const st = fs.statSync(loc.db);
      if (!primarySize || st.size !== primarySize) throw new Error("backup size " + st.size + " != primary size " + primarySize);
      syncDir(UPLOAD_DIR, loc.uploads);
      okCount++;
    } catch (e) {
      errors.push(loc.label + ": " + e.message);
    }
  }
  if (okCount > 0) {
    lastBackupOkAt = new Date().toISOString();
    lastBackupError = errors.length ? errors.join(" | ") : null;
    if (!bootBackupLogged) {
      bootBackupLogged = true;
      console.log("[db] Backup healthy — " + okCount + " location(s) in step" + (errors.length ? " (failed: " + errors.join(" | ") + ")" : ""));
    }
  } else {
    lastBackupError = errors.join(" | ") || "no backup location available";
    console.error("[db] ERROR: backup failed at ALL locations — data will NOT survive a redeploy: " + lastBackupError);
  }
}

// v15: if the primary DB file is gone (a redeploy replaced the
// deployment directory), restore it from the sibling backup before
// seeding fresh. Returns true when a restore happened.
// v17: tries EVERY backup location in preference order and restores
// from the first one that has a file. If a backup file exists but none
// of them can be restored, the fresh seed must not overwrite the only
// copy (protectBackups) — the admin restores it by hand instead.
function restoreFromBackup() {
  if (fs.existsSync(DB_PATH)) return false;
  const cands = backupCandidates();
  const withFile = cands.filter((c) => { try { return fs.existsSync(c.db); } catch { return false; } });
  if (!withFile.length) {
    console.log("[db] No backup file found at boot at any of: " + cands.map((c) => c.label + " (" + c.db + ")").join(", ") + " — starting fresh (seed).");
    return false;
  }
  for (const loc of withFile) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      fs.copyFileSync(loc.db, DB_PATH);
      syncDir(loc.uploads, UPLOAD_DIR);
      console.log("[db] Primary database was missing — restored from backup at " + loc.label + " (" + loc.db + ").");
      return true;
    } catch (e) {
      console.error("[db] ERROR: could not restore from backup at " + loc.label + " (" + loc.db + "): " + e.message);
    }
  }
  protectBackups = true;
  console.error("[db] ERROR: backup file(s) present at boot but restore failed — fresh seed will NOT overwrite them. Restore via Dashboard → /api/admin/restore.");
  return false;
}

// v15: status of the sibling backup (for the admin backup endpoints).
// v17: reports every backup location, the last backup error and the
// protect flag. The v15 fields (backupExists / backupSize /
// backupUpdatedAt) still describe the FIRST healthy location, so the
// existing admin checks keep working.
function getBackupStatus() {
  const primary = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH) : null;
  const locations = backupCandidates().map((c) => {
    let st = null;
    try { st = fs.statSync(c.db); } catch {}
    return { label: c.label, dir: c.dir, exists: !!st, size: st ? st.size : 0, updatedAt: st ? new Date(st.mtimeMs).toISOString() : null };
  });
  const first = locations.find((l) => l.exists) || null;
  return {
    primaryExists: !!primary,
    primarySize: primary ? primary.size : 0,
    backupExists: !!first,
    backupSize: first ? first.size : 0,
    backupUpdatedAt: first ? first.updatedAt : null,
    backupDir: "gettogether-data (sibling of the app folder — survives redeploys)",
    locations,
    lastBackupError,
    lastBackupOkAt,
    protected: protectBackups,
  };
}

// v15: replace the live DB with an uploaded backup file (POST
// /api/admin/restore) and re-initialise the server on it. The file is
// validated as a GetTogether SQLite database first; a bad file never
// touches the live DB. The schema/migrations run again so a backup
// from an older build still works, and the sibling backup is refreshed.
function replaceDb(buffer) {
  assertReady();
  if (!SQL) throw new Error("Database is not initialised yet.");
  let probe = null;
  try {
    probe = new SQL.Database(new Uint8Array(buffer));
    const rows = probe.exec("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'users'");
    if (!rows.length || !rows[0].values.length || !rows[0].values[0][0]) {
      throw new Error("That file has no users table — it is not a GetTogether database.");
    }
  } catch (e) {
    if (probe) { try { probe.close(); } catch {} }
    throw new Error(e.message && e.message.indexOf("users table") !== -1 ? e.message : "That file is not a valid GetTogether database.");
  }
  try { probe.close(); } catch {}
  fs.writeFileSync(DB_PATH, Buffer.from(buffer));
  try { sqlDb.close(); } catch {}
  sqlDb = new SQL.Database(fs.readFileSync(DB_PATH));
  applySchema();
  // v17: an admin-initiated restore is deliberate — the restored DB is
  // the good copy, so it may overwrite a backup that was protected at
  // boot (protectBackups only guards against a fresh SEED overwriting).
  protectBackups = false;
  persist();
  return {
    users: db.prepare("SELECT COUNT(*) AS n FROM users").get().n,
    events: db.prepare("SELECT COUNT(*) AS n FROM events").get().n,
    vendors: db.prepare("SELECT COUNT(*) AS n FROM vendors").get().n,
  };
}

function cleanParams(params) {
  return (params || []).map((v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v));
}

function lastInsertRowId() {
  const res = sqlDb.exec("SELECT last_insert_rowid() AS id");
  if (res.length && res[0].values.length) return res[0].values[0][0];
  return 0;
}

function makeStatement(sql) {
  return {
    run(...params) {
      assertReady();
      const stmt = sqlDb.prepare(sql);
      try {
        stmt.bind(cleanParams(params));
        stmt.step();
      } finally {
        stmt.free();
      }
      const out = { changes: sqlDb.getRowsModified(), lastInsertRowid: lastInsertRowId() };
      persist();
      return out;
    },
    get(...params) {
      assertReady();
      const stmt = sqlDb.prepare(sql);
      try {
        stmt.bind(cleanParams(params));
        return stmt.step() ? stmt.getAsObject() : undefined;
      } finally {
        stmt.free();
      }
    },
    all(...params) {
      assertReady();
      const stmt = sqlDb.prepare(sql);
      const rows = [];
      try {
        stmt.bind(cleanParams(params));
        while (stmt.step()) rows.push(stmt.getAsObject());
        return rows;
      } finally {
        stmt.free();
      }
    },
  };
}

// Compatibility wrapper: same surface the server code already uses.
const db = {
  prepare(sql) { return makeStatement(sql); },
  exec(sql) {
    assertReady();
    sqlDb.exec(sql);
    persist();
  },
  transaction(fn) {
    return function (...args) {
      assertReady();
      sqlDb.exec("BEGIN TRANSACTION");
      suppressPersist++;
      try {
        const out = fn(...args);
        suppressPersist--;
        sqlDb.exec("COMMIT");
        persist();
        return out;
      } catch (e) {
        suppressPersist--;
        try { sqlDb.exec("ROLLBACK"); } catch {}
        throw e;
      }
    };
  },
  // No-op: sql.js has no pragmas. WAL/foreign-keys are not needed here
  // (the schema declares no FOREIGN KEY constraints).
  pragma() { return undefined; },
};

async function initDb() {
  if (initialised) return;
  SQL = await initSqlJs({
    locateFile: (file) => path.join(__dirname, "..", "node_modules", "sql.js", "dist", file),
  });
  // v17: boot diagnostics — resolved backup paths + per-location
  // status, so the Hostinger Node logs show exactly where backups
  // live and whether one exists before any restore/seed decision.
  // (This is what would have settled the v16 wipe: the v15 boot
  // logged nothing when no backup existed.)
  try {
    const lines = backupCandidates().map((c) => {
      let st = null;
      try { st = fs.statSync(c.db); } catch {}
      return c.label + " " + c.db + (st ? " (backup present, " + st.size + " bytes, " + new Date(st.mtimeMs).toISOString() + ")" : " (no backup file)");
    });
    console.log("[db] Backup locations at boot:\n[db]   " + lines.join("\n[db]   "));
  } catch (e) { console.warn("[db] Could not list backup locations:", e.message); }
  // v15: if the primary DB file is gone (a redeploy replaced the
  // deployment directory), restore it from the sibling backup first —
  // the backup lives outside the deployment folder, so it survives.
  restoreFromBackup();
  // Load the on-disk database if one exists (standard SQLite file format),
  // otherwise start empty — the schema below creates every table.
  sqlDb = fs.existsSync(DB_PATH) ? new SQL.Database(fs.readFileSync(DB_PATH)) : new SQL.Database();
  initialised = true;
  applySchema();
  persist();
}

// v15: schema + seed + migrations, factored out of initDb so a restored
// database (POST /api/admin/restore) gets exactly the same treatment.
// Every statement is idempotent (CREATE TABLE IF NOT EXISTS, guarded
// ALTERs, count-guarded seeds), so running it twice is safe.
function applySchema() {
  db.exec(`

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'host',
  religion TEXT NOT NULL DEFAULT 'muslim',
  country TEXT NOT NULL DEFAULT 'Pakistan',
  city TEXT NOT NULL DEFAULT 'Karachi',
  admin_id TEXT NOT NULL DEFAULT '',
  admin_pass_hash TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  event_id INTEGER,
  read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  religion TEXT NOT NULL,
  kind TEXT NOT NULL,
  event_type TEXT NOT NULL,
  theme_id TEXT NOT NULL DEFAULT 'royal-gold',
  host1 TEXT NOT NULL DEFAULT '',
  host2 TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Karachi',
  description TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  font_id TEXT NOT NULL DEFAULT 'classic',
  filter_id TEXT NOT NULL DEFAULT 'none',
  overlay_id TEXT NOT NULL DEFAULT 'none',
  stickers TEXT NOT NULL DEFAULT '',
  slides TEXT NOT NULL DEFAULT '',
  family1 TEXT NOT NULL DEFAULT '',
  family2 TEXT NOT NULL DEFAULT '',
  song_key TEXT NOT NULL DEFAULT '',
  voice_key TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Pakistan',
  voice_lang TEXT NOT NULL DEFAULT 'english',
  collage_as_invite INTEGER NOT NULL DEFAULT 0,
  bride_photo_key TEXT NOT NULL DEFAULT '',
  groom_photo_key TEXT NOT NULL DEFAULT '',
  couple_photo_key TEXT NOT NULL DEFAULT '',
  invite_token TEXT NOT NULL DEFAULT '',
  invite_code TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  story_settings TEXT NOT NULL DEFAULT '',
  salami_amounts TEXT NOT NULL DEFAULT '',
  guest_limit INTEGER NOT NULL DEFAULT 0,
  bride_limit INTEGER NOT NULL DEFAULT 0,
  groom_limit INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS sub_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  date_text TEXT NOT NULL DEFAULT '',
  time_text TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT '',
  venue_address TEXT NOT NULL DEFAULT '',
  venue_lat REAL,
  venue_lng REAL,
  theme_id TEXT NOT NULL DEFAULT '',
  greeting TEXT NOT NULL DEFAULT '',
  card_image_key TEXT NOT NULL DEFAULT '',
  card_bg TEXT NOT NULL DEFAULT '',
  card_accent TEXT NOT NULL DEFAULT '',
  card_ink TEXT NOT NULL DEFAULT '',
  card_art TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS guests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  side TEXT NOT NULL DEFAULT 'Common',
  status TEXT NOT NULL DEFAULT 'invited',
  plus_count INTEGER NOT NULL DEFAULT 0,
  adults INTEGER NOT NULL DEFAULT 1,
  kids INTEGER NOT NULL DEFAULT 0,
  function_name TEXT NOT NULL DEFAULT '',
  table_name TEXT NOT NULL DEFAULT '',
  menu_choice TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT '',
  age_group TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  guest_name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT 'Card',
  link TEXT NOT NULL DEFAULT '',
  proof_key TEXT NOT NULL DEFAULT '',
  tracking_link TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  blob_key TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS budget_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  category TEXT NOT NULL DEFAULT 'Other',
  name TEXT NOT NULL,
  estimated INTEGER NOT NULL DEFAULT 0,
  actual INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  due_text TEXT NOT NULL DEFAULT '',
  paid INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS todos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  due_text TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  parent_id INTEGER NOT NULL DEFAULT 0,
  reminder_text TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS event_schedule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  time_text TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS co_planners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Helper',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Venue',
  description TEXT NOT NULL DEFAULT '',
  budget_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS job_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL,
  vendor_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  rating_x10 INTEGER NOT NULL DEFAULT 0,
  pitch TEXT NOT NULL DEFAULT '',
  price_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'applied',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS vendor_profile (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  business_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Venue',
  city TEXT NOT NULL DEFAULT 'Karachi',
  area TEXT NOT NULL DEFAULT '',
  price TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  vendor_id TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  verified INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT '',
  rating REAL NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  price TEXT NOT NULL DEFAULT '',
  distance_km REAL NOT NULL DEFAULT 0,
  tagline TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  verified INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL DEFAULT 0,
  chat_id INTEGER,
  sender TEXT NOT NULL,
  body TEXT NOT NULL,
  attachment_key TEXT NOT NULL DEFAULT '',
  attachment_name TEXT NOT NULL DEFAULT '',
  attachment_type TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  course TEXT NOT NULL DEFAULT 'Main Dishes',
  name TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  job_id INTEGER NOT NULL DEFAULT 0,
  vendor_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  price_amount INTEGER NOT NULL DEFAULT 0,
  services TEXT NOT NULL DEFAULT '',
  date_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT NOT NULL DEFAULT '',
  booking_id INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS group_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL DEFAULT 'guest',
  body TEXT NOT NULL DEFAULT '',
  attachment_key TEXT NOT NULL DEFAULT '',
  attachment_name TEXT NOT NULL DEFAULT '',
  attachment_type TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  vendor_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  event_id INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS payment_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  wallet_name TEXT NOT NULL DEFAULT '',
  wallet_number TEXT NOT NULL DEFAULT '',
  bank_account TEXT NOT NULL DEFAULT '',
  card_holder TEXT NOT NULL DEFAULT '',
  card_last4 TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS vendor_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL,
  blob_key TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS vendor_service_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  blob_key TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS vendor_videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL,
  blob_key TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS plan_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan TEXT NOT NULL DEFAULT '',
  monthly INTEGER NOT NULL DEFAULT 0,
  yearly INTEGER NOT NULL DEFAULT 0,
  service_limit INTEGER NOT NULL DEFAULT 2,
  job_limit INTEGER NOT NULL DEFAULT 5,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS vendor_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'basic',
  billing TEXT NOT NULL DEFAULT 'monthly',
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS integration_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_connected',
  config TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS card_designs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL DEFAULT '',
  theme_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS registry_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  claimed_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS ad_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL DEFAULT '',
  vendor_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  headline TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  radius_km INTEGER NOT NULL DEFAULT 25,
  target TEXT NOT NULL DEFAULT 'Everyone',
  tags TEXT NOT NULL DEFAULT '',
  daily_budget INTEGER NOT NULL DEFAULT 300,
  total_budget INTEGER NOT NULL DEFAULT 3000,
  status TEXT NOT NULL DEFAULT 'draft',
  demo_paid INTEGER NOT NULL DEFAULT 0,
  active_ms INTEGER NOT NULL DEFAULT 0,
  running_since INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS ad_campaign_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  blob_key TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS downloaded_themes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  bg TEXT NOT NULL DEFAULT '',
  ink TEXT NOT NULL DEFAULT '',
  accent TEXT NOT NULL DEFAULT '',
  motif TEXT NOT NULL DEFAULT '',
  bg_anim TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  religion TEXT NOT NULL DEFAULT 'muslim',
  img TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'event',
  title TEXT NOT NULL DEFAULT '',
  step INTEGER NOT NULL DEFAULT 1,
  total_steps INTEGER NOT NULL DEFAULT 1,
  payload TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  vendor_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  price TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS uploads (
  key TEXT PRIMARY KEY,
  mime TEXT NOT NULL DEFAULT '',
  filename TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
/* v12: OTP-only sign-in (Adina's decision, 26 Nov 2026). One-time codes
   are stored only as a SHA-256 hash, are single-use and expire in
   15 minutes. The same table also holds the short-lived proof token
   that authorises a dashboard-password reset (purpose 'admin-reset-proof').
   The old password_resets table above is unused since v12. */
CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 0,
  identifier TEXT NOT NULL DEFAULT '',
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'signin',
  expires_at INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
`);

// Indexes for the admin dashboard at scale: every filtered / paginated
// admin list reads through these, so millions of users, events and
// providers stay fast instead of scanning whole tables.
db.exec(`
CREATE INDEX IF NOT EXISTS idx_users_country_city ON users(country, city);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_events_country_city ON events(country, city);
CREATE INDEX IF NOT EXISTS idx_events_owner ON events(owner_id);
CREATE INDEX IF NOT EXISTS idx_vendors_city_cat ON vendors(city, category);
CREATE INDEX IF NOT EXISTS idx_vp_city_cat ON vendor_profile(city, category);
CREATE INDEX IF NOT EXISTS idx_vp_vendor ON vendor_profile(vendor_id);
CREATE INDEX IF NOT EXISTS idx_subs_vendor_status ON vendor_subscriptions(vendor_id, status);
CREATE INDEX IF NOT EXISTS idx_camps_city_cat ON ad_campaigns(city, category, status);
CREATE INDEX IF NOT EXISTS idx_bookings_city_cat ON bookings(city, category);
CREATE INDEX IF NOT EXISTS idx_gifts_event ON gifts(event_id);
CREATE INDEX IF NOT EXISTS idx_guests_event ON guests(event_id);
CREATE INDEX IF NOT EXISTS idx_sub_events_event ON sub_events(event_id);
`);

// Seed the starter vendor directory once.
const count = db.prepare("SELECT COUNT(*) AS n FROM vendors").get().n;
if (count === 0) {
  const ins = db.prepare(
    "INSERT INTO vendors (id, name, category, city, area, rating, reviews, price, distance_km, tagline) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const seedMany = db.transaction((rows) => { for (const v of rows) ins.run(v.id, v.name, v.category, v.city, v.area, v.rating, v.reviews, v.price, v.distanceKm, v.tagline); });
  seedMany(VENDORS);
}
// Venue capacity (guests) — only where the catalog states it; NULL means
// unstated (the client keeps unstated venues visible under any filter).
try { db.prepare("ALTER TABLE vendors ADD COLUMN capacity INTEGER").run(); } catch { /* already there */ }
// Card section order + function order (drag to reorder), per-function budgets.
try { db.prepare("ALTER TABLE sub_events ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE sub_events ADD COLUMN card_sections TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE todos ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE budget_items ADD COLUMN function_name TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE messages ADD COLUMN is_auto INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE vendor_profile ADD COLUMN auto_reply INTEGER NOT NULL DEFAULT 1").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE vendor_profile ADD COLUMN quick_replies TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE users ADD COLUMN firebase_uid TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
// v11: password reset — force a new password after an admin reset.
/* v13: campaign dates/placement/PPC + report counters; vendor onboarding
   contact + CNIC/documents; wishes wall. */
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN start_date TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN end_date TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN placement TEXT NOT NULL DEFAULT 'Home feed'").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN ppc INTEGER NOT NULL DEFAULT 25").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN views INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN clicks INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN messages INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE ad_campaigns ADD COLUMN leads INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE vendor_profile ADD COLUMN contact_name TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE vendor_profile ADD COLUMN cnic_url TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE vendor_profile ADD COLUMN docs TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
db.prepare(`CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  guest_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
)`).run();
try { db.prepare("ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0").run(); } catch { /* already there */ }
/* v12: OTP-only sign-in (Adina's decision, 26 Nov 2026). The welcome
   onboarding (Role / Tradition / Country-City-Voice) runs once per user;
   the flag records that it has been done. The backfill marks every
   account that already exists as onboarded: they completed the old
   sign-up (role / religion / country / city), so they must not be
   forced through onboarding on next sign-in. This runs only when the
   column is first added (the ALTER throws once it exists), so a user
   who skips onboarding stays onboarded=0 and is asked again. */
try { db.prepare("ALTER TABLE users ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0").run(); db.prepare("UPDATE users SET onboarded = 1").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE users ADD COLUMN voice_lang TEXT NOT NULL DEFAULT 'english'").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE events ADD COLUMN music_url TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE events ADD COLUMN music_title TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE events ADD COLUMN music_artist TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE events ADD COLUMN language TEXT NOT NULL DEFAULT 'en'").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE events ADD COLUMN host1_card TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE events ADD COLUMN host2_card TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
try { db.prepare("ALTER TABLE sub_events ADD COLUMN dress_code TEXT NOT NULL DEFAULT ''").run(); } catch { /* already there */ }
const CAPACITY = { v1: 800, v7: 500, v10: 700, v51: 400, v52: 600, v53: 550, v54: 450, v15: 700, v19: 600, v23: 500, v27: 350, v31: 400, v35: 300, v39: 320, v43: 220, v47: 260 };
for (const [id, cap] of Object.entries(CAPACITY)) db.prepare("UPDATE vendors SET capacity = ? WHERE id = ?").run(cap, id);
// Default plan config rows (Basic / Pro / Premium) once.
const plans = db.prepare("SELECT COUNT(*) AS n FROM plan_config").get().n;
if (plans === 0) {
  const ins = db.prepare("INSERT INTO plan_config (plan, monthly, yearly, service_limit, job_limit) VALUES (?, ?, ?, ?, ?)");
  ins.run("basic", 0, 0, 2, 5);
  ins.run("pro", 1499, 14990, 5, 25);
  ins.run("premium", 2999, 29990, 8, 0);
}


  persist();
}

module.exports = { db, initDb, DB_PATH, UPLOAD_DIR, BACKUP_DIR, BACKUP_DB_PATH, backupDb, replaceDb, getBackupStatus };
