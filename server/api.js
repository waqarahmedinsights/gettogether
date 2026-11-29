// GetTogether standalone REST API — a port of the original app's server
// actions as Express routes (see API.md for the contract).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const { db, UPLOAD_DIR, DB_PATH, replaceDb, getBackupStatus } = require("./db");
const auth = require("./auth");
const { designsFor, themeById } = require("./themes");
const { COUNTRIES, CITY_COORDS } = require("./seed");

const router = express.Router();
const DEV = process.env.NODE_ENV !== "production";

function ok(res, data) { return res.json({ ok: true, ...(data || {}) }); }
function fail(res, message, code = 400) { return res.status(code).json({ ok: false, error: message }); }
function now() { return Date.now(); }
function iso(ms) { return new Date(ms).toISOString(); }

function requireAuth(req, res, next) {
  const u = auth.sessionUser(req);
  if (!u) return fail(res, "Please sign in first.", 401);
  req.user = u;
  next();
}
function requireAdmin(req, res, next) {
  const u = auth.sessionUser(req);
  if (!u) return fail(res, "Please sign in first.", 401);
  if (!auth.isAdmin(req)) return fail(res, "Admin unlock required.", 403);
  req.user = u;
  next();
}
function assertNotGuest(req, res) {
  if (req.user.role === "guest") {
    fail(res, "You are in Guest view — guests can join invitations, RSVP, send gifts and share photos, but cannot create or edit events or book vendors. Switch to Host view to manage your own events.", 403);
    return false;
  }
  return true;
}
function notify(userId, kind, title, body, eventId) {
  db.prepare("INSERT INTO notifications (user_id, kind, title, body, event_id) VALUES (?, ?, ?, ?, ?)")
    .run(userId || 0, kind, title, body, eventId || null);
}
function parseSalamiAmounts(raw) {
  try {
    const v = JSON.parse(raw || "[]");
    if (!Array.isArray(v)) return [];
    return [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 100 && n <= 10000000))].sort((a, b) => a - b).slice(0, 8);
  } catch { return []; }
}
function cleanSalamiAmounts(list) {
  const nums = (list || []).filter((n) => Number.isInteger(n) && n >= 100 && n <= 10000000);
  return [...new Set(nums)].sort((a, b) => a - b).slice(0, 8);
}
function newInviteToken() {
  return `${crypto.randomUUID().replace(/-/g, "")}${Math.floor(Math.random() * 1e9).toString(36)}`;
}
function newInviteCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `GT-${out}`;
}
function uploadUrl(key) { return key ? `/uploads/${key}` : ""; }

// --- Uploads (base64 in JSON, like the original's dataBase64 pattern) ---
const MIME_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "audio/mpeg": "mp3", "audio/webm": "webm", "application/pdf": "pdf" };
function saveUpload(dataBase64, mimeType, kind) {
  if (!dataBase64 || typeof dataBase64 !== "string") throw new Error("No file data.");
  if (!/^image\/|^video\/|^audio\/|^application\/pdf$/.test(mimeType || "")) throw new Error("That file type is not supported.");
  const bytes = Buffer.from(dataBase64, "base64");
  if (bytes.length > 12 * 1024 * 1024) throw new Error("That file is too large — please keep it under 12 MB.");
  const ext = MIME_EXT[mimeType] || "bin";
  const key = `${kind || "file"}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const full = path.join(UPLOAD_DIR, key);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, bytes);
  db.prepare("INSERT OR REPLACE INTO uploads (key, mime, filename) VALUES (?, ?, ?)").run(key, mimeType, `${kind}.${ext}`);
  return key;
}
function recordGift(eventId, f) {
  let proofKey = "";
  if (f.proofBase64) {
    if (!/^image\//.test(f.proofMime || "")) throw new Error("The payment proof must be an image (a screenshot).");
    proofKey = saveUpload(f.proofBase64, f.proofMime, "gift-proof");
  }
  const ins = db.prepare("INSERT INTO gifts (event_id, guest_name, amount, message, method, link, proof_key, tracking_link) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(eventId, f.guestName, f.amount, f.message || "", f.method || "Cash", f.link || "", proofKey, f.trackingLink || "");
  const ev = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId);
  const cur = (COUNTRIES.find((c) => c.name === (ev && ev.country)) || { currency: "PKR" }).currency;
  if (ev) notify(ev.owner_id, "gift", "You received a gift!", `${f.guestName} sent ${cur} ${Number(f.amount).toLocaleString("en-PK")} via ${f.method || "Cash"} for "${ev.title}"${f.message ? ` — "${f.message}"` : ""}${proofKey ? " — payment proof screenshot attached" : ""}${f.trackingLink ? " — with a delivery tracking link" : ""}.`, eventId);
  return { id: ins.lastInsertRowid };
}

// --- Event shaping (the one place a row becomes the client shape) ---
function parseCardSections(raw){
  if (!raw) return [];
  try { const a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch { return []; }
}
function shapeEvent(e, detail) {
  const subs = db.prepare("SELECT * FROM sub_events WHERE event_id = ? ORDER BY sort_order, id").all(e.id).map((s) => ({
    id: s.id, name: s.name, dateText: s.date_text, timeText: s.time_text, venue: s.venue,
    venueAddress: s.venue_address || "", venueLat: s.venue_lat, venueLng: s.venue_lng,
    themeId: s.theme_id || "", greeting: s.greeting || "", cardImageUrl: uploadUrl(s.card_image_key),
    cardBg: s.card_bg || "", cardAccent: s.card_accent || "", cardInk: s.card_ink || "", cardArt: s.card_art || "",
    enabled: (s.enabled ?? 1) === 1, sortOrder: s.sort_order || 0, cardSections: parseCardSections(s.card_sections),
    dressCode: s.dress_code || "",
  }));
  const gs = db.prepare("SELECT * FROM guests WHERE event_id = ?").all(e.id);
  const gifts = db.prepare("SELECT * FROM gifts WHERE event_id = ?").all(e.id);
  const ph = db.prepare("SELECT * FROM photos WHERE event_id = ?").all(e.id);
  const pay = e.owner_id ? db.prepare("SELECT * FROM payment_settings WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(e.owner_id) : null;
  const out = {
    id: e.id, title: e.title, religion: e.religion, kind: e.kind, eventType: e.event_type,
    themeId: e.theme_id, host1: e.host1, host2: e.host2, city: e.city, description: e.description || "",
    details: e.details || "", fontId: e.font_id, filterId: e.filter_id, overlayId: e.overlay_id, stickers: e.stickers || "",
    slides: e.slides || "", songUrl: uploadUrl(e.song_key), voiceUrl: uploadUrl(e.voice_key),
    musicUrl: e.music_url || "", musicTitle: e.music_title || "", musicArtist: e.music_artist || "",
    language: e.language || "en", host1Card: e.host1_card || "", host2Card: e.host2_card || "",
    family1: e.family1 || "", family2: e.family2 || "", country: e.country, voiceLang: e.voice_lang,
    collageAsInvite: e.collage_as_invite === 1, storySettings: e.story_settings || "",
    guestLimit: e.guest_limit || 0, brideLimit: e.bride_limit || 0, groomLimit: e.groom_limit || 0,
    salamiAmounts: parseSalamiAmounts(e.salami_amounts),
    bridePhotoUrl: uploadUrl(e.bride_photo_key), groomPhotoUrl: uploadUrl(e.groom_photo_key), couplePhotoUrl: uploadUrl(e.couple_photo_key),
    inviteToken: e.invite_token || "", inviteCode: e.invite_code || "",
    lat: e.lat, lng: e.lng, created_at: iso(e.created_at),
    subEvents: subs,
    payWalletName: (pay && pay.wallet_name) || "", payWalletNumber: (pay && pay.wallet_number) || "",
    payBankAccount: (pay && pay.bank_account) || "", payCardHolder: (pay && pay.card_holder) || "",
    guestCount: gs.length, confirmedCount: gs.filter((g) => g.status === "confirmed").length,
    giftTotal: gifts.reduce((a, g) => a + g.amount, 0), photoCount: ph.length,
  };
  if (detail) {
    out.guests = gs.map((g) => ({ id: g.id, name: g.name, phone: g.phone, side: g.side, status: g.status, plusCount: g.plus_count, adults: g.adults, kids: g.kids, functionName: g.function_name, tableName: g.table_name, menuChoice: g.menu_choice, gender: g.gender, ageGroup: g.age_group }));
    out.gifts = gifts.map((g) => ({ id: g.id, guestName: g.guest_name, amount: g.amount, message: g.message, method: g.method, link: g.link, proofUrl: uploadUrl(g.proof_key), trackingLink: g.tracking_link, createdAt: iso(g.created_at) }));
    out.budgetItems = db.prepare("SELECT * FROM budget_items WHERE event_id = ? ORDER BY id").all(e.id).map((b) => ({ id: b.id, category: b.category, name: b.name, estimated: b.estimated, actual: b.actual, note: b.note, dueText: b.due_text, paid: b.paid === 1, functionName: b.function_name || "", createdAt: iso(b.created_at) }));
    out.todos = db.prepare("SELECT * FROM todos WHERE event_id = ? ORDER BY sort_order, id").all(e.id).map((t) => ({ id: t.id, title: t.title, category: t.category, dueText: t.due_text, done: t.done === 1, parentId: t.parent_id, reminderText: t.reminder_text }));
    out.schedule = db.prepare("SELECT * FROM event_schedule WHERE event_id = ? ORDER BY id").all(e.id).map((s) => ({ id: s.id, title: s.title, timeText: s.time_text, note: s.note, done: s.done === 1 }));
    out.photos = ph.map((p) => ({ id: p.id, url: uploadUrl(p.blob_key), caption: p.caption }));
    out.menu = db.prepare("SELECT * FROM menu_items WHERE event_id = ? ORDER BY id").all(e.id).map((m) => ({ id: m.id, course: m.course, name: m.name, detail: m.detail }));
    out.registry = db.prepare("SELECT * FROM registry_items WHERE event_id = ? ORDER BY id").all(e.id).map((r) => ({ id: r.id, name: r.name, detail: r.detail, link: r.link, claimedBy: r.claimed_by }));
    out.coPlanners = db.prepare("SELECT * FROM co_planners WHERE event_id = ? ORDER BY id").all(e.id).map((c) => ({ id: c.id, name: c.name, email: c.email, role: c.role }));
    out.groupChat = db.prepare("SELECT * FROM group_messages WHERE event_id = ? ORDER BY id").all(e.id).map((m) => ({ id: m.id, senderName: m.sender_name, senderRole: m.sender_role, body: m.body, attachmentUrl: uploadUrl(m.attachment_key), attachmentName: m.attachment_name, attachmentType: m.attachment_type, createdAt: iso(m.created_at) }));
    out.jobs = db.prepare("SELECT * FROM jobs WHERE event_id = ? ORDER BY id").all(e.id).map((j) => ({ id: j.id, title: j.title, category: j.category, description: j.description, budgetText: j.budget_text, status: j.status }));
    out.offers = db.prepare("SELECT * FROM offers WHERE event_id = ? ORDER BY id").all(e.id).map((o) => ({ id: o.id, jobId: o.job_id, vendorId: o.vendor_id, vendorName: o.vendor_name, category: o.category, priceAmount: o.price_amount, services: o.services, dateText: o.date_text, status: o.status, paymentStatus: o.payment_status, paymentMethod: o.payment_method, bookingId: o.booking_id }));
  }
  return out;
}
function eventOr404(req, res) {
  const e = db.prepare("SELECT * FROM events WHERE id = ?").get(req.params.id);
  if (!e) { fail(res, "Event not found.", 404); return null; }
  if (e.owner_id !== req.user.id) { fail(res, "This event belongs to another account.", 403); return null; }
  return e;
}

/* ================= Auth ================= */
/* ================= Auth — OTP-only (v12) =================
   Adina's decision (26 Nov 2026): sign-in is OTP-only, like the space
   design — there are NO account passwords anywhere in the app.
   /auth/signup, /auth/login and the v11 forgot/reset/change-password
   endpoints are REMOVED. The dashboard ID + password is a SEPARATE
   thing and stays (see /admin/* below) — it is not an account password.
   Existing accounts created with email+password still sign in fine:
   verify-otp looks them up by email or phone and never asks for a
   password. Existing gt_session cookies stay valid — nobody is logged
   out by this change.
   Honest limit, same as sign-up always had: there is still NO SMS or
   email provider, so in production no code is ever actually sent.
   The client says so plainly ("No SMS will arrive — type any 6
   digits") and any 6 digits work. In DEV, request-otp issues a real
   code that must be entered. A code the Super Admin issues from the
   dashboard Users tab is real in BOTH modes: stored only as a SHA-256
   hash, single-use, 15-minute expiry. Until a real SMS/email provider
   is connected, anyone who knows an email or phone number can sign
   in — say so plainly to the owner, do not present OTP as secure. */
const otpAttempts = new Map(); // key -> { count, firstAt }
function otpRateLimited(key, max) {
  const nowMs = Date.now();
  const cur = otpAttempts.get(key);
  if (!cur || nowMs - cur.firstAt > 3600 * 1000) { otpAttempts.set(key, { count: 1, firstAt: nowMs }); return false; }
  if (cur.count >= max) return true;
  cur.count += 1;
  return false;
}
function hashOtp(v) { return crypto.createHash("sha256").update(String(v)).digest("hex"); }
function isEmailLike(s) { return /^\S+@\S+\.\S+$/.test(String(s || "")); }
function normIdentifier(s) {
  const v = String(s || "").trim();
  return isEmailLike(v) ? v.toLowerCase() : v.replace(/[\s-]/g, "");
}
function findUserByIdentifier(idf) {
  if (!idf) return null;
  if (isEmailLike(idf)) return db.prepare("SELECT * FROM users WHERE email = ?").get(idf.toLowerCase());
  const norm = idf.replace(/^\+/, "");
  return db.prepare("SELECT * FROM users WHERE REPLACE(REPLACE(phone, ' ', ''), '-', '') = ?").get(idf)
    || db.prepare("SELECT * FROM users WHERE REPLACE(REPLACE(phone, ' ', ''), '-', '') = ?").get("+" + norm);
}
function issueOtpCode(userId, identifier, purpose) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  db.prepare("UPDATE otp_codes SET used = 1 WHERE identifier = ? AND purpose = ? AND used = 0").run(identifier, purpose);
  db.prepare("INSERT INTO otp_codes (user_id, identifier, code_hash, purpose, expires_at) VALUES (?, ?, ?, ?, ?)").run(userId || 0, identifier, hashOtp(code), purpose, Date.now() + 15 * 60 * 1000);
  return code;
}
function consumeStoredOtpCode(identifier, code, purpose) {
  const rows = db.prepare("SELECT * FROM otp_codes WHERE identifier = ? AND purpose = ? AND used = 0").all(identifier, purpose);
  for (const row of rows) {
    if (row.expires_at < Date.now()) continue;
    if (row.code_hash === hashOtp(code)) { db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(row.id); return row; }
  }
  return null;
}
router.post("/auth/request-otp", (req, res) => {
  const b = req.body || {};
  const identifier = normIdentifier(b.identifier || b.email || b.phone || "");
  const purpose = b.purpose === "admin-reset" ? "admin-reset" : "signin";
  if (!identifier) return fail(res, "Please enter your email address or phone number.");
  if (otpRateLimited("req:" + identifier, 5) || otpRateLimited("reqip:" + (req.ip || ""), 20)) return fail(res, "Too many codes requested. Please try again later.", 429);
  const user = findUserByIdentifier(identifier);
  // exists / needsEmail is needed by the login screen: a phone number
  // with no account yet needs an email to create one.
  const needsEmail = !user && !isEmailLike(identifier);
  if (DEV) {
    const code = issueOtpCode(user ? user.id : 0, identifier, purpose);
    return ok(res, { demo: false, code, exists: !!user, needsEmail });
  }
  return ok(res, { demo: true, exists: !!user, needsEmail });
});
router.post("/auth/verify-otp", (req, res) => {
  const b = req.body || {};
  const identifier = normIdentifier(b.identifier || b.email || b.phone || "");
  const code = String(b.code || "").trim();
  const purpose = b.purpose === "admin-reset" ? "admin-reset" : "signin";
  if (!identifier || !/^\d{6}$/.test(code)) return fail(res, "Please enter the 6-digit code.");
  if (otpRateLimited("verify:" + identifier, 10)) return fail(res, "Too many attempts. Please try again later.", 429);
  const user0 = purpose === "signin" ? findUserByIdentifier(identifier) : null;
  // A stored code is checked for the given identifier AND the user's
  // email (an admin-issued code is stored under the email, but the user
  // may sign in with their phone number).
  const idfs = [identifier];
  if (user0 && user0.email && !idfs.includes(user0.email)) idfs.push(user0.email);
  let stored = null;
  for (const idf of idfs) { stored = consumeStoredOtpCode(idf, code, purpose); if (stored) break; }
  // In production no code was ever sent (no SMS/email provider), so the
  // demo accepts any 6 digits — the client says so honestly. In DEV a
  // code must have been requested first (or issued by the admin).
  if (!stored && DEV) return fail(res, "That code did not work. Please request a new one.", 401);
  if (purpose === "admin-reset") {
    const me = auth.sessionUser(req);
    if (!me) return fail(res, "Please sign in first.", 401);
    if (identifier !== me.email.toLowerCase() && normIdentifier(me.phone) !== identifier) return fail(res, "That code was not sent to your account.", 401);
    const otpToken = crypto.randomBytes(32).toString("hex");
    db.prepare("INSERT INTO otp_codes (user_id, identifier, code_hash, purpose, expires_at) VALUES (?, ?, ?, 'admin-reset-proof', ?)").run(me.id, me.email, hashOtp(otpToken), Date.now() + 10 * 60 * 1000);
    return ok(res, { otpToken });
  }
  let user = user0;
  if (!user) {
    const name = String(b.name || "").trim();
    const email = isEmailLike(identifier) ? identifier.toLowerCase() : String(b.email || "").trim().toLowerCase();
    if (!name) return fail(res, "Please enter your name to create your account.");
    if (!isEmailLike(email)) return fail(res, "Please enter your email address as well so we can create your account.");
    user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (!user) {
      const phone = isEmailLike(identifier) ? "" : identifier;
      // password_hash is NOT NULL but never usable: login is OTP-only
      // since v12, so the stored value is a random secret, not a password.
      const ins = db.prepare("INSERT INTO users (name, email, phone, password_hash, role, religion, country, city) VALUES (?, ?, ?, ?, 'host', 'muslim', 'Pakistan', 'Karachi')")
        .run(name.slice(0, 60), email, phone.slice(0, 30), auth.hashPassword(crypto.randomBytes(24).toString("hex")));
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(ins.lastInsertRowid);
      notify(user.id, "welcome", `Welcome to GetTogether, ${user.name.split(" ")[0]}!`, "Your account is ready. Tell us a little about how you celebrate, then create your first card.");
      auth.setSessionCookie(res, auth.createSession(user.id));
      return ok(res, { user: auth.publicUser(user), isNew: true });
    }
  }
  auth.setSessionCookie(res, auth.createSession(user.id));
  return ok(res, { user: auth.publicUser(user), isNew: false });
});
router.post("/auth/logout", (req, res) => { auth.destroySession(req, res); res.clearCookie("gt_admin", { path: "/" }); return ok(res, {}); });
router.get("/auth/me", (req, res) => ok(res, { user: auth.publicUser(auth.sessionUser(req)) }));
/* v11 note: /auth/forgot-password, /auth/reset-password,
   /auth/change-password and /auth/send-code were REMOVED in v12 —
   account passwords no longer exist. The password_resets table stays
   unused in the schema. */
/* ---- Real Google sign-in (Google Identity Services) + Firebase Auth ----
   The Client ID / Firebase config come ONLY from admin Integrations
   (integration_settings) — never hard-coded, never invented. The Google ID
   token is verified server-side against Google's tokeninfo endpoint:
   the token must be unexpired and its audience must equal the configured
   Client ID (GIS) or Firebase projectId (Firebase Auth). */
async function verifyGoogleToken(idToken, expectedAud) {
  if (!idToken || !expectedAud) return null;
  const data = await _fetchJson(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, 8000);
  if (!data || data.error || data.aud !== expectedAud) return null;
  if (data.exp && Number(data.exp) * 1000 < Date.now()) return null;
  return data;
}
function findOrCreateGoogleUser(claims, firebaseUid) {
  const email = String(claims.email || "").toLowerCase();
  if (!email) return null;
  let user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  const isNew = !user;
  if (!user) {
    const ins = db.prepare("INSERT INTO users (name, email, phone, password_hash, role, religion, country, city, firebase_uid) VALUES (?, ?, ?, ?, 'host', 'muslim', 'Pakistan', 'Karachi', ?)")
      .run(String(claims.name || email.split("@")[0]).slice(0, 60), email, "", auth.hashPassword(crypto.randomBytes(24).toString("hex")), firebaseUid || "");
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(ins.lastInsertRowid);
    notify(user.id, "welcome", `Welcome to GetTogether, ${user.name.split(" ")[0]}!`, "Your account was created with Google. Add your phone number to finish setting it up.");
  } else if (firebaseUid && !user.firebase_uid) {
    db.prepare("UPDATE users SET firebase_uid = ? WHERE id = ?").run(firebaseUid, user.id);
  }
  return { user, isNew };
}
router.post("/auth/google", async (req, res) => {
  const clientId = integrationValue("google_signin", "clientId") || integrationValue("google_signin", "client_id") || integrationValue("google_signin");
  if (!clientId) return fail(res, "Google sign-in is not connected yet — the app owner adds the Client ID in Dashboard → Integrations.", 503);
  const claims = await verifyGoogleToken((req.body || {}).idToken, String(clientId));
  if (!claims || !claims.email) return fail(res, "Google sign-in could not be verified. Please try again.", 401);
  const found = findOrCreateGoogleUser(claims, "");
  if (!found) return fail(res, "Google sign-in could not be verified. Please try again.", 401);
  auth.setSessionCookie(res, auth.createSession(found.user.id));
  return ok(res, { user: auth.publicUser(found.user), isNew: found.isNew, needsPhone: !found.user.phone });
});
router.post("/auth/firebase", async (req, res) => {
  const fb = integrationConfig("firebase").config;
  const projectId = fb && typeof fb === "object" ? String(fb.projectId || "") : "";
  if (!projectId) return fail(res, "Firebase is not connected yet — the app owner adds the Firebase config in Dashboard → Integrations.", 503);
  const claims = await verifyGoogleToken((req.body || {}).idToken, projectId);
  if (!claims) return fail(res, "Firebase sign-in could not be verified. Please try again.", 401);
  const b = req.body || {};
  if (claims.email) {
    const found = findOrCreateGoogleUser(claims, claims.user_id || claims.sub || "");
    if (!found) return fail(res, "Firebase sign-in could not be verified. Please try again.", 401);
    auth.setSessionCookie(res, auth.createSession(found.user.id));
    return ok(res, { user: auth.publicUser(found.user), isNew: found.isNew, needsPhone: !found.user.phone });
  }
  // Phone-only Firebase user (OTP sign-in): no email in the token. The
  // client collects name + email once, then this links them to the verified
  // phone number from the token.
  const email = String(b.email || "").toLowerCase();
  if (!/^\\S+@\\S+\\.\\S+$/.test(email) || !String(b.name || "").trim()) return fail(res, "Please add your name and email to finish creating your account.", 400);
  let user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  const isNew = !user;
  if (!user) {
    const ins = db.prepare("INSERT INTO users (name, email, phone, password_hash, role, religion, country, city, firebase_uid) VALUES (?, ?, ?, ?, 'host', 'muslim', 'Pakistan', 'Karachi', ?)")
      .run(String(b.name).trim().slice(0, 60), email, String(claims.phone_number || ""), auth.hashPassword(crypto.randomBytes(24).toString("hex")), claims.user_id || claims.sub || "");
    user = db.prepare("SELECT * FROM users WHERE id = ?").get(ins.lastInsertRowid);
  } else {
    db.prepare("UPDATE users SET phone = COALESCE(NULLIF(phone, ''), ?), firebase_uid = ? WHERE id = ?").run(String(claims.phone_number || ""), claims.user_id || claims.sub || "", user.id);
  }
  auth.setSessionCookie(res, auth.createSession(user.id));
  return ok(res, { user: auth.publicUser(user), isNew, needsPhone: false });
});
router.post("/auth/reset-all", requireAuth, (req, res) => {
  const uid = req.user.id;
  // Delete child rows of the user's events first, then the events.
  const evIds = db.prepare("SELECT id FROM events WHERE owner_id = ?").all(uid).map((r) => r.id);
  for (const id of evIds) {
    for (const t of ["sub_events", "guests", "gifts", "photos", "budget_items", "todos", "event_schedule", "co_planners", "jobs", "menu_items", "offers", "group_messages", "registry_items"]) {
      db.prepare(`DELETE FROM ${t} WHERE event_id = ?`).run(id);
    }
  }
  db.prepare("DELETE FROM events WHERE owner_id = ?").run(uid);
  db.prepare("DELETE FROM job_applications WHERE job_id NOT IN (SELECT id FROM jobs)").run();
  db.prepare("DELETE FROM vendor_profile WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM payment_settings WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM notifications WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM drafts WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM card_designs WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM chats WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM users WHERE id = ?").run(uid);
  auth.destroySession(req, res);
  return ok(res, {});
});

/* ================= Profile / payment settings ================= */
router.get("/me/profile", requireAuth, (req, res) => ok(res, { profile: auth.publicUser(req.user) }));
router.put("/me/profile", requireAuth, (req, res) => {
  const { name, religion, role, city, country, phone, voiceLang, onboarded } = req.body || {};
  const u = req.user;
  const next = {
    name: name ? String(name).trim().slice(0, 60) : u.name,
    religion: ["muslim", "christian", "hindu", "other"].includes(religion) ? religion : u.religion,
    role: ["host", "guest", "provider"].includes(role) ? role : u.role,
    city: city ? String(city).trim().slice(0, 40) : u.city,
    country: country ? String(country).trim().slice(0, 60) : u.country,
    phone: phone !== undefined ? String(phone).slice(0, 30) : u.phone,
    // v12 onboarding: voiceLang is the story-voice default; onboarded
    // records that the welcome steps were finished (or skipped).
    voiceLang: ["english", "urdu", "hindi"].includes(voiceLang) ? voiceLang : (u.voice_lang || "english"),
    onboarded: onboarded === true ? 1 : (onboarded === false ? 0 : (u.onboarded === 1 ? 1 : 0)),
  };
  db.prepare("UPDATE users SET name=?, religion=?, role=?, city=?, country=?, phone=?, voice_lang=?, onboarded=? WHERE id=?").run(next.name, next.religion, next.role, next.city, next.country, next.phone, next.voiceLang, next.onboarded, u.id);
  return ok(res, { profile: { ...auth.publicUser(u), ...next, onboarded: next.onboarded === 1 } });
});
router.get("/me/payment-settings", requireAuth, (req, res) => {
  const s = db.prepare("SELECT * FROM payment_settings WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  return ok(res, { settings: s ? { walletName: s.wallet_name, walletNumber: s.wallet_number, bankAccount: s.bank_account, cardHolder: s.card_holder, cardLast4: s.card_last4 } : { walletName: "", walletNumber: "", bankAccount: "", cardHolder: "", cardLast4: "" } });
});
router.put("/me/payment-settings", requireAuth, (req, res) => {
  const b = req.body || {};
  const cur = db.prepare("SELECT * FROM payment_settings WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  const vals = [String(b.walletName || ""), String(b.walletNumber || ""), String(b.bankAccount || ""), String(b.cardHolder || ""), String(b.cardLast4 || "").slice(-4)];
  if (cur) db.prepare("UPDATE payment_settings SET wallet_name=?, wallet_number=?, bank_account=?, card_holder=?, card_last4=? WHERE id=?").run(...vals, cur.id);
  else db.prepare("INSERT INTO payment_settings (user_id, wallet_name, wallet_number, bank_account, card_holder, card_last4) VALUES (?, ?, ?, ?, ?, ?)").run(req.user.id, ...vals);
  return ok(res, {});
});

/* ================= Account export & delete (v10) =================
   Export: the signed-in user's own data only, as a JSON download.
   Delete: gated by { confirmation: "DELETE" } and wipes ONLY that
   user's data (events + children, chats + messages, vendor profile
   and vendor-scoped rows, settings, notifications, drafts, sessions,
   then the user row). Seeded/demo data (vendors directory, plan
   config, integration settings) is never touched. */
function collectUserUploadKeys(uid, evIds, vendorIds) {
  const keys = new Set();
  const add = (rows, col) => { for (const r of rows || []) if (r && r[col]) keys.add(r[col]); };
  if (evIds.length) {
    const ph = `IN (${evIds.map(() => "?").join(",")})`;
    add(db.prepare(`SELECT blob_key FROM photos WHERE event_id ${ph}`).all(...evIds), "blob_key");
    add(db.prepare(`SELECT proof_key FROM gifts WHERE event_id ${ph}`).all(...evIds), "proof_key");
    add(db.prepare(`SELECT attachment_key FROM group_messages WHERE event_id ${ph}`).all(...evIds), "attachment_key");
    add(db.prepare(`SELECT card_image_key FROM sub_events WHERE event_id ${ph}`).all(...evIds), "card_image_key");
    add(db.prepare(`SELECT bride_photo_key, groom_photo_key, couple_photo_key FROM events WHERE id ${ph}`).all(...evIds), "bride_photo_key");
    add(db.prepare(`SELECT bride_photo_key, groom_photo_key, couple_photo_key FROM events WHERE id ${ph}`).all(...evIds), "groom_photo_key");
    add(db.prepare(`SELECT bride_photo_key, groom_photo_key, couple_photo_key FROM events WHERE id ${ph}`).all(...evIds), "couple_photo_key");
    add(db.prepare(`SELECT song_key, voice_key FROM events WHERE id ${ph}`).all(...evIds), "song_key");
    add(db.prepare(`SELECT song_key, voice_key FROM events WHERE id ${ph}`).all(...evIds), "voice_key");
  }
  if (vendorIds.length) {
    const ph = `IN (${vendorIds.map(() => "?").join(",")})`;
    add(db.prepare(`SELECT blob_key FROM vendor_photos WHERE vendor_id ${ph}`).all(...vendorIds), "blob_key");
    add(db.prepare(`SELECT blob_key FROM vendor_service_photos WHERE vendor_id ${ph}`).all(...vendorIds), "blob_key");
    add(db.prepare(`SELECT blob_key FROM vendor_videos WHERE vendor_id ${ph}`).all(...vendorIds), "blob_key");
    const campIds = db.prepare(`SELECT id FROM ad_campaigns WHERE vendor_id ${ph}`).all(...vendorIds).map((r) => r.id);
    if (campIds.length) add(db.prepare(`SELECT blob_key FROM ad_campaign_photos WHERE campaign_id IN (${campIds.map(() => "?").join(",")})`).all(...campIds), "blob_key");
  }
  const chatIds = db.prepare("SELECT id FROM chats WHERE user_id = ?").all(uid).map((r) => r.id);
  if (vendorIds.length) {
    const ph = `IN (${vendorIds.map(() => "?").join(",")})`;
    for (const r of db.prepare(`SELECT id FROM chats WHERE vendor_id ${ph}`).all(...vendorIds)) chatIds.push(r.id);
  }
  if (chatIds.length) add(db.prepare(`SELECT attachment_key FROM messages WHERE chat_id IN (${chatIds.map(() => "?").join(",")})`).all(...chatIds), "attachment_key");
  return [...keys].filter(Boolean);
}
function deleteUploadFiles(keys) {
  for (const key of keys) {
    if (typeof key !== "string" || key.includes("..")) continue;
    try { fs.unlinkSync(path.join(UPLOAD_DIR, key)); } catch {}
    try { db.prepare("DELETE FROM uploads WHERE key = ?").run(key); } catch {}
  }
}
const wipeUserAccount = db.transaction((uid) => {
  const evIds = db.prepare("SELECT id FROM events WHERE owner_id = ?").all(uid).map((r) => r.id);
  const vendorIds = db.prepare("SELECT vendor_id FROM vendor_profile WHERE user_id = ?").all(uid).map((r) => r.vendor_id);
  if (!vendorIds.includes(`u-${uid}`)) vendorIds.push(`u-${uid}`);
  const uploadKeys = collectUserUploadKeys(uid, evIds, vendorIds);
  // Chat + booking ids first (messages and bookings reference them).
  const chatIds = db.prepare("SELECT id FROM chats WHERE user_id = ?").all(uid).map((r) => r.id);
  if (vendorIds.length) for (const r of db.prepare(`SELECT id FROM chats WHERE vendor_id IN (${vendorIds.map(() => "?").join(",")})`).all(...vendorIds)) chatIds.push(r.id);
  const bookingIds = db.prepare("SELECT id FROM bookings WHERE event_id IN (SELECT id FROM events WHERE owner_id = ?) OR vendor_id IN (" + vendorIds.map(() => "?").join(",") + ")").all(uid, ...vendorIds).map((r) => r.id);
  // Event children, then the events (bookings first — they reference events).
  if (evIds.length) db.prepare(`DELETE FROM bookings WHERE event_id IN (${evIds.map(() => "?").join(",")})`).run(...evIds);
  for (const id of evIds) {
    for (const t of ["sub_events", "guests", "gifts", "photos", "budget_items", "todos", "event_schedule", "co_planners", "jobs", "menu_items", "offers", "group_messages", "registry_items"]) {
      db.prepare(`DELETE FROM ${t} WHERE event_id = ?`).run(id);
    }
  }
  db.prepare("DELETE FROM events WHERE owner_id = ?").run(uid);
  if (chatIds.length) db.prepare(`DELETE FROM messages WHERE chat_id IN (${chatIds.map(() => "?").join(",")})`).all(...chatIds);
  if (bookingIds.length) db.prepare(`DELETE FROM messages WHERE booking_id IN (${bookingIds.map(() => "?").join(",")})`).all(...bookingIds);
  db.prepare("DELETE FROM chats WHERE user_id = ?").run(uid);
  if (vendorIds.length) {
    const ph = `IN (${vendorIds.map(() => "?").join(",")})`;
    db.prepare(`DELETE FROM chats WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM bookings WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM offers WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM job_applications WHERE vendor_id ${ph}`).run(...vendorIds);
    const campIds = db.prepare(`SELECT id FROM ad_campaigns WHERE vendor_id ${ph}`).all(...vendorIds).map((r) => r.id);
    if (campIds.length) db.prepare(`DELETE FROM ad_campaign_photos WHERE campaign_id IN (${campIds.map(() => "?").join(",")})`).run(...campIds);
    db.prepare(`DELETE FROM ad_campaigns WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM vendor_subscriptions WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM vendor_photos WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM vendor_service_photos WHERE vendor_id ${ph}`).run(...vendorIds);
    db.prepare(`DELETE FROM vendor_videos WHERE vendor_id ${ph}`).run(...vendorIds);
  }
  db.prepare("DELETE FROM vendor_profile WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM payment_settings WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM notifications WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM drafts WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM card_designs WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM job_applications WHERE job_id NOT IN (SELECT id FROM jobs)").run();
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(uid);
  db.prepare("DELETE FROM users WHERE id = ?").run(uid);
  return { uploadKeys };
});
router.get("/account/export", requireAuth, (req, res) => {
  const uid = req.user.id;
  const vendorIds = db.prepare("SELECT vendor_id FROM vendor_profile WHERE user_id = ?").all(uid).map((r) => r.vendor_id);
  if (!vendorIds.includes(`u-${uid}`)) vendorIds.push(`u-${uid}`);
  const owned = db.prepare("SELECT * FROM events WHERE owner_id = ? ORDER BY id").all(uid);
  const vp = db.prepare("SELECT * FROM vendor_profile WHERE user_id = ?").get(uid);
  const myChats = db.prepare("SELECT * FROM chats WHERE user_id = ? ORDER BY id").all(uid);
  const vendorChats = vendorIds.length
    ? db.prepare(`SELECT * FROM chats WHERE vendor_id IN (${vendorIds.map(() => "?").join(",")}) ORDER BY id`).all(...vendorIds)
    : [];
  const chatIds = [...myChats, ...vendorChats].map((c) => c.id);
  const chatMessages = chatIds.length
    ? db.prepare(`SELECT * FROM messages WHERE chat_id IN (${chatIds.map(() => "?").join(",")}) ORDER BY id`).all(...chatIds)
    : [];
  const pay = db.prepare("SELECT * FROM payment_settings WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(uid);
  const data = {
    app: "GetTogether",
    exportedAt: new Date().toISOString(),
    profile: auth.publicUser(req.user),
    paymentSettings: pay ? { walletName: pay.wallet_name, walletNumber: pay.wallet_number, bankAccount: pay.bank_account, cardHolder: pay.card_holder, cardLast4: pay.card_last4 } : null,
    events: owned.map((e) => shapeEvent(e, true)),
    vendorProfile: vp ? { businessName: vp.business_name, category: vp.category, city: vp.city, area: vp.area, price: vp.price, tagline: vp.tagline, phone: vp.phone, vendorId: vp.vendor_id, services: (() => { try { return JSON.parse(vp.services || "[]"); } catch { return []; } })(), verified: vp.verified === 1 } : null,
    vendorSubscriptions: vendorIds.length ? db.prepare(`SELECT * FROM vendor_subscriptions WHERE vendor_id IN (${vendorIds.map(() => "?").join(",")}) ORDER BY id`).all(...vendorIds) : [],
    adCampaigns: vendorIds.length ? db.prepare(`SELECT * FROM ad_campaigns WHERE vendor_id IN (${vendorIds.map(() => "?").join(",")}) ORDER BY id`).all(...vendorIds) : [],
    chats: [...myChats, ...vendorChats].map((c) => ({ id: c.id, vendorId: c.vendor_id, vendorName: c.vendor_name, category: c.category, city: c.city, eventId: c.event_id, createdAt: iso(c.created_at), messages: chatMessages.filter((m) => m.chat_id === c.id).map((m) => ({ id: m.id, sender: m.sender, body: m.body, attachmentName: m.attachment_name, attachmentType: m.attachment_type, createdAt: iso(m.created_at) })) })),
    notifications: db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY id").all(uid).map((n) => ({ kind: n.kind, title: n.title, body: n.body, eventId: n.event_id, read: n.read === 1, createdAt: iso(n.created_at) })),
    drafts: db.prepare("SELECT * FROM drafts WHERE user_id = ? ORDER BY id").all(uid).map((d) => ({ kind: d.kind, title: d.title, step: d.step, totalSteps: d.total_steps, updatedAt: iso(d.updated_at) })),
    cardDesigns: db.prepare("SELECT * FROM card_designs WHERE user_id = ? ORDER BY id").all(uid).map((d) => ({ name: d.name, themeId: d.theme_id })),
  };
  const stamp = new Date().toISOString().slice(0, 10);
  res.set("Content-Type", "application/json");
  res.set("Content-Disposition", `attachment; filename="gettogether-data-${stamp}.json"`);
  return res.send(JSON.stringify(data, null, 2));
});
router.delete("/account", requireAuth, (req, res) => {
  const b = req.body || {};
  if (b.confirmation !== "DELETE") return fail(res, "To delete your account, type DELETE to confirm.", 400);
  const { uploadKeys } = wipeUserAccount(req.user.id);
  deleteUploadFiles(uploadKeys);
  res.clearCookie("gt_session", { path: "/" });
  res.clearCookie("gt_admin", { path: "/" });
  return ok(res, { deleted: true });
});

/* ================= Events ================= */
router.get("/events", requireAuth, (req, res) => {
  const owned = db.prepare("SELECT * FROM events WHERE owner_id = ? ORDER BY id DESC").all(req.user.id);
  // Events I'm invited to: matched by guest name (guests are invited by
  // name). Flagged invited:true so the client can split My Events /
  // Events I'm Invited To.
  const invited = db.prepare("SELECT DISTINCT e.* FROM events e JOIN guests g ON g.event_id = e.id WHERE g.name = ? AND e.owner_id != ? ORDER BY e.id DESC").all(req.user.name, req.user.id);
  const events = [
    ...owned.map((e) => ({ ...shapeEvent(e, false), invited: false })),
    ...invited.map((e) => ({ ...shapeEvent(e, false), invited: true })),
  ];
  return ok(res, { events });
});
router.post("/events", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) return fail(res, "Please give your event a title.");
  const religion = ["muslim", "christian", "hindu", "other"].includes(b.religion) ? b.religion : "muslim";
  const subs = Array.isArray(b.subEvents) && b.subEvents.length ? b.subEvents : [{ name: b.eventType || "Celebration" }];
  const ins = db.prepare(`INSERT INTO events (owner_id, title, religion, kind, event_type, theme_id, host1, host2, city, description, details, font_id, country, voice_lang, story_settings, salami_amounts, guest_limit, bride_limit, groom_limit, invite_token, invite_code, lat, lng, language, host1_card, host2_card, music_url, music_title, music_artist)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(req.user.id, String(b.title).trim().slice(0, 120), religion, b.kind === "single" ? "single" : "bundle",
      String(b.eventType || "Wedding Bundle").slice(0, 60), String(b.themeId || "royal-gold"),
      String(b.host1 || "").slice(0, 60), String(b.host2 || "").slice(0, 60),
      String(b.city || req.user.city).slice(0, 40), String(b.description || "").slice(0, 500),
      JSON.stringify(b.details || {}), String(b.fontId || "classic"), String(b.country || req.user.country),
      String(b.voiceLang || "english"), JSON.stringify(b.storySettings || {}),
      JSON.stringify(cleanSalamiAmounts(b.salamiAmounts || [])),
      Number(b.guestLimit) || 0, Number(b.brideLimit) || 0, Number(b.groomLimit) || 0,
      newInviteToken(), newInviteCode(),
      b.lat == null ? null : Number(b.lat), b.lng == null ? null : Number(b.lng),
      ["en", "ur", "hi", "bn", "ar", "ne", "pa"].includes(b.language) ? b.language : "en",
      String(b.host1Card || "").slice(0, 60), String(b.host2Card || "").slice(0, 60),
      String(b.musicUrl || "").slice(0, 600), String(b.musicTitle || "").slice(0, 160), String(b.musicArtist || "").slice(0, 160));
  const eventId = ins.lastInsertRowid;
  const subIns = db.prepare("INSERT INTO sub_events (event_id, name, date_text, time_text, venue, venue_address, venue_lat, venue_lng, theme_id, greeting, enabled, card_bg, card_accent, card_ink, sort_order, card_sections, dress_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  subs.forEach((s, i) => {
    subIns.run(eventId, String(s.name || "Celebration").slice(0, 60), String(s.dateText || ""), String(s.timeText || ""),
      String(s.venue || ""), String(s.venueAddress || ""),
      s.venueLat == null ? null : Number(s.venueLat), s.venueLng == null ? null : Number(s.venueLng),
      String(s.themeId || ""), String(s.greeting || ""), s.enabled === false ? 0 : 1,
      String(s.cardBg || ""), String(s.cardAccent || ""), String(s.cardInk || ""), i,
      JSON.stringify(Array.isArray(s.cardSections) ? s.cardSections : []), String(s.dressCode || ""));
  });
  const ev = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId);
  notify(req.user.id, "event", "Your celebration card is ready", `"${ev.title}" was created. Add guests and share the invitation.`, eventId);
  return ok(res, { event: shapeEvent(ev, true) });
});
router.get("/events/:id", requireAuth, (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE id = ?").get(req.params.id);
  if (!e) return fail(res, "Event not found.", 404);
  if (e.owner_id !== req.user.id) {
    const isGuest = db.prepare("SELECT id FROM guests WHERE event_id = ? AND name = ?").get(e.id, req.user.name);
    if (!isGuest) return fail(res, "This event belongs to another account.", 403);
  }
  return ok(res, { event: { ...shapeEvent(e, true), isMine: e.owner_id === req.user.id } });
});
router.put("/events/:id", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  const fields = [];
  const vals = [];
  const set = (col, v) => { fields.push(`${col} = ?`); vals.push(v); };
  if (b.title) set("title", String(b.title).trim().slice(0, 120));
  if (b.host1 !== undefined) set("host1", String(b.host1).slice(0, 60));
  if (b.host2 !== undefined) set("host2", String(b.host2).slice(0, 60));
  if (b.city) set("city", String(b.city).slice(0, 40));
  if (b.description !== undefined) set("description", String(b.description).slice(0, 500));
  if (b.details !== undefined) set("details", JSON.stringify(b.details));
  if (b.fontId) set("font_id", String(b.fontId));
  if (b.storySettings !== undefined) set("story_settings", JSON.stringify(b.storySettings));
  if (b.salamiAmounts !== undefined) set("salami_amounts", JSON.stringify(cleanSalamiAmounts(b.salamiAmounts)));
  if (b.guestLimit !== undefined) set("guest_limit", Number(b.guestLimit) || 0);
  if (b.brideLimit !== undefined) set("bride_limit", Number(b.brideLimit) || 0);
  if (b.groomLimit !== undefined) set("groom_limit", Number(b.groomLimit) || 0);
  if (b.lat !== undefined) set("lat", b.lat == null ? null : Number(b.lat));
  if (b.lng !== undefined) set("lng", b.lng == null ? null : Number(b.lng));
  if (b.musicUrl !== undefined) set("music_url", String(b.musicUrl).slice(0, 600));
  if (b.musicTitle !== undefined) set("music_title", String(b.musicTitle).slice(0, 160));
  if (b.musicArtist !== undefined) set("music_artist", String(b.musicArtist).slice(0, 160));
  if (b.language !== undefined && ["en", "ur", "hi", "bn", "ar", "ne", "pa"].includes(b.language)) set("language", b.language);
  if (b.host1Card !== undefined) set("host1_card", String(b.host1Card).slice(0, 60));
  if (b.host2Card !== undefined) set("host2_card", String(b.host2Card).slice(0, 60));
  /* Card photos (v8 Photos tab): the upload key from POST /uploads, or ""
     to clear back to the occasion's default photo. */
  if (b.couplePhotoKey !== undefined) set("couple_photo_key", b.couplePhotoKey ? String(b.couplePhotoKey).slice(0, 200) : null);
  if (b.bridePhotoKey !== undefined) set("bride_photo_key", b.bridePhotoKey ? String(b.bridePhotoKey).slice(0, 200) : null);
  if (b.groomPhotoKey !== undefined) set("groom_photo_key", b.groomPhotoKey ? String(b.groomPhotoKey).slice(0, 200) : null);
  if (fields.length) db.prepare(`UPDATE events SET ${fields.join(", ")} WHERE id = ?`).run(...vals, e.id);
  return ok(res, { event: shapeEvent(db.prepare("SELECT * FROM events WHERE id = ?").get(e.id), true) });
});
router.delete("/events/:id", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const id = e.id;
  for (const t of ["sub_events", "guests", "gifts", "photos", "budget_items", "todos", "event_schedule", "co_planners", "jobs", "menu_items", "offers", "group_messages", "registry_items"]) {
    db.prepare(`DELETE FROM ${t} WHERE event_id = ?`).run(id);
  }
  db.prepare("DELETE FROM events WHERE id = ?").run(id);
  return ok(res, {});
});
router.post("/events/:id/sub-events", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.name) return fail(res, "Please name the event.");
  const maxSort = db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM sub_events WHERE event_id = ?").get(e.id).m;
  const ins = db.prepare("INSERT INTO sub_events (event_id, name, date_text, time_text, venue, venue_address, venue_lat, venue_lng, theme_id, greeting, enabled, card_bg, card_accent, card_ink, sort_order, card_sections) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)")
    .run(e.id, String(b.name).slice(0, 60), String(b.dateText || ""), String(b.timeText || ""), String(b.venue || ""), String(b.venueAddress || ""), b.venueLat == null ? null : Number(b.venueLat), b.venueLng == null ? null : Number(b.venueLng), String(b.themeId || ""), String(b.greeting || ""), String(b.cardBg || ""), String(b.cardAccent || ""), String(b.cardInk || ""), maxSort + 1, JSON.stringify(Array.isArray(b.cardSections) ? b.cardSections : ""));
  return ok(res, { subEvent: db.prepare("SELECT * FROM sub_events WHERE id = ?").get(ins.lastInsertRowid) });
});
/* Reorder functions (drag to reorder) — registered before the :sid route
   so "order" is not read as a function id. */
router.put("/events/:id/sub-events/order", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const order = Array.isArray((req.body || {}).order) ? req.body.order : [];
  order.forEach((sid, i) => { db.prepare("UPDATE sub_events SET sort_order = ? WHERE id = ? AND event_id = ?").run(i, Number(sid) || 0, e.id); });
  return ok(res, {});
});
router.put("/events/:id/sub-events/:sid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const s = db.prepare("SELECT * FROM sub_events WHERE id = ? AND event_id = ?").get(req.params.sid, e.id);
  if (!s) return fail(res, "Function not found.", 404);
  const b = req.body || {};
  const fields = []; const vals = [];
  const set = (col, v) => { fields.push(`${col} = ?`); vals.push(v); };
  if (b.dateText !== undefined) set("date_text", String(b.dateText));
  if (b.timeText !== undefined) set("time_text", String(b.timeText));
  if (b.venue !== undefined) set("venue", String(b.venue));
  if (b.venueAddress !== undefined) set("venue_address", String(b.venueAddress));
  if (b.venueLat !== undefined) set("venue_lat", b.venueLat == null ? null : Number(b.venueLat));
  if (b.venueLng !== undefined) set("venue_lng", b.venueLng == null ? null : Number(b.venueLng));
  if (b.themeId !== undefined) set("theme_id", String(b.themeId));
  if (b.greeting !== undefined) set("greeting", String(b.greeting));
  if (b.dressCode !== undefined) set("dress_code", String(b.dressCode).slice(0, 120));
  if (b.cardBg !== undefined) set("card_bg", String(b.cardBg));
  if (b.cardAccent !== undefined) set("card_accent", String(b.cardAccent));
  if (b.cardInk !== undefined) set("card_ink", String(b.cardInk));
  if (b.cardArt !== undefined) set("card_art", String(b.cardArt));
  if (b.cardSections !== undefined) set("card_sections", JSON.stringify(Array.isArray(b.cardSections) ? b.cardSections : []));
  /* Per-function card photo (v8 Photos tab): the upload key from POST
     /uploads, or "" to clear back to the occasion's default photo. */
  if (b.cardImageKey !== undefined) set("card_image_key", b.cardImageKey ? String(b.cardImageKey).slice(0, 200) : "");
  if (b.sortOrder !== undefined) set("sort_order", Number(b.sortOrder) || 0);
  if (b.enabled !== undefined) {
    if (b.enabled === false) {
      const onCount = db.prepare("SELECT COUNT(*) AS n FROM sub_events WHERE event_id = ? AND enabled = 1").get(e.id).n;
      if (onCount <= 1) return fail(res, "Keep at least one event on — an invitation needs at least one function on the card.");
    }
    set("enabled", b.enabled ? 1 : 0);
  }
  if (fields.length) db.prepare(`UPDATE sub_events SET ${fields.join(", ")} WHERE id = ?`).run(...vals, s.id);
  return ok(res, { subEvent: db.prepare("SELECT * FROM sub_events WHERE id = ?").get(s.id) });
});
router.get("/events/:id/invite", requireAuth, (req, res) => {
  const e = eventOr404(req, res); if (!e) return;
  let code = e.invite_code;
  if (!code) { code = newInviteCode(); db.prepare("UPDATE events SET invite_code = ? WHERE id = ?").run(code, e.id); }
  const base = `${req.protocol}://${req.get("host")}`;
  return ok(res, { token: e.invite_token, code, url: `${base}/app#/invite/${e.invite_token}` });
});

/* ================= Public invite (no auth) ================= */
function publicEvent(e) {
  const shaped = shapeEvent(e, false);
  return shaped;
}
router.get("/invite/:token", (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE invite_token = ?").get(req.params.token);
  if (!e) return fail(res, "This invitation link is not valid.", 404);
  return ok(res, { event: publicEvent(e) });
});
router.post("/invite/:token/rsvp", (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE invite_token = ?").get(req.params.token);
  if (!e) return fail(res, "This invitation link is not valid.", 404);
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) return fail(res, "Please enter your name.");
  const status = ["declined", "maybe"].includes(b.status) ? b.status : "confirmed";
  const existing = db.prepare("SELECT * FROM guests WHERE event_id = ? AND name = ?").get(e.id, String(b.name).trim());
  if (existing) {
    db.prepare("UPDATE guests SET status=?, adults=?, kids=?, function_name=?, phone=? WHERE id=?")
      .run(status, Number(b.adults) || 1, Number(b.kids) || 0, (b.functions || []).join(", "), String(b.phone || ""), existing.id);
  } else {
    db.prepare("INSERT INTO guests (event_id, name, phone, side, status, adults, kids, function_name) VALUES (?, ?, ?, 'Common', ?, ?, ?, ?)")
      .run(e.id, String(b.name).trim().slice(0, 60), String(b.phone || ""), status, Number(b.adults) || 1, Number(b.kids) || 0, (b.functions || []).join(", "));
  }
  notify(e.owner_id, "rsvp", status === "confirmed" ? "A guest confirmed!" : status === "maybe" ? "A guest might come" : "A guest declined", `${String(b.name).trim()} ${status === "confirmed" ? "confirmed" : status === "maybe" ? "might come (can still come)" : "declined"} for "${e.title}".`, e.id);
  return ok(res, {});
});
/* ================= Wishes wall =================
   Guests post a wish (pending until the host approves it); the host
   moderates from the Card screen. Public reads show approved only. */
router.get("/invite/:token/wishes", (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE invite_token = ?").get(req.params.token);
  if (!e) return fail(res, "This invitation link is not valid.", 404);
  const rows = db.prepare("SELECT * FROM wishes WHERE event_id = ? AND status = 'approved' ORDER BY id DESC").all(e.id);
  return ok(res, { wishes: rows.map((w) => ({ id: w.id, guestName: w.guest_name, message: w.message, createdAt: iso(w.created_at) })) });
});
router.post("/invite/:token/wishes", (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE invite_token = ?").get(req.params.token);
  if (!e) return fail(res, "This invitation link is not valid.", 404);
  const b = req.body || {};
  if (!b.message || !String(b.message).trim()) return fail(res, "Please write your wish.");
  const ins = db.prepare("INSERT INTO wishes (event_id, guest_name, message) VALUES (?, ?, ?)")
    .run(e.id, String(b.guestName || "A guest").trim().slice(0, 60), String(b.message).trim().slice(0, 500));
  return ok(res, { wish: { id: ins.lastInsertRowid, status: "pending" } });
});
router.get("/events/:id/wishes", requireAuth, (req, res) => {
  const e = eventOr404(req, res); if (!e) return;
  const mine = e.owner_id === req.user.id;
  const rows = mine ? db.prepare("SELECT * FROM wishes WHERE event_id = ? ORDER BY id DESC").all(e.id)
    : db.prepare("SELECT * FROM wishes WHERE event_id = ? AND status = 'approved' ORDER BY id DESC").all(e.id);
  return ok(res, { wishes: rows.map((w) => ({ id: w.id, guestName: w.guest_name, message: w.message, status: w.status, createdAt: iso(w.created_at) })) });
});
router.post("/events/:id/wishes", requireAuth, (req, res) => {
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.message || !String(b.message).trim()) return fail(res, "Please write your wish.");
  const ins = db.prepare("INSERT INTO wishes (event_id, guest_name, message) VALUES (?, ?, ?)")
    .run(e.id, String(b.guestName || req.user.name || "A guest").trim().slice(0, 60), String(b.message).trim().slice(0, 500));
  return ok(res, { wish: { id: ins.lastInsertRowid, status: "pending" } });
});
router.put("/events/:id/wishes/:wid", requireAuth, (req, res) => {
  const e = eventOr404(req, res); if (!e) return;
  if (e.owner_id !== req.user.id) return fail(res, "Only the host can moderate wishes.", 403);
  const status = (req.body || {}).status;
  if (!["approved", "rejected"].includes(status)) return fail(res, "Invalid status.");
  db.prepare("UPDATE wishes SET status = ? WHERE id = ? AND event_id = ?").run(status, req.params.wid, e.id);
  return ok(res, {});
});
router.delete("/events/:id/wishes/:wid", requireAuth, (req, res) => {
  const e = eventOr404(req, res); if (!e) return;
  if (e.owner_id !== req.user.id) return fail(res, "Only the host can delete wishes.", 403);
  db.prepare("DELETE FROM wishes WHERE id = ? AND event_id = ?").run(req.params.wid, e.id);
  return ok(res, {});
});
router.post("/invite/:token/gift", (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE invite_token = ?").get(req.params.token);
  if (!e) return fail(res, "This invitation link is not valid.", 404);
  const b = req.body || {};
  if (!b.guestName || !Number(b.amount) || Number(b.amount) <= 0) return fail(res, "Please enter your name and an amount.");
  try {
    const r = recordGift(e.id, { guestName: String(b.guestName).slice(0, 60), amount: Math.floor(Number(b.amount)), message: b.message, method: b.method, link: b.link, trackingLink: b.trackingLink, proofBase64: b.proofBase64, proofMime: b.proofMime });
    return ok(res, r);
  } catch (err) { return fail(res, err.message); }
});
/* v16: joining by code PERSISTS. The old handler only returned the invite
   token, so a guest who joined never appeared in "Events I'm Invited To"
   (GET /events matches invited events by guest-list name) and had to
   re-enter the code every time. A signed-in guest who joins is now added
   to the event's guest list (status "invited") under their account name,
   so the event shows on their Home afterwards. Signed-out joins still
   work exactly as before (token only). No guest-limit check here: the host
   shared the code, so the joiner is an expected invitee. */
router.post("/invite/join", (req, res) => {
  const code = String((req.body || {}).code || "").trim().toUpperCase();
  const e = db.prepare("SELECT * FROM events WHERE invite_code = ?").get(code);
  if (!e) return fail(res, "No event found for that invite code.", 404);
  const me = auth.sessionUser(req);
  let joined = false;
  if (me && me.id !== e.owner_id) {
    const existing = db.prepare("SELECT * FROM guests WHERE event_id = ? AND name = ?").get(e.id, me.name);
    if (existing) joined = true;
    else {
      db.prepare("INSERT INTO guests (event_id, name, phone, side, status, adults, kids, function_name) VALUES (?, ?, ?, 'Common', 'invited', 1, 0, '')")
        .run(e.id, String(me.name).slice(0, 60), String(me.phone || ""));
      joined = true;
    }
  }
  return ok(res, { token: e.invite_token, eventId: e.id, title: e.title, joined });
});

/* ================= Guests & gifts (host) ================= */
/* Guest-limit enforcement (Adina, 26 Nov 2026): adults already invited
   (any status except declined) count against the event limit, and Bride /
   Groom side counts against the per-side limits. Returns "" when there
   is room, otherwise a plain message with the remaining count. */
function guestCounts(eventId){
  const rows = db.prepare("SELECT side, COALESCE(SUM(adults),0) AS adults FROM guests WHERE event_id = ? AND status != 'declined' GROUP BY side").all(eventId);
  const total = rows.reduce((n, r) => n + (r.adults || 0), 0);
  const bySide = {}; rows.forEach((r) => { bySide[r.side] = r.adults || 0; });
  return { total, bySide };
}
function guestLimitCheck(e, side, adults){
  const { total, bySide } = guestCounts(e.id);
  if ((e.guest_limit || 0) > 0 && total + adults > e.guest_limit) return `Guest limit reached — ${total} of ${e.guest_limit} invited, ${Math.max(0, e.guest_limit - total)} remaining.`;
  const sideLimit = side === "Bride" ? (e.bride_limit || 0) : side === "Groom" ? (e.groom_limit || 0) : 0;
  if (sideLimit > 0 && (bySide[side] || 0) + adults > sideLimit) return `${side} side limit reached — ${bySide[side] || 0} of ${sideLimit} invited.`;
  return "";
}
router.post("/events/:id/guests", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) return fail(res, "Please enter the guest's name.");
  const limitErr = guestLimitCheck(e, String(b.side || "Common"), Number(b.adults) || 1);
  if (limitErr) return fail(res, limitErr);
  const ins = db.prepare("INSERT INTO guests (event_id, name, phone, side, status, adults, kids, function_name) VALUES (?, ?, ?, ?, 'invited', ?, ?, ?)")
    .run(e.id, String(b.name).trim().slice(0, 60), String(b.phone || ""), String(b.side || "Common"), Number(b.adults) || 1, Number(b.kids) || 0, (b.functions || []).join(", "));
  return ok(res, { guest: db.prepare("SELECT * FROM guests WHERE id = ?").get(ins.lastInsertRowid) });
});
router.put("/events/:id/guests/:gid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const g = db.prepare("SELECT * FROM guests WHERE id = ? AND event_id = ?").get(req.params.gid, e.id);
  if (!g) return fail(res, "Guest not found.", 404);
  const b = req.body || {};
  const fields = []; const vals = [];
  const set = (col, v) => { fields.push(`${col} = ?`); vals.push(v); };
  if (b.status && ["invited", "confirmed", "declined", "maybe"].includes(b.status)) set("status", b.status);
  if (b.adults !== undefined) {
    const delta = (Number(b.adults) || 1) - (g.adults || 1);
    if (delta > 0) { const limitErr = guestLimitCheck(e, g.side || "Common", delta); if (limitErr) return fail(res, limitErr); }
    set("adults", Number(b.adults) || 1);
  }
  if (b.kids !== undefined) set("kids", Number(b.kids) || 0);
  if (b.side) set("side", String(b.side));
  if (b.functions) set("function_name", b.functions.join(", "));
  if (b.phone !== undefined) set("phone", String(b.phone));
  if (fields.length) db.prepare(`UPDATE guests SET ${fields.join(", ")} WHERE id = ?`).run(...vals, g.id);
  return ok(res, { guest: db.prepare("SELECT * FROM guests WHERE id = ?").get(g.id) });
});
router.delete("/events/:id/guests/:gid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM guests WHERE id = ? AND event_id = ?").run(req.params.gid, e.id);
  return ok(res, {});
});
router.post("/events/:id/gifts", requireAuth, (req, res) => {
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.guestName || !Number(b.amount) || Number(b.amount) <= 0) return fail(res, "Please enter a name and an amount.");
  try {
    return ok(res, recordGift(e.id, { guestName: String(b.guestName).slice(0, 60), amount: Math.floor(Number(b.amount)), message: b.message, method: b.method, link: b.link, trackingLink: b.trackingLink, proofBase64: b.proofBase64, proofMime: b.proofMime }));
  } catch (err) { return fail(res, err.message); }
});

/* ================= Plan: budget, todos, schedule, planners, menu, registry, photos ================= */
router.post("/events/:id/budget", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.name) return fail(res, "Please name the cost.");
  const ins = db.prepare("INSERT INTO budget_items (event_id, category, name, estimated, actual, note, due_text, function_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(e.id, String(b.category || "Other"), String(b.name).slice(0, 120), Number(b.estimated) || 0, Number(b.actual) || 0, String(b.note || ""), String(b.dueText || ""), String(b.functionName || ""));
  return ok(res, { item: db.prepare("SELECT * FROM budget_items WHERE id = ?").get(ins.lastInsertRowid) });
});
router.put("/events/:id/budget/:bid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  const fields = []; const vals = [];
  const set = (col, v) => { fields.push(`${col} = ?`); vals.push(v); };
  if (b.estimated !== undefined) set("estimated", Number(b.estimated) || 0);
  if (b.actual !== undefined) set("actual", Number(b.actual) || 0);
  if (b.paid !== undefined) set("paid", b.paid ? 1 : 0);
  if (b.dueText !== undefined) set("due_text", String(b.dueText));
  if (b.note !== undefined) set("note", String(b.note));
  if (b.functionName !== undefined) set("function_name", String(b.functionName));
  if (fields.length) db.prepare(`UPDATE budget_items SET ${fields.join(", ")} WHERE id = ? AND event_id = ?`).run(...vals, req.params.bid, e.id);
  return ok(res, { item: db.prepare("SELECT * FROM budget_items WHERE id = ?").get(req.params.bid) });
});
router.delete("/events/:id/budget/:bid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM budget_items WHERE id = ? AND event_id = ?").run(req.params.bid, e.id);
  return ok(res, {});
});
router.post("/events/:id/todos", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.title) return fail(res, "Please name the task.");
  const maxSort = db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM todos WHERE event_id = ?").get(e.id).m;
  const ins = db.prepare("INSERT INTO todos (event_id, title, category, due_text, parent_id, reminder_text, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(e.id, String(b.title).slice(0, 140), String(b.category || "General"), String(b.dueText || ""), Number(b.parentId) || 0, String(b.reminderText || ""), maxSort + 1);
  return ok(res, { todo: db.prepare("SELECT * FROM todos WHERE id = ?").get(ins.lastInsertRowid) });
});
/* Reorder to-do items (drag to reorder) — registered before the :tid
   route so "order" is not read as a task id. */
router.put("/events/:id/todos/order", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const order = Array.isArray((req.body || {}).order) ? req.body.order : [];
  order.forEach((tid, i) => { db.prepare("UPDATE todos SET sort_order = ? WHERE id = ? AND event_id = ?").run(i, Number(tid) || 0, e.id); });
  return ok(res, {});
});
router.put("/events/:id/todos/:tid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (b.done !== undefined) db.prepare("UPDATE todos SET done = ? WHERE id = ? AND event_id = ?").run(b.done ? 1 : 0, req.params.tid, e.id);
  if (b.title) db.prepare("UPDATE todos SET title = ? WHERE id = ? AND event_id = ?").run(String(b.title).slice(0, 140), req.params.tid, e.id);
  return ok(res, { todo: db.prepare("SELECT * FROM todos WHERE id = ?").get(req.params.tid) });
});
router.delete("/events/:id/todos/:tid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM todos WHERE id = ? AND event_id = ?").run(req.params.tid, e.id);
  return ok(res, {});
});
router.post("/events/:id/schedule", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.title) return fail(res, "Please name the milestone.");
  const ins = db.prepare("INSERT INTO event_schedule (event_id, title, time_text, note) VALUES (?, ?, ?, ?)")
    .run(e.id, String(b.title).slice(0, 140), String(b.timeText || ""), String(b.note || ""));
  return ok(res, { item: db.prepare("SELECT * FROM event_schedule WHERE id = ?").get(ins.lastInsertRowid) });
});
router.put("/events/:id/schedule/:sid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  if ((req.body || {}).done !== undefined) db.prepare("UPDATE event_schedule SET done = ? WHERE id = ? AND event_id = ?").run(req.body.done ? 1 : 0, req.params.sid, e.id);
  return ok(res, { item: db.prepare("SELECT * FROM event_schedule WHERE id = ?").get(req.params.sid) });
});
router.delete("/events/:id/schedule/:sid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM event_schedule WHERE id = ? AND event_id = ?").run(req.params.sid, e.id);
  return ok(res, {});
});
router.post("/events/:id/co-planners", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.name) return fail(res, "Please enter the co-planner's name.");
  const ins = db.prepare("INSERT INTO co_planners (event_id, name, email, role) VALUES (?, ?, ?, ?)")
    .run(e.id, String(b.name).slice(0, 60), String(b.email || ""), String(b.role || "Helper"));
  return ok(res, { planner: db.prepare("SELECT * FROM co_planners WHERE id = ?").get(ins.lastInsertRowid) });
});
router.delete("/events/:id/co-planners/:pid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM co_planners WHERE id = ? AND event_id = ?").run(req.params.pid, e.id);
  return ok(res, {});
});
router.post("/events/:id/menu", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.name) return fail(res, "Please name the dish.");
  const ins = db.prepare("INSERT INTO menu_items (event_id, course, name, detail) VALUES (?, ?, ?, ?)")
    .run(e.id, String(b.course || "Main Dishes"), String(b.name).slice(0, 120), String(b.detail || ""));
  return ok(res, { item: db.prepare("SELECT * FROM menu_items WHERE id = ?").get(ins.lastInsertRowid) });
});
router.delete("/events/:id/menu/:mid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM menu_items WHERE id = ? AND event_id = ?").run(req.params.mid, e.id);
  return ok(res, {});
});
router.post("/events/:id/registry", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.name) return fail(res, "Please name the gift.");
  const ins = db.prepare("INSERT INTO registry_items (event_id, name, detail, link) VALUES (?, ?, ?, ?)")
    .run(e.id, String(b.name).slice(0, 120), String(b.detail || ""), String(b.link || ""));
  return ok(res, { item: db.prepare("SELECT * FROM registry_items WHERE id = ?").get(ins.lastInsertRowid) });
});
router.put("/events/:id/registry/:rid/claim", (req, res) => {
  const b = req.body || {};
  const item = db.prepare("SELECT * FROM registry_items WHERE id = ? AND event_id = ?").get(req.params.rid, req.params.id);
  if (!item) return fail(res, "Gift not found.", 404);
  db.prepare("UPDATE registry_items SET claimed_by = ? WHERE id = ?").run(String(b.claimedBy || "A guest").slice(0, 60), item.id);
  return ok(res, { item: db.prepare("SELECT * FROM registry_items WHERE id = ?").get(item.id) });
});
router.delete("/events/:id/registry/:rid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM registry_items WHERE id = ? AND event_id = ?").run(req.params.rid, e.id);
  return ok(res, {});
});
router.post("/events/:id/photos", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  try {
    const key = saveUpload(b.dataBase64, b.mimeType, "photos");
    const ins = db.prepare("INSERT INTO photos (event_id, blob_key, caption) VALUES (?, ?, ?)").run(e.id, key, String(b.caption || ""));
    return ok(res, { photo: { id: ins.lastInsertRowid, url: uploadUrl(key), caption: String(b.caption || "") } });
  } catch (err) { return fail(res, err.message); }
});
router.delete("/events/:id/photos/:pid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  db.prepare("DELETE FROM photos WHERE id = ? AND event_id = ?").run(req.params.pid, e.id);
  return ok(res, {});
});

/* ================= Themes ================= */
router.get("/themes", (req, res) => {
  const religion = String(req.query.religion || "muslim");
  const category = String(req.query.category || "Birthday");
  const list = designsFor(religion, category);
  // Downloaded themes from the online library join the library too.
  const dl = db.prepare("SELECT * FROM downloaded_themes WHERE religion = ? AND category = ?").all(religion, category)
    .map((r) => ({ id: `downloaded-${r.id}`, name: r.name, desc: r.description, bg: r.bg, ink: r.ink, accent: r.accent, motif: r.motif, variant: r.motif, anim: "glow", bgAnim: r.bg_anim, img: r.img, religion, category, layout: "classic", font: "display" }));
  return ok(res, { themes: [...list, ...dl] });
});
/* Single design by id — lets the app resolve an event's saved design
   (its colours, layout, animation) without paging through the library. */
router.get("/themes/:id", (req, res) => {
  const t = themeById(String(req.params.id || ""));
  if (!t) return fail(res, "Theme not found.", 404);
  return ok(res, { theme: t });
});

/* ================= Public integrations (client-safe values only) =================
   Only values that are MEANT to be public in the browser are exposed here:
   the Google Maps key, the Firebase web config and the Google OAuth Client
   ID. Secrets (SMS keys, payment keys, SMTP passwords) are NEVER returned. */
function integrationConfig(key) {
  const row = db.prepare("SELECT config, status FROM integration_settings WHERE key = ?").get(key);
  if (!row) return { config: null, status: "not_configured" };
  let cfg = row.config;
  try { cfg = JSON.parse(row.config || "null"); } catch { /* keep as string */ }
  return { config: cfg, status: row.status || "not_configured" };
}
function integrationValue(key, field) {
  const { config } = integrationConfig(key);
  if (config == null) return "";
  if (typeof config === "string") return field ? "" : config;
  return String((config && config[field]) || "");
}
router.get("/public/integrations", (req, res) => {
  const mapsKey = integrationValue("google_maps", "apiKey") || integrationValue("google_maps", "key") || integrationValue("google_maps");
  const fb = integrationConfig("firebase").config;
  const firebase = (fb && typeof fb === "object" && fb.apiKey) ? {
    apiKey: String(fb.apiKey || ""), authDomain: String(fb.authDomain || ""),
    projectId: String(fb.projectId || ""), storageBucket: String(fb.storageBucket || ""),
    messagingSenderId: String(fb.messagingSenderId || ""), appId: String(fb.appId || ""),
  } : null;
  const googleClientId = integrationValue("google_signin", "clientId") || integrationValue("google_signin", "client_id") || integrationValue("google_signin");
  return ok(res, { mapsKey: String(mapsKey || ""), firebase, googleClientId: String(googleClientId || "") });
});

/* ================= Music (public previews — iTunes, Deezer, Internet Archive) =================
   Predefined tracks below are REAL tracks whose preview URLs were verified
   to return audio (HTTP 206, audio/x-m4p) on 26 Nov 2026. Search goes through
   the server so Deezer/Archive results are not blocked by browser CORS. */
const PREDEFINED_TRACKS = [
  { title: "Perfect", artist: "Ed Sheeran", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/c7/ba/bc/c7babc66-f598-aaa6-bcf6-307281795817/mzaf_16337361235117168274.plus.aac.p.m4a" },
  { title: "Perfect Duet (with Beyoncé)", artist: "Ed Sheeran", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/61/db/5e/61db5e84-5cfb-181e-fbb7-8248035b7ab1/mzaf_12510832498126033168.plus.aac.p.m4a" },
  { title: "All of Me", artist: "John Legend", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/ff/94/6c/ff946ca7-e49a-fdf8-ea5b-11e6f56a0417/mzaf_17369156110722174773.plus.aac.p.m4a" },
  { title: "Pehli Nazar Mein", artist: "Atif Aslam & Pritam", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/0d/db/cf/0ddbcf31-22d7-088e-c71f-1dd88a3dd8a2/mzaf_16563349538675654632.plus.aac.p.m4a" },
  { title: "Aadat", artist: "Jal, Mithoon & Atif Aslam", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/f1/f8/67/f1f86771-97d0-91a3-f619-659586af410c/mzaf_8775280278482094900.plus.aac.p.m4a" },
  { title: "Mustafa Jaan-E-Rehmat", artist: "Atif Aslam", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview115/v4/f2/6c/d1/f26cd1c0-ba80-597a-6ebd-5eab924d7255/mzaf_17197777648727517611.plus.aac.p.m4a" },
  { title: "Wedding March", artist: "Royal Philharmonic Orchestra", source: "iTunes", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/58/9a/48/589a480a-4ef1-fc4d-5c6f-847143c4ad15/mzaf_17329854509610928038.plus.aac.p.m4a" },
];
router.get("/music/predefined", (req, res) => ok(res, { tracks: PREDEFINED_TRACKS }));
const _musicCache = new Map();
async function _fetchJson(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 8000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "GetTogether/1.0" } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; } finally { clearTimeout(t); }
}
router.get("/music/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return ok(res, { results: [] });
  const key = q.toLowerCase();
  const hit = _musicCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return ok(res, { results: hit.results });
  const enc = encodeURIComponent(q);
  const [it, dz, ia] = await Promise.all([
    _fetchJson(`https://itunes.apple.com/search?term=${enc}&media=music&limit=8`, 8000),
    _fetchJson(`https://api.deezer.com/search?q=${enc}&limit=8`, 8000),
    _fetchJson(`https://archive.org/advancedsearch.php?q=${enc}+AND+mediatype%3Aaudio&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&rows=5&output=json`, 8000),
  ]);
  const results = [];
  if (it && Array.isArray(it.results)) it.results.forEach((t) => {
    if (t.previewUrl) results.push({ title: t.trackName || "", artist: t.artistName || "", previewUrl: t.previewUrl, artwork: t.artworkUrl100 || "", source: "iTunes", durationMs: t.trackTimeMillis || 0 });
  });
  if (dz && Array.isArray(dz.data)) dz.data.forEach((t) => {
    if (t.preview) results.push({ title: t.title || "", artist: (t.artist && t.artist.name) || "", previewUrl: t.preview, artwork: (t.album && t.album.cover_medium) || "", source: "Deezer", durationMs: (t.duration || 0) * 1000 });
  });
  if (ia && ia.response && Array.isArray(ia.response.docs)) {
    for (const doc of ia.response.docs.slice(0, 3)) {
      const meta = await _fetchJson(`https://archive.org/metadata/${encodeURIComponent(doc.identifier)}`, 8000);
      const files = (meta && meta.files) || [];
      const mp3 = files.find((f) => /\.mp3$/i.test(f.name || "") && !/_(djvu|text|jp2)\./.test(f.name || ""));
      if (mp3) results.push({ title: doc.title || doc.identifier, artist: doc.creator || "Internet Archive", previewUrl: `https://archive.org/download/${doc.identifier}/${encodeURIComponent(mp3.name)}`, artwork: "", source: "Internet Archive", durationMs: 0 });
    }
  }
  const seen = new Set();
  const uniq = results.filter((r) => r.title && r.previewUrl && !seen.has(r.previewUrl) && seen.add(r.previewUrl)).slice(0, 15);
  _musicCache.set(key, { at: Date.now(), results: uniq });
  if (!uniq.length) return ok(res, { results: [], error: "Music search is unavailable right now — please try again in a moment." });
  return ok(res, { results: uniq });
});

/* ================= Vendors ================= */
// Prices in the seed directory are display strings ("PKR 150,000+",
// "AED 6,500 / day", "USD 85 / head"), not numbers — money() renders
// those as "—", so cards showed "from —". Split every price into a
// numeric value (when it is one), the exact display string, a numeric
// value for budget bands/sorting, and its currency code.
function parsePrice(raw) {
  if (raw == null || raw === "") return { price: null, priceText: "", priceNum: null, priceCur: null };
  if (typeof raw === "number") return { price: raw, priceText: "", priceNum: raw, priceCur: null };
  const s = String(raw).trim();
  if (/^[0-9][0-9,]*(\.[0-9]+)?$/.test(s)) {
    const n = Number(s.replace(/,/g, ""));
    return { price: n, priceText: "", priceNum: n, priceCur: null };
  }
  const cur = (/^([A-Z]{3})\b/.exec(s) || [])[1] || null;
  const m = s.match(/([\d,]+(?:\.[0-9]+)?)/);
  const n = m ? Number(m[1].replace(/,/g, "")) : null;
  return { price: null, priceText: s, priceNum: (n && n > 0) ? n : null, priceCur: cur };
}
// Distinct photo per service, so the vendor's hero photo is never the
// same image as its service photo. The pool deliberately excludes the
// category's main image (catImg), which is used for the hero.
const SERVICE_IMG_POOL = {
  Venue: ["/assets/venue-garden.webp", "/assets/venue.jpg", "/assets/guests-celebration.webp"],
  Makeup: ["/assets/bride-blue.webp", "/assets/couple-pink.webp", "/assets/bridal-shower.webp"],
  Photography: ["/assets/couple-shaadi.webp", "/assets/hero-couple.jpg", "/assets/engagement.jpg"],
  Videography: ["/assets/guests-celebration.webp", "/assets/hero-couple.jpg"],
  Decor: ["/assets/decor.webp", "/assets/decor-2.webp", "/assets/venue-garden.webp"],
  Catering: ["/assets/catering.webp", "/assets/catering-2.webp", "/assets/guests-celebration.webp"],
  "Mehndi Artist": ["/assets/mehndi.webp", "/assets/bride-blue.webp"],
  "Car Rental": ["/assets/car-rental.webp", "/assets/car-rental-2.webp", "/assets/car-rental-3.webp"],
  "Wedding Stationery": ["/assets/hero-invite.webp", "/assets/themes.jpg"],
  Music: ["/assets/qawwali.jpg", "/assets/sangeet.jpg"],
};
const SERVICE_IMG_FALLBACK = ["/assets/guests-celebration.webp", "/assets/birthday-party.jpg", "/assets/hero-couple.jpg"];
function serviceImgFor(category, seed) {
  const pool = SERVICE_IMG_POOL[category] || SERVICE_IMG_FALLBACK;
  let h = 0;
  for (const ch of String(seed || category)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}
function vendorServices(v) {
  const pn = parsePrice(v.price);
  const base = pn.priceNum || null;
  /* v14: seed services list real sample packages and one offer, priced
     off the service's own base price, plus cash payment modes. The
     profile used to show "No packages listed." and empty phone /
     payment fields. These are sample listings for the starter
     directory — a real vendor sets their own in the onboarding wizard. */
  const cat = String(v.category || "service").toLowerCase();
  const packages = base ? [
    { name: "Standard", price: base, includes: "Standard " + cat + " package for your celebration" },
    { name: "Premium", price: Math.round(base * 1.5), includes: "Premium " + cat + " package with extra services" },
  ] : [
    { name: "Standard", price: null, includes: "Standard " + cat + " package — ask us for a quote" },
    { name: "Premium", price: null, includes: "Premium " + cat + " package — ask us for a quote" },
  ];
  const offers = base ? [{ percent: 10, title: "Early booking offer", validUntil: "" }] : [];
  return [{ category: v.category, price: pn.price, priceText: pn.priceText, priceNum: pn.priceNum, priceCur: pn.priceCur, about: v.tagline, imageUrl: serviceImgFor(v.category, v.id || v.category), locationMode: v.category === "Venue" ? "provider" : "event", packages, offers, saleItems: [], paymentModes: ["Cash", "JazzCash", "EasyPaisa", "Bank transfer"] }];
}
/* Deterministic sample phone for a seed vendor, from its id — so the
   About tab never shows an empty "Phone —". */
function samplePhoneFor(id) {
  let h = 0;
  for (const ch of String(id || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const mid = 300 + (h % 99);
  const last = String(1000000 + (h % 8999999)).padStart(7, "0");
  return "0" + mid + "-" + last;
}
function shapeVendorRow(v, profile) {
  if (profile) {
    let services = [];
    try { services = JSON.parse(profile.services || "[]"); } catch { services = []; }
    if (!services.length) services = vendorServices({ category: profile.category, price: profile.price, tagline: profile.tagline });
    else services = services.map((s) => ({ ...s, ...parsePrice(s.price) }));
    const pn = parsePrice(profile.price);
    return {
      id: profile.vendor_id || `p-${profile.id}`, name: profile.business_name, category: profile.category,
      city: profile.city, area: profile.area, rating: 0, reviews: 0, price: pn.price, priceText: pn.priceText, priceNum: pn.priceNum, priceCur: pn.priceCur, distanceKm: 0,
      tagline: profile.tagline, phone: profile.phone || "", verified: profile.verified === 1,
      lat: profile.lat, lng: profile.lng, services,
    };
  }
  const co = CITY_COORDS[v.city];
  const pn = parsePrice(v.price);
  return {
    id: v.id, name: v.name, category: v.category, city: v.city, area: v.area,
    rating: v.rating, reviews: v.reviews, price: pn.price, priceText: pn.priceText, priceNum: pn.priceNum, priceCur: pn.priceCur, distanceKm: v.distance_km,
    capacity: v.capacity != null ? v.capacity : null,
    tagline: v.tagline, phone: samplePhoneFor(v.id), verified: v.verified === 1,
    lat: v.lat != null ? v.lat : (co ? co[0] : null), lng: v.lng != null ? v.lng : (co ? co[1] : null),
    services: vendorServices(v),
  };
}
router.get("/vendors", (req, res) => {
  const { category, city, country, q } = req.query;
  /* Verified only (Adina, 26 Nov 2026): only Super-Admin-verified
     profiles go public. The 63 seed vendors are verified by default. */
  let rows = db.prepare("SELECT * FROM vendors WHERE verified = 1").all();
  if (country) {
    const cities = (COUNTRIES.find((c) => c.name === country) || { cities: [] }).cities;
    rows = rows.filter((v) => cities.includes(v.city));
  }
  if (category) rows = rows.filter((v) => v.category === category);
  if (city) rows = rows.filter((v) => v.city === city);
  if (q) { const needle = String(q).toLowerCase(); rows = rows.filter((v) => (v.name + " " + v.category + " " + v.city + " " + v.area).toLowerCase().includes(needle)); }
  const profiles = db.prepare("SELECT * FROM vendor_profile WHERE business_name != '' AND verified = 1").all();
  const extra = profiles
    .filter((p) => !rows.some((v) => v.id === p.vendor_id))
    .filter((p) => (!country || cityCountry(p.city) === country) && (!category || (JSON.parse(p.services || "[]").some((s) => s.category === category) || p.category === category)) && (!city || p.city === city));
  const list = [...rows.map((v) => shapeVendorRow(v, null)), ...extra.map((p) => shapeVendorRow(null, p))];
  return ok(res, { vendors: list });
});
router.get("/vendors/:id", (req, res) => {
  const v = db.prepare("SELECT * FROM vendors WHERE id = ?").get(req.params.id);
  if (v) return ok(res, { vendor: shapeVendorRow(v, null) });
  const p = db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ? OR id = ?").get(req.params.id, Number(req.params.id) || 0);
  if (p && p.verified !== 1) return fail(res, "Vendor not found.", 404);
  if (p) return ok(res, { vendor: shapeVendorRow(null, p) });
  return fail(res, "Vendor not found.", 404);
});
router.get("/vendor/profile", requireAuth, (req, res) => {
  const p = db.prepare("SELECT * FROM vendor_profile WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  if (!p) return ok(res, { profile: null });
  let services = [];
  try { services = JSON.parse(p.services || "[]"); } catch { services = []; }
  let quickReplies = [];
  try { quickReplies = JSON.parse(p.quick_replies || "[]"); } catch { quickReplies = []; }
  let docs = [];
  try { docs = JSON.parse(p.docs || "[]"); } catch { docs = []; }
  return ok(res, { profile: { businessName: p.business_name, category: p.category, city: p.city, area: p.area, price: p.price, tagline: p.tagline, phone: p.phone, vendorId: p.vendor_id, services, lat: p.lat, lng: p.lng, verified: p.verified === 1, autoReply: p.auto_reply !== 0, quickReplies, contactName: p.contact_name || "", cnicUrl: p.cnic_url || "", docs } });
});
router.put("/vendor/profile", requireAuth, (req, res) => {
  if (req.user.role === "guest") return fail(res, "Guests cannot run a vendor profile.", 403);
  const b = req.body || {};
  /* Partial updates are allowed (e.g. the Profile vendor-settings card
     saves only autoReply + quickReplies): missing fields keep the current
     profile's values; businessName is required only when creating. */
  const cur0 = db.prepare("SELECT * FROM vendor_profile WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  const businessName = String(b.businessName || (cur0 && cur0.business_name) || "").trim();
  if (!businessName) return fail(res, "Please enter your business name.");
  const services = Array.isArray(b.services) ? b.services : (cur0 ? JSON.parse(cur0.services || "[]") : []);
  // Plan limits: Basic 2, Pro 5, Premium 8 services.
  const sub = db.prepare("SELECT * FROM vendor_subscriptions WHERE vendor_id = ? ORDER BY id DESC LIMIT 1").get(`u-${req.user.id}`);
  const plan = (sub && sub.plan) || "basic";
  const cfg = db.prepare("SELECT * FROM plan_config WHERE plan = ?").get(plan);
  const limit = cfg ? cfg.service_limit : { basic: 2, pro: 5, premium: 8 }[plan] || 2;
  if (services.length > limit) return fail(res, `Your ${plan} plan allows up to ${limit} services. Upgrade to add more.`);
  const first = services[0] || {};
  const cur = cur0;
  const vendorId = (cur && cur.vendor_id) || `u-${req.user.id}`;
  const autoReply = b.autoReply === undefined ? (cur ? cur.auto_reply : 1) : (b.autoReply ? 1 : 0);
  const quickReplies = Array.isArray(b.quickReplies) ? b.quickReplies.filter((x) => x && x.label && x.text).slice(0, 6).map((x) => ({ label: String(x.label).slice(0, 40), text: String(x.text).slice(0, 500) })) : null;
  const docsVal = JSON.stringify(Array.isArray(b.docs) ? b.docs.filter((x) => typeof x === "string").slice(0, 6) : (cur ? JSON.parse(cur.docs || "[]") : []));
  const vals = [businessName.slice(0, 80), String(first.category || b.category || (cur && cur.category) || "Venue"), String(b.city || (cur && cur.city) || req.user.city), String(b.area !== undefined ? b.area : ((cur && cur.area) || "")), String(first.price || b.price || (cur && cur.price) || ""), String(b.tagline !== undefined ? b.tagline : ((cur && cur.tagline) || "")), String(b.phone !== undefined ? b.phone : ((cur && cur.phone) || "")), vendorId, JSON.stringify(services), b.lat == null ? ((cur && cur.lat) || null) : Number(b.lat), b.lng == null ? ((cur && cur.lng) || null) : Number(b.lng), String(b.contactName !== undefined ? b.contactName : ((cur && cur.contact_name) || "")).slice(0, 80), String(b.cnicUrl !== undefined ? b.cnicUrl : ((cur && cur.cnic_url) || "")), docsVal];
  if (cur) {
    db.prepare("UPDATE vendor_profile SET business_name=?, category=?, city=?, area=?, price=?, tagline=?, phone=?, vendor_id=?, services=?, lat=?, lng=?, contact_name=?, cnic_url=?, docs=?, auto_reply=? WHERE id=?").run(...vals, autoReply, cur.id);
    if (quickReplies !== null) db.prepare("UPDATE vendor_profile SET quick_replies = ? WHERE id = ?").run(JSON.stringify(quickReplies), cur.id);
  } else db.prepare("INSERT INTO vendor_profile (user_id, business_name, category, city, area, price, tagline, phone, vendor_id, services, lat, lng, contact_name, cnic_url, docs, auto_reply, quick_replies) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(req.user.id, ...vals, autoReply, JSON.stringify(quickReplies || []));
  const storedReplies = quickReplies !== null ? quickReplies : (cur ? JSON.parse(cur.quick_replies || "[]") : []);
  return ok(res, { profile: { businessName: vals[0], category: vals[1], city: vals[2], area: vals[3], price: vals[4], tagline: vals[5], phone: vals[6], vendorId, services, lat: vals[9], lng: vals[10], verified: cur ? cur.verified === 1 : false, autoReply: autoReply === 1, quickReplies: storedReplies, contactName: vals[11], cnicUrl: vals[12], docs: JSON.parse(vals[13] || "[]") } });
});

/* ================= Jobs, bookings, offers ================= */
router.get("/jobs", (req, res) => {
  const jobs = db.prepare("SELECT * FROM jobs WHERE status = 'open' ORDER BY id DESC").all()
    .map((j) => {
      const ev = db.prepare("SELECT title, city FROM events WHERE id = ?").get(j.event_id);
      return { id: j.id, eventId: j.event_id, title: j.title, category: j.category, description: j.description, budgetText: j.budget_text, status: j.status, eventTitle: ev ? ev.title : "", city: ev ? ev.city : "", createdAt: iso(j.created_at) };
    });
  return ok(res, { jobs });
});
router.get("/jobs/mine", requireAuth, (req, res) => {
  /* The signed-in provider's own job applications, with the job and
     event attached — the "Orders" tab's Applications list. */
  const rows = db.prepare(`SELECT a.*, j.title AS job_title, j.category AS job_category, j.status AS job_status, j.event_id, e.title AS event_title, e.city AS event_city
    FROM job_applications a LEFT JOIN jobs j ON j.id = a.job_id LEFT JOIN events e ON e.id = j.event_id
    WHERE a.vendor_id = ? ORDER BY a.id DESC`).all(`u-${req.user.id}`);
  return ok(res, { applications: rows.map((a) => ({ id: a.id, jobId: a.job_id, vendorId: a.vendor_id, vendorName: a.vendor_name, category: a.job_category || a.category, city: a.city, pitch: a.pitch, priceText: a.price_text, status: a.status, jobTitle: a.job_title, jobStatus: a.job_status, eventId: a.event_id, eventTitle: a.event_title, eventCity: a.event_city, createdAt: iso(a.created_at) })) });
});
router.post("/events/:id/jobs", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const e = eventOr404(req, res); if (!e) return;
  const b = req.body || {};
  if (!b.title) return fail(res, "Please name the job.");
  const ins = db.prepare("INSERT INTO jobs (event_id, title, category, description, budget_text) VALUES (?, ?, ?, ?, ?)")
    .run(e.id, String(b.title).slice(0, 120), String(b.category || "Venue"), String(b.description || ""), String(b.budgetText || ""));
  return ok(res, { job: db.prepare("SELECT * FROM jobs WHERE id = ?").get(ins.lastInsertRowid) });
});
router.post("/jobs/:id/apply", requireAuth, (req, res) => {
  const job = db.prepare("SELECT * FROM jobs WHERE id = ?").get(req.params.id);
  if (!job || job.status !== "open") return fail(res, "This job is not open.", 404);
  const b = req.body || {};
  const prof = db.prepare("SELECT * FROM vendor_profile WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  const vendorName = (prof && prof.business_name) || req.user.name;
  const vendorId = (prof && prof.vendor_id) || `u-${req.user.id}`;
  const ins = db.prepare("INSERT INTO job_applications (job_id, vendor_id, vendor_name, category, city, rating_x10, pitch, price_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(job.id, vendorId, vendorName, (prof && prof.category) || "", req.user.city, 0, String(b.pitch || ""), String(b.priceText || ""));
  return ok(res, { application: db.prepare("SELECT * FROM job_applications WHERE id = ?").get(ins.lastInsertRowid) });
});
router.put("/jobs/:id/applications/:aid", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const app = db.prepare("SELECT * FROM job_applications WHERE id = ? AND job_id = ?").get(req.params.aid, req.params.id);
  if (!app) return fail(res, "Application not found.", 404);
  const status = (req.body || {}).status;
  if (!["shortlisted", "hired", "rejected"].includes(status)) return fail(res, "Invalid status.");
  db.prepare("UPDATE job_applications SET status = ? WHERE id = ?").run(status, app.id);
  if (status === "hired") {
    const job = db.prepare("SELECT * FROM jobs WHERE id = ?").get(app.job_id);
    db.prepare("INSERT INTO bookings (event_id, vendor_id, vendor_name, category, city, price, status) VALUES (?, ?, ?, ?, ?, ?, 'confirmed')")
      .run(job.event_id, app.vendor_id, app.vendor_name, app.category, app.city, app.price_text);
    db.prepare("UPDATE jobs SET status = 'closed' WHERE id = ?").run(job.id);
  }
  return ok(res, { application: db.prepare("SELECT * FROM job_applications WHERE id = ?").get(app.id) });
});
router.get("/bookings", requireAuth, (req, res) => {
  const mine = db.prepare("SELECT * FROM bookings WHERE event_id IN (SELECT id FROM events WHERE owner_id = ?) OR vendor_id = ? ORDER BY id DESC").all(req.user.id, `u-${req.user.id}`);
  return ok(res, { bookings: mine });
});
router.post("/bookings", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const b = req.body || {};
  const v = db.prepare("SELECT * FROM vendors WHERE id = ?").get(b.vendorId) || db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ?").get(b.vendorId);
  if (!v) return fail(res, "Vendor not found.", 404);
  const ins = db.prepare("INSERT INTO bookings (event_id, vendor_id, vendor_name, category, city, price, status) VALUES (?, ?, ?, ?, ?, ?, 'requested')")
    .run(Number(b.eventId) || 0, b.vendorId, v.name || v.business_name, v.category, v.city, String(b.price || v.price || ""));
  if (b.campaignId) { try { db.prepare("UPDATE ad_campaigns SET leads = leads + 1 WHERE id = ? AND status = 'active'").run(Number(b.campaignId)); } catch {} }
  return ok(res, { booking: db.prepare("SELECT * FROM bookings WHERE id = ?").get(ins.lastInsertRowid) });
});
router.put("/bookings/:id", requireAuth, (req, res) => {
  const status = (req.body || {}).status;
  if (!["confirmed", "cancelled"].includes(status)) return fail(res, "Invalid status.");
  db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, req.params.id);
  return ok(res, { booking: db.prepare("SELECT * FROM bookings WHERE id = ?").get(req.params.id) });
});
router.post("/offers", requireAuth, (req, res) => {
  const b = req.body || {};
  const prof = db.prepare("SELECT * FROM vendor_profile WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  const vendorName = (prof && prof.business_name) || req.user.name;
  const vendorId = (prof && prof.vendor_id) || `u-${req.user.id}`;
  if (!Number(b.priceAmount) || Number(b.priceAmount) <= 0) return fail(res, "Please enter a price for the offer.");
  const ins = db.prepare("INSERT INTO offers (event_id, job_id, vendor_id, vendor_name, category, price_amount, services, date_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(Number(b.eventId) || 0, Number(b.jobId) || 0, vendorId, vendorName, String(b.category || ""), Math.floor(Number(b.priceAmount)), String(b.services || ""), String(b.dateText || ""));
  return ok(res, { offer: db.prepare("SELECT * FROM offers WHERE id = ?").get(ins.lastInsertRowid) });
});
router.get("/offers", requireAuth, (req, res) => {
  const q = req.query.eventId ? db.prepare("SELECT * FROM offers WHERE event_id = ? ORDER BY id DESC").all(req.query.eventId)
    : db.prepare("SELECT * FROM offers WHERE vendor_id = ? OR event_id IN (SELECT id FROM events WHERE owner_id = ?) ORDER BY id DESC").all(`u-${req.user.id}`, req.user.id);
  return ok(res, { offers: q });
});
router.put("/offers/:id/respond", requireAuth, (req, res) => {
  if (!assertNotGuest(req, res)) return;
  const o = db.prepare("SELECT * FROM offers WHERE id = ?").get(req.params.id);
  if (!o) return fail(res, "Offer not found.", 404);
  const accept = (req.body || {}).accept === true;
  db.prepare("UPDATE offers SET status = ? WHERE id = ?").run(accept ? "accepted" : "declined", o.id);
  if (accept) {
    const ins = db.prepare("INSERT INTO bookings (event_id, vendor_id, vendor_name, category, city, price, status) VALUES (?, ?, ?, ?, ?, ?, 'confirmed')")
      .run(o.event_id, o.vendor_id, o.vendor_name, o.category, "", String(o.price_amount));
    db.prepare("UPDATE offers SET booking_id = ? WHERE id = ?").run(ins.lastInsertRowid, o.id);
  }
  return ok(res, { offer: db.prepare("SELECT * FROM offers WHERE id = ?").get(o.id) });
});
// Cash-only model: NO payment is taken inside the app. The host pays the
// vendor in cash — or through their own JazzCash / EasyPaisa / bank app —
// outside GetTogether, then confirms it here. The deal itself is settled
// in chat with the vendor. There is no checkout, no gateway, no commission.
const CASH_METHODS = ["Cash", "JazzCash", "EasyPaisa", "Bank Transfer", "UPI", "Paytm", "bKash", "Nagad", "Venmo", "Cash App"];
router.post("/offers/:id/confirm-cash", requireAuth, (req, res) => {
  const o = db.prepare("SELECT * FROM offers WHERE id = ?").get(req.params.id);
  if (!o) return fail(res, "Offer not found.", 404);
  if (o.status !== "accepted") return fail(res, "Accept the offer first, then confirm the cash payment.", 400);
  const method = CASH_METHODS.includes(String((req.body || {}).method || "")) ? String((req.body || {}).method) : "Cash";
  db.prepare("UPDATE offers SET payment_status = 'cash_paid', payment_method = ? WHERE id = ?").run(method, o.id);
  return ok(res, { offer: db.prepare("SELECT * FROM offers WHERE id = ?").get(o.id) });
});

/* ================= Payment ledger (records only — cash-only model) =================
   No payment is taken inside the app and there is no "Pay now". These pages
   list what is owed to / received by a person, from real offers and gifts:
   amount, from/to whom, for which event, status, proof screenshot and
   courier tracking where they exist. */
function offerLedgerRow(o) {
  const ev = db.prepare("SELECT title, owner_id FROM events WHERE id = ?").get(o.event_id);
  const host = ev ? db.prepare("SELECT name FROM users WHERE id = ?").get(ev.owner_id) : null;
  return { id: o.id, kind: "offer", amount: o.price_amount, fromName: (host && host.name) || "", toName: o.vendor_name || "",
    eventId: o.event_id, eventTitle: (ev && ev.title) || "", services: o.services || "", category: o.category || "",
    dateText: o.date_text || "", status: o.payment_status === "cash_paid" ? "received" : "pending",
    method: o.payment_method || "", proofUrl: "", trackingLink: "", createdAt: iso(o.created_at) };
}
function userLedger(userId) {
  const evIds = db.prepare("SELECT id FROM events WHERE owner_id = ?").all(userId).map((r) => r.id);
  const giftsIn = evIds.length ? db.prepare(`SELECT * FROM gifts WHERE event_id IN (${evIds.map(() => "?").join(",")}) ORDER BY id DESC`).all(...evIds) : [];
  const gifts = giftsIn.map((g) => {
    const ev = db.prepare("SELECT title FROM events WHERE id = ?").get(g.event_id);
    return { id: `gift-${g.id}`, kind: "gift", amount: g.amount, fromName: g.guest_name || "", toName: "",
      eventId: g.event_id, eventTitle: (ev && ev.title) || "", services: g.message || "", category: "Gift (salami)",
      dateText: "", status: "received", method: g.method || "Cash", proofUrl: uploadUrl(g.proof_key), trackingLink: g.tracking_link || "", createdAt: iso(g.created_at) };
  });
  const offers = evIds.length ? db.prepare(`SELECT * FROM offers WHERE event_id IN (${evIds.map(() => "?").join(",")}) ORDER BY id DESC`).all(...evIds).map(offerLedgerRow) : [];
  const received = gifts.reduce((a, g) => a + g.amount, 0) + offers.filter((o) => o.status === "received").reduce((a, o) => a + o.amount, 0);
  const pending = offers.filter((o) => o.status === "pending").reduce((a, o) => a + o.amount, 0);
  return { gifts, offers, totals: { received, pending } };
}
router.get("/vendors/:id/payments", requireAuth, (req, res) => {
  const vid = String(req.params.id || "");
  const mine = db.prepare("SELECT id FROM vendor_profile WHERE vendor_id = ? AND user_id = ?").get(vid, req.user.id);
  const involved = db.prepare("SELECT 1 FROM offers WHERE vendor_id = ? AND event_id IN (SELECT id FROM events WHERE owner_id = ?) LIMIT 1").get(vid, req.user.id);
  if (!mine && !involved && !auth.isAdmin(req)) return fail(res, "Payment details are only visible to the vendor, the host who booked them, or the admin.", 403);
  const rows = db.prepare("SELECT * FROM offers WHERE vendor_id = ? ORDER BY id DESC").all(vid).map(offerLedgerRow);
  return ok(res, { payments: rows, totals: { received: rows.filter((r) => r.status === "received").reduce((a, r) => a + r.amount, 0), pending: rows.filter((r) => r.status === "pending").reduce((a, r) => a + r.amount, 0) } });
});
router.get("/me/payments", requireAuth, (req, res) => ok(res, userLedger(req.user.id)));
router.get("/admin/users/:id/payments", requireAdmin, (req, res) => {
  const u = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(req.params.id);
  if (!u) return fail(res, "User not found.", 404);
  return ok(res, { user: { id: u.id, name: u.name, email: u.email }, ...userLedger(u.id) });
});

/* ================= Campaigns / ads ================= */
function estDailyReach(dailyBudget, radiusKm, target) {
  // Rough planning estimate only (people who could see the ad per day).
  const base = Math.max(0, Number(dailyBudget) || 0) * 12;
  const area = Math.max(1, Math.min(8, (Number(radiusKm) || 25) / 25));
  const focus = target && target !== "Everyone" ? 0.6 : 1;
  return Math.round(base * area * focus);
}
router.post("/campaigns", requireAuth, (req, res) => {
  if (req.user.role === "guest") return fail(res, "Guests cannot run campaigns.", 403);
  const b = req.body || {};
  const daily = Number(b.dailyBudget) || 300;
  if (daily < 300) return fail(res, "Minimum budget is PKR 300 per day.");
  const prof = db.prepare("SELECT * FROM vendor_profile WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.user.id);
  const placement = ["Home feed", "Vendor search", "Card designs", "Deals"].includes(b.placement) ? b.placement : "Home feed";
  const ppc = Math.max(1, Math.min(1000, Number(b.ppc) || 25));
  const startDate = String(b.startDate || "").slice(0, 10), endDate = String(b.endDate || "").slice(0, 10);
  if (startDate && endDate && endDate < startDate) return fail(res, "The end date must be after the start date.");
  const ins = db.prepare("INSERT INTO ad_campaigns (vendor_id, vendor_name, category, headline, body, city, radius_km, target, tags, daily_budget, total_budget, start_date, end_date, placement, ppc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run((prof && prof.vendor_id) || `u-${req.user.id}`, (prof && prof.business_name) || req.user.name, String(b.category || ""), String(b.headline || "").slice(0, 120), String(b.body || ""), String(b.city || req.user.city), Number(b.radiusKm) || 25, String(b.target || "Everyone"), String(b.tags || ""), daily, Number(b.totalBudget) || 3000, startDate, endDate, placement, ppc);
  const c = db.prepare("SELECT * FROM ad_campaigns WHERE id = ?").get(ins.lastInsertRowid);
  return ok(res, { campaign: c, estDailyReach: estDailyReach(daily, c.radius_km, c.target) });
});
router.get("/campaigns", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM ad_campaigns WHERE vendor_id = ? ORDER BY id DESC").all(`u-${req.user.id}`);
  return ok(res, { campaigns: rows.map((c) => ({ ...c, estDailyReach: estDailyReach(c.daily_budget, c.radius_km, c.target) })) });
});
router.put("/campaigns/:id", requireAuth, (req, res) => {
  const c = db.prepare("SELECT * FROM ad_campaigns WHERE id = ? AND vendor_id = ?").get(req.params.id, `u-${req.user.id}`);
  if (!c) return fail(res, "Campaign not found.", 404);
  const b = req.body || {};
  if (b.status && ["draft", "active", "paused", "ended"].includes(b.status)) {
    db.prepare("UPDATE ad_campaigns SET status = ? WHERE id = ?").run(b.status, c.id);
    if (b.status === "active") db.prepare("UPDATE ad_campaigns SET running_since = ? WHERE id = ?").run(Date.now(), c.id);
    if (b.status === "paused" || b.status === "ended") {
      const cur = db.prepare("SELECT * FROM ad_campaigns WHERE id = ?").get(c.id);
      if (cur.running_since) db.prepare("UPDATE ad_campaigns SET active_ms = active_ms + (? - running_since), running_since = NULL WHERE id = ?").run(Date.now(), c.id);
    }
  }
  if (b.dailyBudget !== undefined) db.prepare("UPDATE ad_campaigns SET daily_budget = ? WHERE id = ?").run(Math.max(300, Number(b.dailyBudget) || 300), c.id);
  if (b.totalBudget !== undefined) db.prepare("UPDATE ad_campaigns SET total_budget = ? WHERE id = ?").run(Number(b.totalBudget) || 3000, c.id);
  const set = (col, v) => db.prepare(`UPDATE ad_campaigns SET ${col} = ? WHERE id = ?`).run(v, c.id);
  if (b.headline !== undefined) set("headline", String(b.headline).slice(0, 120));
  if (b.body !== undefined) set("body", String(b.body));
  if (b.category !== undefined) set("category", String(b.category));
  if (b.city !== undefined) set("city", String(b.city));
  if (b.radiusKm !== undefined) set("radius_km", Number(b.radiusKm) || 25);
  if (b.target !== undefined) set("target", String(b.target));
  if (b.tags !== undefined) set("tags", String(b.tags));
  if (b.startDate !== undefined) set("start_date", String(b.startDate).slice(0, 10));
  if (b.endDate !== undefined) set("end_date", String(b.endDate).slice(0, 10));
  if (b.placement !== undefined && ["Home feed", "Vendor search", "Card designs", "Deals"].includes(b.placement)) set("placement", b.placement);
  if (b.ppc !== undefined) set("ppc", Math.max(1, Math.min(1000, Number(b.ppc) || 25)));
  return ok(res, { campaign: db.prepare("SELECT * FROM ad_campaigns WHERE id = ?").get(c.id) });
});
router.delete("/campaigns/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM ad_campaigns WHERE id = ? AND vendor_id = ?").run(req.params.id, `u-${req.user.id}`);
  return ok(res, {});
});
router.get("/ads", (req, res) => {
  const rows = db.prepare("SELECT * FROM ad_campaigns WHERE status = 'active' ORDER BY id DESC").all();
  /* A served ad counts as one view (impression) for its report. */
  for (const c of rows) { try { db.prepare("UPDATE ad_campaigns SET views = views + 1 WHERE id = ?").run(c.id); } catch {} }
  return ok(res, { ads: rows.map((c) => ({ ...c, views: (c.views || 0) + 1, estDailyReach: estDailyReach(c.daily_budget, c.radius_km, c.target) })) });
});
/* An ad tap counts as one click (PPC is PKR 25 per click by default). */
router.post("/campaigns/:id/click", (req, res) => {
  const c = db.prepare("SELECT * FROM ad_campaigns WHERE id = ? AND status = 'active'").get(req.params.id);
  if (!c) return fail(res, "Campaign not found.", 404);
  db.prepare("UPDATE ad_campaigns SET clicks = clicks + 1 WHERE id = ?").run(c.id);
  return ok(res, { clicks: (c.clicks || 0) + 1 });
});

/* ================= Chat ================= */
/* Chats are two-sided: the host owns the chat (chats.user_id) and the vendor
   joins it through their vendor_profile (vendor_id). A vendor sees only the
   chats addressed to their own vendor_id. */
function myVendorIds(userId) {
  return db.prepare("SELECT vendor_id FROM vendor_profile WHERE user_id = ?").all(userId).map((r) => r.vendor_id);
}
function chatSide(chat, user) {
  if (chat.user_id === user.id) return "host";
  if (myVendorIds(user.id).includes(chat.vendor_id)) return "vendor";
  return null;
}
router.get("/chats", requireAuth, (req, res) => {
  const vids = myVendorIds(req.user.id);
  const hostRows = db.prepare("SELECT * FROM chats WHERE user_id = ? ORDER BY id DESC").all(req.user.id);
  const vendorRows = vids.length ? db.prepare(`SELECT * FROM chats WHERE vendor_id IN (${vids.map(() => "?").join(",")}) ORDER BY id DESC`).all(...vids) : [];
  const all = [...hostRows.map((c) => ({ ...c, side: "host" })), ...vendorRows.filter((c) => c.user_id !== req.user.id).map((c) => ({ ...c, side: "vendor" }))];
  return ok(res, { chats: all.map((c) => {
    const last = db.prepare("SELECT body FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT 1").get(c.id);
    const ev = c.event_id ? db.prepare("SELECT title FROM events WHERE id = ?").get(c.event_id) : null;
    const host = c.side === "vendor" ? db.prepare("SELECT name FROM users WHERE id = ?").get(c.user_id) : null;
    return { ...c, lastMessage: last ? last.body : "", lastBody: last ? last.body : "", eventTitle: (ev && ev.title) || "", hostName: (host && host.name) || "" };
  }) });
});
router.post("/chats", requireAuth, (req, res) => {
  const b = req.body || {};
  const v = db.prepare("SELECT * FROM vendors WHERE id = ?").get(b.vendorId) || db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ?").get(b.vendorId);
  if (!v) return fail(res, "Vendor not found.", 404);
  const cur = db.prepare("SELECT * FROM chats WHERE user_id = ? AND vendor_id = ?").get(req.user.id, b.vendorId);
  if (cur) return ok(res, { chat: cur });
  const ins = db.prepare("INSERT INTO chats (user_id, vendor_id, vendor_name, category, city, event_id) VALUES (?, ?, ?, ?, ?, ?)")
    .run(req.user.id, b.vendorId, v.name || v.business_name, v.category, v.city, Number(b.eventId) || null);
  if (b.campaignId) { try { db.prepare("UPDATE ad_campaigns SET messages = messages + 1 WHERE id = ? AND status = 'active'").run(Number(b.campaignId)); } catch {} }
  return ok(res, { chat: db.prepare("SELECT * FROM chats WHERE id = ?").get(ins.lastInsertRowid) });
});
router.get("/chats/:id/messages", requireAuth, (req, res) => {
  const chat = db.prepare("SELECT * FROM chats WHERE id = ?").get(req.params.id);
  if (!chat) return fail(res, "Chat not found.", 404);
  const side = chatSide(chat, req.user);
  if (!side) return fail(res, "Chat not found.", 404);
  const rows = db.prepare("SELECT * FROM messages WHERE chat_id = ? ORDER BY id").all(chat.id);
  const host = db.prepare("SELECT name FROM users WHERE id = ?").get(chat.user_id);
  return ok(res, { side, messages: rows.map((m) => ({
    id: m.id, sender: m.sender, body: m.body, isAuto: m.is_auto === 1,
    mine: side === "vendor" ? m.sender === "vendor" : m.sender === "couple",
    senderName: m.sender === "vendor" ? (chat.vendor_name || "Vendor") : ((host && host.name) || "Guest"),
    attachmentUrl: uploadUrl(m.attachment_key), attachmentName: m.attachment_name, attachmentType: m.attachment_type, createdAt: iso(m.created_at),
  })) });
});
/* Basic AI auto-reply, built ONLY from the vendor's real profile/services:
   it answers once with the vendor's actual packages, prices and location,
   clearly marked as automatic, then WAITS — it never answers again until
   the vendor (human) has replied. */
function buildAutoReply(chat) {
  const prof = db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ?").get(chat.vendor_id);
  if (!prof || prof.auto_reply !== 1) return null;
  let services = [];
  try { services = JSON.parse(prof.services || "[]"); } catch { services = []; }
  const lines = [`[Automatic reply] Assalam-o-Alaikum! Thank you for messaging ${prof.business_name || chat.vendor_name || "us"}.`];
  const svcBits = services.slice(0, 4).map((s) => {
    const bits = [s.category || s.name || "Service"];
    if (s.price) bits.push(String(s.price));
    const pkgs = Array.isArray(s.packages) ? s.packages.slice(0, 2).map((p) => `${p.name || "Package"}${p.price ? " — " + p.price : ""}`) : [];
    if (pkgs.length) bits.push("(" + pkgs.join("; ") + ")");
    return bits.join(" ");
  });
  if (svcBits.length) lines.push("Our services: " + svcBits.join(" · ") + ".");
  const offers = [];
  services.forEach((s) => (Array.isArray(s.offers) ? s.offers : []).slice(0, 2).forEach((o) => offers.push(`${o.title || "Offer"}${o.percent ? " — " + o.percent + "% off" : ""}`)));
  if (offers.length) lines.push("Current offers: " + offers.join("; ") + ".");
  if (prof.city) lines.push(`We are based in ${prof.city}${prof.area ? " (" + prof.area + ")" : ""}.`);
  const ev = chat.event_id ? db.prepare("SELECT title, id FROM events WHERE id = ?").get(chat.event_id) : null;
  if (ev) {
    const sub = db.prepare("SELECT date_text FROM sub_events WHERE event_id = ? AND date_text != '' ORDER BY date_text LIMIT 1").get(ev.id);
    lines.push(`For your event "${ev.title}"${sub && sub.date_text ? " on " + sub.date_text : ""}, please share your date, time and guest count and we will confirm availability.`);
  }
  lines.push("Our team will reply personally soon.");
  return lines.join(" ");
}
function maybeAutoReply(chat) {
  try {
    const prof = db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ?").get(chat.vendor_id);
    if (!prof || prof.auto_reply !== 1) return;
    const lastHuman = db.prepare("SELECT id FROM messages WHERE chat_id = ? AND sender = 'vendor' AND is_auto = 0 ORDER BY id DESC LIMIT 1").get(chat.id);
    const since = lastHuman ? lastHuman.id : 0;
    const fired = db.prepare("SELECT COUNT(*) AS n FROM messages WHERE chat_id = ? AND is_auto = 1 AND id > ?").get(chat.id, since).n;
    if (fired > 0) return; // already answered — wait for the vendor (human)
    const text = buildAutoReply(chat);
    if (!text) return;
    db.prepare("INSERT INTO messages (booking_id, chat_id, sender, body, is_auto) VALUES (0, ?, 'vendor', ?, 1)").run(chat.id, text);
  } catch (err) { /* auto-reply must never break the guest's message */ }
}
router.post("/chats/:id/messages", requireAuth, (req, res) => {
  const chat = db.prepare("SELECT * FROM chats WHERE id = ?").get(req.params.id);
  if (!chat) return fail(res, "Chat not found.", 404);
  const side = chatSide(chat, req.user);
  if (!side) return fail(res, "Chat not found.", 404);
  const b = req.body || {};
  if (!b.body && !b.attachmentBase64) return fail(res, "Write a message or attach a file.");
  let key = "";
  if (b.attachmentBase64) {
    try { key = saveUpload(b.attachmentBase64, b.attachmentType || "image/png", "chat"); } catch (err) { return fail(res, err.message); }
  }
  const sender = side === "vendor" ? "vendor" : "couple";
  const ins = db.prepare("INSERT INTO messages (booking_id, chat_id, sender, body, attachment_key, attachment_name, attachment_type) VALUES (0, ?, ?, ?, ?, ?, ?)")
    .run(chat.id, sender, String(b.body || ""), key, String(b.attachmentName || ""), String(b.attachmentType || ""));
  if (side === "host") maybeAutoReply(chat);
  return ok(res, { message: db.prepare("SELECT * FROM messages WHERE id = ?").get(ins.lastInsertRowid) });
});
router.get("/events/:id/group-chat", requireAuth, (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE id = ?").get(req.params.id);
  if (!e) return fail(res, "Event not found.", 404);
  const rows = db.prepare("SELECT * FROM group_messages WHERE event_id = ? ORDER BY id").all(e.id);
  return ok(res, { messages: rows.map((m) => ({ id: m.id, senderName: m.sender_name, senderRole: m.sender_role, body: m.body, attachmentUrl: uploadUrl(m.attachment_key), attachmentName: m.attachment_name, attachmentType: m.attachment_type, createdAt: iso(m.created_at) })) });
});
router.post("/events/:id/group-chat", requireAuth, (req, res) => {
  const e = db.prepare("SELECT * FROM events WHERE id = ?").get(req.params.id);
  if (!e) return fail(res, "Event not found.", 404);
  const b = req.body || {};
  if (!b.body) return fail(res, "Write a message.");
  const ins = db.prepare("INSERT INTO group_messages (event_id, sender_name, sender_role, body) VALUES (?, ?, ?, ?)")
    .run(e.id, req.user.name, req.user.role === "guest" ? "guest" : "host", String(b.body).slice(0, 1000));
  return ok(res, { message: db.prepare("SELECT * FROM group_messages WHERE id = ?").get(ins.lastInsertRowid) });
});

/* ================= Notifications ================= */
router.get("/notifications", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100").all(req.user.id);
  const unread = db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0").get(req.user.id).n;
  return ok(res, { notifications: rows.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, eventId: n.event_id, read: n.read === 1, createdAt: iso(n.created_at) })), unread });
});
router.put("/notifications/read-all", requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(req.user.id);
  return ok(res, {});
});
router.put("/notifications/:id/read", requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
  return ok(res, {});
});

/* ================= Drafts ================= */
router.post("/drafts", requireAuth, (req, res) => {
  const b = req.body || {};
  const ins = db.prepare("INSERT INTO drafts (user_id, kind, title, step, total_steps, payload) VALUES (?, ?, ?, ?, ?, ?)")
    .run(req.user.id, String(b.kind || "event"), String(b.title || "Draft").slice(0, 120), Number(b.step) || 1, Number(b.totalSteps) || 1, JSON.stringify(b.payload || {}));
  return ok(res, { draft: db.prepare("SELECT * FROM drafts WHERE id = ?").get(ins.lastInsertRowid) });
});
/* v16: update an existing draft in place. Save Draft used to POST every
   time, so one in-progress event spawned a new draft per step. The client
   now PUTs when it already has a draft id, so there is exactly one draft
   per in-progress event. */
router.put("/drafts/:id", requireAuth, (req, res) => {
  const b = req.body || {};
  const cur = db.prepare("SELECT * FROM drafts WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
  if (!cur) return fail(res, "Draft not found.", 404);
  db.prepare("UPDATE drafts SET title = ?, step = ?, total_steps = ?, payload = ?, updated_at = ? WHERE id = ? AND user_id = ?")
    .run(String(b.title || cur.title).slice(0, 120), Number(b.step) || cur.step, Number(b.totalSteps) || cur.total_steps, JSON.stringify(b.payload || {}), now(), req.params.id, req.user.id);
  return ok(res, { draft: db.prepare("SELECT * FROM drafts WHERE id = ?").get(req.params.id) });
});
router.get("/drafts", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM drafts WHERE user_id = ? ORDER BY updated_at DESC").all(req.user.id);
  return ok(res, { drafts: rows.map((d) => ({ id: d.id, kind: d.kind, title: d.title, step: d.step, totalSteps: d.total_steps, payload: JSON.parse(d.payload || "{}"), createdAt: iso(d.created_at), updatedAt: iso(d.updated_at) })) });
});
router.delete("/drafts/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM drafts WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
  return ok(res, {});
});

/* ================= Uploads ================= */
router.post("/uploads", requireAuth, (req, res) => {
  const b = req.body || {};
  try {
    /* Picking an occasion photo from the library (v8 Photos tab): copy
       the project's own asset into the uploads store so it gets a real
       upload key like any user photo. Only files inside public/assets. */
    if (b.asset){
      const name = String(b.asset).replace(/^.*[\\/]/, "");
      if (!/^[a-z0-9][a-z0-9._-]*\.(webp|jpg|jpeg|png)$/i.test(name)) return fail(res, "That photo is not available.");
      const full = path.join(__dirname, "..", "public", "assets", name);
      if (!fs.existsSync(full)) return fail(res, "That photo is not available.");
      const mime = /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";
      const key = saveUpload(fs.readFileSync(full).toString("base64"), mime, "uploads");
      return ok(res, { key, url: uploadUrl(key) });
    }
    const key = saveUpload(b.dataBase64, b.mimeType, "uploads");
    return ok(res, { key, url: uploadUrl(key) });
  } catch (err) { return fail(res, err.message); }
});

/* ================= Admin ================= */

// --- Admin scope: Country / Location (city) / Service category ---
// Vendors carry a city but no country column; the country comes from the
// shared COUNTRIES list (seed.js). A city that exists in the data but in no
// listed country (e.g. the seed spells it "Chattogram", the list says
// "Chittagong") is mapped explicitly, anything else falls under "Other".
const CITY_COUNTRY = {};
for (const c of COUNTRIES) for (const city of c.cities) if (!CITY_COUNTRY[city]) CITY_COUNTRY[city] = c.name;
CITY_COUNTRY["Chattogram"] = "Bangladesh";
function cityCountry(city) { return CITY_COUNTRY[city] || "Other"; }
function countryCities(country) {
  if (!country) return null;
  const listed = (COUNTRIES.find((c) => c.name === country) || { cities: [] }).cities;
  return [...new Set([...listed, ...Object.keys(CITY_COUNTRY).filter((c) => CITY_COUNTRY[c] === country)])];
}
function filterParams(req) {
  const q = req.query || {};
  return {
    country: String(q.country || "").trim(),
    city: String(q.city || "").trim(),
    category: String(q.category || "").trim(),
  };
}
// Pagination built for millions of rows: server-side LIMIT/OFFSET only —
// the dashboard never loads a whole list at once. per is clamped to a
// small allow-list (10/25/50/100), default 25.
function pageParams(req) {
  const q = req.query || {};
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  let per = parseInt(q.per, 10) || 25;
  per = [10, 25, 50, 100].includes(per) ? per : 25;
  return { page, per, offset: (page - 1) * per };
}
function pageMeta(total, page, per) {
  return { total, page, per, pages: Math.max(1, Math.ceil(total / per)) };
}
/* v16: date-range filter for the dashboard lists. from/to are ISO dates
   (YYYY-MM-DD) from date inputs; the range is [from 00:00, to+1 day
   00:00) in local time, compared against created_at (ms epoch). An
   empty or malformed date simply means "no bound". */
function dateRange(req) {
  const q = req.query || {};
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
  const fromMs = ok(q.from) ? new Date(String(q.from) + "T00:00:00").getTime() : null;
  const toMs = ok(q.to) ? new Date(String(q.to) + "T00:00:00").getTime() + 86400000 : null;
  return { fromMs, toMs };
}
// Earnings (subscriptions + campaign ad spend ONLY — no commission on any
// cash transaction) for one scope, plus per-country / per-city /
// per-category / per-plan splits. Shared by /admin/overview and
// /api/admin/earnings so both views always agree.
function adminEarnings(f) {
  const planPrices = Object.fromEntries(db.prepare("SELECT plan, monthly, yearly FROM plan_config").all().map((pl) => [pl.plan, pl]));
  const inScope = (city, category) => {
    if (f.country && cityCountry(city || "") !== f.country) return false;
    if (f.city && city !== f.city) return false;
    if (f.category && category !== f.category) return false;
    return true;
  };
  const byCountry = {}, byCity = {}, byCategory = {}, byPlan = {};
  const bump = (map, key, sub, ad) => {
    const r = map[key] || (map[key] = { subscriptions: 0, adSpend: 0, total: 0 });
    r.subscriptions += sub; r.adSpend += ad; r.total += sub + ad;
  };
  let subTotal = 0;
  for (const sb of db.prepare(`
      SELECT s.plan, s.billing, COALESCE(v.city, vp.city, '') AS city, COALESCE(v.category, vp.category, '') AS category
      FROM vendor_subscriptions s
      LEFT JOIN vendors v ON v.id = s.vendor_id
      LEFT JOIN vendor_profile vp ON vp.vendor_id = s.vendor_id
      WHERE s.status = 'active'`).all()) {
    if (!inScope(sb.city, sb.category)) continue;
    const price = planPrices[sb.plan];
    const amt = price ? (sb.billing === "yearly" ? price.yearly : price.monthly) : 0;
    subTotal += amt;
    bump(byCountry, cityCountry(sb.city), amt, 0);
    bump(byCity, sb.city || "Unknown", amt, 0);
    bump(byCategory, sb.category || "Other", amt, 0);
    const pr = byPlan[sb.plan] || (byPlan[sb.plan] = { count: 0, amount: 0 });
    pr.count += 1; pr.amount += amt;
  }
  let adTotal = 0;
  for (const c of db.prepare("SELECT daily_budget, total_budget, status, active_ms, running_since, city, category FROM ad_campaigns").all()) {
    if (c.status === "draft") continue;
    if (!inScope(c.city, c.category)) continue;
    const ms = (c.active_ms || 0) + (c.running_since ? Date.now() - c.running_since : 0);
    const spend = Math.min(c.total_budget || 0, Math.round((c.daily_budget || 0) * (ms / 86400000)));
    adTotal += spend;
    bump(byCountry, cityCountry(c.city), 0, spend);
    bump(byCity, c.city || "Unknown", 0, spend);
    bump(byCategory, c.category || "Other", 0, spend);
  }
  const rows = (map, keyName) => Object.entries(map)
    .map(([k, v]) => ({ [keyName]: k, ...v }))
    .sort((a, b) => b.total - a.total);
  return {
    subscriptions: subTotal, adSpend: adTotal, total: subTotal + adTotal,
    byCountry: rows(byCountry, "country"),
    byCity: rows(byCity, "city"),
    byCategory: rows(byCategory, "category"),
    byPlan: Object.entries(byPlan).map(([plan, v]) => ({ plan, ...v })).sort((a, b) => b.amount - a.amount),
  };
}

// Filter options, derived ONLY from data that actually exists: a country
// appears only if it has users/events/vendors, a city only if it has
// providers/events in the selected country, a category only if providers
// in that city offer it. Nothing is offered that would return an empty list.
router.get("/admin/filters", requireAdmin, (req, res) => {
  const countries = new Map(), catsByCity = new Map();
  const addCity = (country, city) => { if (!city) return; if (!countries.has(country)) countries.set(country, new Set()); countries.get(country).add(city); };
  const addCat = (city, cat) => { if (!city || !cat) return; if (!catsByCity.has(city)) catsByCity.set(city, new Set()); catsByCity.get(city).add(cat); };
  for (const u of db.prepare("SELECT country, city FROM users GROUP BY country, city").all()) addCity(u.country || "Other", u.city);
  for (const e of db.prepare("SELECT country, city FROM events GROUP BY country, city").all()) addCity(e.country || "Other", e.city);
  for (const v of db.prepare("SELECT city, category FROM vendors GROUP BY city, category").all()) { addCity(cityCountry(v.city), v.city); addCat(v.city, v.category); }
  for (const p of db.prepare("SELECT city, category, services FROM vendor_profile WHERE business_name != '' GROUP BY city, category, services").all()) {
    addCity(cityCountry(p.city), p.city); addCat(p.city, p.category);
    try { for (const s of JSON.parse(p.services || "[]")) if (s.category) addCat(p.city, s.category); } catch { /* non-JSON services, ignore */ }
  }
  for (const c of db.prepare("SELECT city, category FROM ad_campaigns GROUP BY city, category").all()) { addCity(cityCountry(c.city), c.city); addCat(c.city, c.category); }
  const countryList = [...countries.entries()]
    .map(([name, cities]) => ({ name, cities: [...cities].sort() }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const cats = {};
  for (const [cityName, set] of catsByCity) cats[cityName] = [...set].sort();
  const allCats = [...new Set(Object.values(cats).flat())].sort();
  return ok(res, { countries: countryList, categoriesByCity: cats, categories: allCats });
});

router.get("/admin/credentials-status", requireAuth, (req, res) => {
  const u = db.prepare("SELECT admin_id FROM users WHERE id = ?").get(req.user.id);
  return ok(res, { hasCredentials: !!(u && u.admin_id) });
});
/* Has this signed-in user set up a dashboard, and is this browser's
   admin cookie currently unlocked? The app uses this on every /admin
   load so a reload restores the unlocked state instead of asking the
   user to unlock again and again. */
router.get("/admin/status", requireAuth, (req, res) => {
  const u = db.prepare("SELECT admin_id FROM users WHERE id = ?").get(req.user.id);
  return ok(res, { hasCredentials: !!(u && u.admin_id), unlocked: !!(req.cookies && req.cookies.gt_admin === "1") });
});
/* Explicitly lock the dashboard: clears the admin cookie so the next
   /admin load asks to unlock again. */
router.post("/admin/lock", requireAuth, (req, res) => {
  res.clearCookie("gt_admin", { path: "/" });
  return ok(res, { locked: true });
});
router.put("/admin/credentials", requireAuth, (req, res) => {
  const { adminId, password } = req.body || {};
  if (!adminId || !password || String(password).length < 6) return fail(res, "Dashboard ID and a password of at least 6 characters are required.");
  db.prepare("UPDATE users SET admin_id = ?, admin_pass_hash = ? WHERE id = ?").run(String(adminId).trim().slice(0, 60), auth.hashPassword(String(password)), req.user.id);
  return ok(res, {});
});
router.post("/admin/unlock", requireAuth, (req, res) => {
  const { adminId, password } = req.body || {};
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  if (!u.admin_id || u.admin_id !== String(adminId || "")) return fail(res, "Dashboard ID is incorrect.", 401);
  if (!auth.checkPassword(String(password || ""), u.admin_pass_hash)) return fail(res, "Dashboard password is incorrect.", 401);
  auth.setAdminCookie(res);
  return ok(res, {});
});
/* v12: Forgot dashboard password — the user is already signed in with
   their email on /admin, but forgot the dashboard password. Account
   passwords no longer exist, so they prove who they are with a 6-digit
   OTP sent to their own email (verify-otp purpose 'admin-reset'
   returns a short-lived proof token), then set a NEW Dashboard ID +
   password. The old dashboard password is never shown, and the unlock
   cookie is cleared so the new credentials must be used. */
router.post("/admin/reset-dashboard-password", requireAuth, (req, res) => {
  const { otpToken, adminId, password } = req.body || {};
  if (!otpToken) return fail(res, "Please verify the 6-digit code first.", 401);
  const row = db.prepare("SELECT * FROM otp_codes WHERE code_hash = ? AND purpose = 'admin-reset-proof' AND used = 0").get(hashOtp(String(otpToken)));
  if (!row || row.expires_at < Date.now() || row.user_id !== req.user.id) return fail(res, "That verification has expired. Please verify the code again.", 401);
  if (!adminId || !password || String(password).length < 6) return fail(res, "A Dashboard ID and a new password of at least 6 characters are required.");
  db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(row.id);
  db.prepare("UPDATE users SET admin_id = ?, admin_pass_hash = ? WHERE id = ?").run(String(adminId).trim().slice(0, 60), auth.hashPassword(String(password)), req.user.id);
  res.clearCookie("gt_admin", { path: "/" });
  return ok(res, {});
});
router.get("/admin/overview", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const earnings = adminEarnings(f);
  // --- filtered totals (grouped queries + JS scope test, so a vendor city
  // maps to its country through the shared city list) ---
  const cities = countryCities(f.country);
  const cityOk = (city) => (!cities || cities.includes(city)) && (!f.city || city === f.city);
  const catOk = (cat) => !f.category || cat === f.category;
  const countVendors = () => {
    let n = 0;
    for (const r of db.prepare("SELECT city, category, COUNT(*) AS n FROM vendors GROUP BY city, category").all())
      if (cityOk(r.city) && catOk(r.category)) n += r.n;
    for (const r of db.prepare("SELECT city, category, COUNT(*) AS n FROM vendor_profile WHERE business_name != '' GROUP BY city, category").all())
      if (cityOk(r.city) && catOk(r.category)) n += r.n;
    return n;
  };
  const uWhere = [], uP = [];
  if (f.country) { uWhere.push("country = ?"); uP.push(f.country); }
  if (f.city) { uWhere.push("city = ?"); uP.push(f.city); }
  const uSql = uWhere.length ? "WHERE " + uWhere.join(" AND ") : "";
  const totals = {
    users: db.prepare(`SELECT COUNT(*) AS n FROM users ${uSql}`).get(...uP).n,
    events: db.prepare(`SELECT COUNT(*) AS n FROM events ${uSql}`).get(...uP).n,
    vendors: countVendors(),
    bookings: (() => {
      let n = 0;
      for (const r of db.prepare("SELECT city, category, COUNT(*) AS n FROM bookings GROUP BY city, category").all())
        if (cityOk(r.city) && catOk(r.category)) n += r.n;
      return n;
    })(),
    jobs: db.prepare(`SELECT COUNT(*) AS n FROM jobs j JOIN events e ON e.id = j.event_id ${uSql.replace(/country/g, "e.country").replace(/city/g, "e.city")}${f.category ? (uSql ? " AND " : "WHERE ") + "j.category = ?" : ""}`).get(...uP, ...(f.category ? [f.category] : [])).n,
    giftsTotal: db.prepare(`SELECT COALESCE(SUM(g.amount),0) AS n FROM gifts g JOIN events e ON e.id = g.event_id ${uSql.replace(/country/g, "e.country").replace(/city/g, "e.city")}`).get(...uP).n,
  };
  const usersByCity = db.prepare(`SELECT city, COUNT(*) AS n FROM users ${uSql} GROUP BY city ORDER BY n DESC LIMIT 10`).all(...uP);
  const eventsByType = db.prepare(`SELECT event_type AS type, COUNT(*) AS n FROM events ${uSql} GROUP BY event_type ORDER BY n DESC`).all(...uP);
  const eventRows = db.prepare(`
    SELECT e.id, e.title, e.city, e.country, e.lat, e.lng, e.event_type AS eventType,
      (SELECT date_text FROM sub_events WHERE event_id = e.id ORDER BY id LIMIT 1) AS dateText,
      (SELECT venue FROM sub_events WHERE event_id = e.id ORDER BY id LIMIT 1) AS venue,
      (SELECT GROUP_CONCAT(name, ' · ') FROM sub_events WHERE event_id = e.id AND enabled = 1) AS functions,
      (SELECT COUNT(*) FROM guests WHERE event_id = e.id) AS guestsTotal,
      (SELECT COUNT(*) FROM guests WHERE event_id = e.id AND status = 'invited') AS guestsWaiting
    FROM events e ${uSql.replace(/country/g, "e.country").replace(/city/g, "e.city")} ORDER BY e.id DESC LIMIT 20`).all(...uP);
  // --- real month-over-month growth, from created_at, in the same scope
  // as the totals above. Nothing is invented: a card with no previous
  // month simply shows its "new this month" count. (The 63-row seed
  // vendor directory has no created_at, so provider growth counts real
  // vendor-profile sign-ups only.)
  const _now = new Date();
  const thisStart = new Date(_now.getFullYear(), _now.getMonth(), 1).getTime();
  const lastStart = new Date(_now.getFullYear(), _now.getMonth() - 1, 1).getTime();
  const uW = uWhere.length ? " AND " + uWhere.join(" AND ") : "";
  const inRange = (table, from, to) =>
    db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE created_at >= ? AND created_at < ?${uW}`).get(from, to, ...uP).n;
  const growth = {
    users: { thisMonth: inRange("users", thisStart, Date.now() + 86400000), lastMonth: inRange("users", lastStart, thisStart) },
    events: { thisMonth: inRange("events", thisStart, Date.now() + 86400000), lastMonth: inRange("events", lastStart, thisStart) },
    providers: { thisMonth: db.prepare("SELECT city, created_at FROM vendor_profile WHERE business_name != ''").all().filter((r) => cityOk(r.city) && r.created_at >= thisStart).length },
  };
  const recentActivity = db.prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT 20").all().map((n) => ({ id: n.id, title: n.title, body: n.body, createdAt: iso(n.created_at) }));
  // v16: newest real vendor sign-ups for the dashboard's "New vendors"
  // panel — vendor_profile rows only (the 63-row seed directory has no
  // created_at), newest first, honouring the same scope.
  const newVendors = db.prepare(`
    SELECT vp.vendor_id AS id, vp.business_name AS name, vp.category, vp.city, vp.verified, vp.created_at,
      (SELECT email FROM users WHERE id = vp.user_id) AS email,
      (SELECT plan FROM vendor_subscriptions WHERE vendor_id = vp.vendor_id AND status = 'active' ORDER BY id DESC LIMIT 1) AS plan
    FROM vendor_profile vp WHERE vp.business_name != '' ORDER BY vp.created_at DESC, vp.id DESC LIMIT 8`).all()
    .filter((r) => cityOk(r.city) && catOk(r.category));
  // --- breakdown: country, then city, then service category ---
  const usersByCountry = db.prepare("SELECT country, COUNT(*) AS n FROM users GROUP BY country").all();
  const eventsByCountry = db.prepare("SELECT country, COUNT(*) AS n FROM events GROUP BY country").all();
  const vendorsByCity = {};
  for (const r of db.prepare("SELECT city, COUNT(*) AS n FROM vendors GROUP BY city").all()) vendorsByCity[r.city] = (vendorsByCity[r.city] || 0) + r.n;
  for (const r of db.prepare("SELECT city, COUNT(*) AS n FROM vendor_profile WHERE business_name != '' GROUP BY city").all()) vendorsByCity[r.city] = (vendorsByCity[r.city] || 0) + r.n;
  const usersByCityAll = db.prepare("SELECT country, city, COUNT(*) AS n FROM users GROUP BY country, city").all();
  const eventsByCityAll = db.prepare("SELECT country, city, COUNT(*) AS n FROM events GROUP BY country, city").all();
  const vendorsByCat = {};
  for (const r of db.prepare("SELECT category, COUNT(*) AS n FROM vendors GROUP BY category").all()) vendorsByCat[r.category] = (vendorsByCat[r.category] || 0) + r.n;
  for (const r of db.prepare("SELECT category, COUNT(*) AS n FROM vendor_profile WHERE business_name != '' GROUP BY category").all()) vendorsByCat[r.category] = (vendorsByCat[r.category] || 0) + r.n;
  const earnByCountry = Object.fromEntries(earnings.byCountry.map((r) => [r.country, r]));
  const earnByCity = Object.fromEntries(earnings.byCity.map((r) => [r.city, r]));
  const earnByCat = Object.fromEntries(earnings.byCategory.map((r) => [r.category, r]));
  const countryNames = [...new Set([...usersByCountry.map((r) => r.country || "Other"), ...eventsByCountry.map((r) => r.country || "Other"), ...Object.keys(vendorsByCity).map(cityCountry), ...earnings.byCountry.map((r) => r.country)])]
    .filter((c) => !f.country || c === f.country);
  const byCountry = countryNames.map((c) => ({
    country: c,
    users: (usersByCountry.find((r) => (r.country || "Other") === c) || {}).n || 0,
    events: (eventsByCountry.find((r) => (r.country || "Other") === c) || {}).n || 0,
    vendors: Object.entries(vendorsByCity).filter(([cityName]) => cityCountry(cityName) === c).reduce((s, [, n]) => s + n, 0),
    subscriptions: (earnByCountry[c] || {}).subscriptions || 0,
    adSpend: (earnByCountry[c] || {}).adSpend || 0,
    total: (earnByCountry[c] || {}).total || 0,
  })).sort((a, b) => (b.users + b.events + b.vendors) - (a.users + a.events + a.vendors));
  const cityNames = [...new Set([...usersByCityAll.map((r) => r.city), ...eventsByCityAll.map((r) => r.city), ...Object.keys(vendorsByCity), ...earnings.byCity.map((r) => r.city)])]
    .filter((cityName) => (!f.country || cityCountry(cityName) === f.country) && (!f.city || cityName === f.city));
  const byCity = cityNames.map((cityName) => ({
    city: cityName, country: cityCountry(cityName),
    users: (usersByCityAll.find((r) => r.city === cityName && (!f.country || (r.country || "Other") === f.country)) || {}).n || 0,
    events: (eventsByCityAll.find((r) => r.city === cityName && (!f.country || (r.country || "Other") === f.country)) || {}).n || 0,
    vendors: vendorsByCity[cityName] || 0,
    subscriptions: (earnByCity[cityName] || {}).subscriptions || 0,
    adSpend: (earnByCity[cityName] || {}).adSpend || 0,
    total: (earnByCity[cityName] || {}).total || 0,
  })).sort((a, b) => (b.users + b.events + b.vendors) - (a.users + a.events + a.vendors)).slice(0, 15);
  const catNames = [...new Set([...Object.keys(vendorsByCat), ...earnings.byCategory.map((r) => r.category)])]
    .filter((cat) => !f.category || cat === f.category);
  const campsByCat = Object.fromEntries(db.prepare("SELECT category, COUNT(*) AS n FROM ad_campaigns GROUP BY category").all().map((r) => [r.category, r.n]));
  const byCategory = catNames.map((cat) => ({
    category: cat,
    vendors: vendorsByCat[cat] || 0,
    campaigns: campsByCat[cat] || 0,
    subscriptions: (earnByCat[cat] || {}).subscriptions || 0,
    adSpend: (earnByCat[cat] || {}).adSpend || 0,
    total: (earnByCat[cat] || {}).total || 0,
  })).sort((a, b) => (b.vendors + b.campaigns) - (a.vendors + a.campaigns));
  return ok(res, { totals, earnings, usersByCity, eventsByType, eventRows, recentActivity, growth, newVendors, breakdown: { byCountry, byCity, byCategory } });
});
/* v16: Analytics — real monthly series and splits for the dashboard
   charts. Nothing is invented: a month with no sign-ups shows 0.
   Subscription revenue is counted at signup (the monthly price, or
   the yearly price for yearly billing) in the signup month. */
/* v16: route path fixed — the router is mounted at /api, so this was
   registered as /api/api/admin/analytics and the client's
   /api/admin/analytics calls fell through to the landing page. */
router.get("/admin/analytics", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const earnings = adminEarnings(f);
  const cities = countryCities(f.country);
  const cityOk = (city) => (!cities || cities.includes(city)) && (!f.city || city === f.city);
  const catOk = (cat) => !f.category || cat === f.category;
  const planPrices = Object.fromEntries(db.prepare("SELECT plan, monthly, yearly FROM plan_config").all().map((pl) => [pl.plan, pl]));
  // --- last 12 months, oldest first ---
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleString("en", { month: "short" }), start: d.getTime(), end: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() });
  }
  const uW = [], uP = [];
  if (f.country) { uW.push("country = ?"); uP.push(f.country); }
  if (f.city) { uW.push("city = ?"); uP.push(f.city); }
  const uWhere = uW.length ? " AND " + uW.join(" AND ") : "";
  const allSubs = db.prepare(`
    SELECT s.plan, s.billing, s.created_at, COALESCE(v.city, vp.city, '') AS city, COALESCE(v.category, vp.category, '') AS category
    FROM vendor_subscriptions s
    LEFT JOIN vendors v ON v.id = s.vendor_id
    LEFT JOIN vendor_profile vp ON vp.vendor_id = s.vendor_id`).all();
  const monthly = months.map((m) => {
    const users = db.prepare(`SELECT COUNT(*) AS n FROM users WHERE created_at >= ? AND created_at < ?${uWhere}`).get(m.start, m.end, ...uP).n;
    const events = db.prepare(`SELECT COUNT(*) AS n FROM events WHERE created_at >= ? AND created_at < ?${uWhere}`).get(m.start, m.end, ...uP).n;
    const vendors = db.prepare("SELECT city, category FROM vendor_profile WHERE business_name != '' AND created_at >= ? AND created_at < ?").all(m.start, m.end).filter((r) => cityOk(r.city) && catOk(r.category)).length;
    let subscriptions = 0, subscriptionRevenue = 0;
    for (const s of allSubs) {
      if (s.created_at < m.start || s.created_at >= m.end) continue;
      if (!cityOk(s.city) || !catOk(s.category)) continue;
      subscriptions += 1;
      const price = planPrices[s.plan];
      if (price) subscriptionRevenue += s.billing === "yearly" ? price.yearly : price.monthly;
    }
    return { month: m.key, label: m.label, users, events, vendors, subscriptions, subscriptionRevenue };
  });
  // --- vendors by category / city (seed directory + real profiles) ---
  const vendorsByCategory = {};
  for (const r of db.prepare("SELECT category, COUNT(*) AS n FROM vendors GROUP BY category").all()) vendorsByCategory[r.category] = (vendorsByCategory[r.category] || 0) + r.n;
  for (const r of db.prepare("SELECT category, COUNT(*) AS n FROM vendor_profile WHERE business_name != '' GROUP BY category").all()) vendorsByCategory[r.category] = (vendorsByCategory[r.category] || 0) + r.n;
  const vendorsByCity = {};
  for (const r of db.prepare("SELECT city, COUNT(*) AS n FROM vendors GROUP BY city").all()) vendorsByCity[r.city] = (vendorsByCity[r.city] || 0) + r.n;
  for (const r of db.prepare("SELECT city, COUNT(*) AS n FROM vendor_profile WHERE business_name != '' GROUP BY city").all()) vendorsByCity[r.city] = (vendorsByCity[r.city] || 0) + r.n;
  const usersByCountry = db.prepare("SELECT country, COUNT(*) AS n FROM users GROUP BY country ORDER BY n DESC").all()
    .filter((r) => !f.country || (r.country || "Other") === f.country);
  const campRows = db.prepare("SELECT status, category, city, views, clicks, messages, leads FROM ad_campaigns").all()
    .filter((c) => cityOk(c.city) && catOk(c.category));
  const campTotals = { total: campRows.length, active: 0, views: 0, clicks: 0, messages: 0, leads: 0 };
  const campByCat = {};
  for (const c of campRows) {
    if (c.status === "active") campTotals.active += 1;
    campTotals.views += c.views || 0; campTotals.clicks += c.clicks || 0; campTotals.messages += c.messages || 0; campTotals.leads += c.leads || 0;
    const r = campByCat[c.category || "Other"] || (campByCat[c.category || "Other"] = { views: 0, clicks: 0, messages: 0, leads: 0, campaigns: 0 });
    r.views += c.views || 0; r.clicks += c.clicks || 0; r.messages += c.messages || 0; r.leads += c.leads || 0; r.campaigns += 1;
  }
  const usersByCityAll = db.prepare("SELECT city, COUNT(*) AS n FROM users GROUP BY city").all();
  const eventsByCityAll = db.prepare("SELECT city, COUNT(*) AS n FROM events GROUP BY city").all();
  const topLocations = Object.keys(vendorsByCity)
    .filter((cityName) => cityOk(cityName))
    .map((cityName) => ({
      city: cityName,
      users: (usersByCityAll.find((r) => r.city === cityName) || {}).n || 0,
      vendors: vendorsByCity[cityName] || 0,
      events: (eventsByCityAll.find((r) => r.city === cityName) || {}).n || 0,
    }))
    .sort((a, b) => (b.users + b.vendors + b.events) - (a.users + a.vendors + a.events)).slice(0, 8);
  const totals = {
    users: db.prepare(`SELECT COUNT(*) AS n FROM users ${uW.length ? "WHERE " + uW.join(" AND ") : ""}`).get(...uP).n,
    events: db.prepare(`SELECT COUNT(*) AS n FROM events ${uW.length ? "WHERE " + uW.join(" AND ") : ""}`).get(...uP).n,
    vendors: Object.entries(vendorsByCity).filter(([cityName]) => cityOk(cityName)).reduce((s, [, n]) => s + n, 0),
    subscriptions: allSubs.filter((s) => cityOk(s.city) && catOk(s.category)).length,
    revenue: earnings.total,
  };
  return ok(res, {
    monthly,
    vendorsByCategory: Object.entries(vendorsByCategory).filter(([cat]) => catOk(cat)).map(([category, n]) => ({ category, n })).sort((a, b) => b.n - a.n),
    vendorsByCity: Object.entries(vendorsByCity).filter(([cityName]) => cityOk(cityName)).map(([city, n]) => ({ city, n })).sort((a, b) => b.n - a.n).slice(0, 10),
    usersByCountry: usersByCountry.map((r) => ({ country: r.country || "Other", n: r.n })),
    planMix: earnings.byPlan,
    campaigns: { totals: campTotals, byCategory: Object.entries(campByCat).map(([category, v]) => ({ category, ...v })).sort((a, b) => b.views - a.views) },
    topLocations,
    totals,
  });
});
router.get("/admin/users", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const { page, per, offset } = pageParams(req);
  const q = String(req.query.q || "").trim();
  const conds = [], params = [];
  if (f.country) { conds.push("country = ?"); params.push(f.country); }
  if (f.city) { conds.push("city = ?"); params.push(f.city); }
  if (q) { conds.push("(name LIKE ? OR email LIKE ? OR phone LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const { fromMs, toMs } = dateRange(req);
  if (fromMs != null) { conds.push("created_at >= ?"); params.push(fromMs); }
  if (toMs != null) { conds.push("created_at < ?"); params.push(toMs); }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const total = db.prepare(`SELECT COUNT(*) AS n FROM users ${where}`).get(...params).n;
  const users = db.prepare(`SELECT * FROM users ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...params, per, offset).map((u) => ({ ...auth.publicUser(u), createdAt: u.created_at }));
  return ok(res, { users, ...pageMeta(total, page, per) });
});
// Detailed Events tab: every event with its owner, first function date /
// venue and guest counts — one query, no N+1, paginated for scale.
router.get("/admin/events", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const { page, per, offset } = pageParams(req);
  const q = String(req.query.q || "").trim();
  const conds = [], params = [];
  if (f.country) { conds.push("e.country = ?"); params.push(f.country); }
  if (f.city) { conds.push("e.city = ?"); params.push(f.city); }
  if (q) { conds.push("(e.title LIKE ? OR e.event_type LIKE ? OR e.city LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const { fromMs: evFrom, toMs: evTo } = dateRange(req);
  if (evFrom != null) { conds.push("e.created_at >= ?"); params.push(evFrom); }
  if (evTo != null) { conds.push("e.created_at < ?"); params.push(evTo); }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const total = db.prepare(`SELECT COUNT(*) AS n FROM events e ${where}`).get(...params).n;
  const events = db.prepare(`
    SELECT e.id, e.title, e.religion, e.event_type, e.country, e.city, e.created_at,
      (SELECT name FROM users WHERE id = e.owner_id) AS ownerName,
      (SELECT date_text FROM sub_events WHERE event_id = e.id ORDER BY id LIMIT 1) AS dateText,
      (SELECT venue FROM sub_events WHERE event_id = e.id ORDER BY id LIMIT 1) AS venue,
      (SELECT COUNT(*) FROM guests WHERE event_id = e.id) AS guestsTotal,
      (SELECT COUNT(*) FROM guests WHERE event_id = e.id AND status = 'invited') AS guestsWaiting
    FROM events e ${where} ORDER BY e.id DESC LIMIT ? OFFSET ?`).all(...params, per, offset);
  return ok(res, { events, ...pageMeta(total, page, per) });
});
// Detailed Providers tab: the seeded directory UNION the real vendor
// profiles, filtered by country (through the city list) / city / service
// category / search, paginated server-side.
// v16: verification filter (all / verified / pending), plan filter
// (active subscription plan, real profiles only) and a date range on
// real sign-ups. The union also carries plan, email, phone and
// created_at so the dashboard table and reports can show them.
router.get("/admin/providers", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const { page, per, offset } = pageParams(req);
  const q = String(req.query.q || "").trim();
  const conds = [], params = [];
  const cities = countryCities(f.country);
  if (cities) { conds.push(`city IN (${cities.map(() => "?").join(",")})`); params.push(...cities); }
  if (f.city) { conds.push("city = ?"); params.push(f.city); }
  if (f.category) { conds.push("category = ?"); params.push(f.category); }
  if (q) { conds.push("(name LIKE ? OR category LIKE ? OR city LIKE ? OR area LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
  const verified = String(req.query.verified || "all");
  if (verified === "verified") conds.push("verified = 1");
  else if (verified === "pending") conds.push("verified = 0");
  const plan = String(req.query.plan || "").trim();
  if (plan) { conds.push("plan = ?"); params.push(plan); }
  const { fromMs, toMs } = dateRange(req);
  if (fromMs != null) { conds.push("created_at >= ?"); params.push(fromMs); }
  if (toMs != null) { conds.push("created_at < ?"); params.push(toMs); }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const union = `(SELECT id, name, category, city, area, verified, 'directory' AS source,
      NULL AS plan, NULL AS email, NULL AS phone, NULL AS created_at FROM vendors
    UNION ALL
    SELECT vp.vendor_id AS id, vp.business_name AS name, vp.category, vp.city, vp.area, vp.verified, 'profile' AS source,
      (SELECT plan FROM vendor_subscriptions WHERE vendor_id = vp.vendor_id AND status = 'active' ORDER BY id DESC LIMIT 1) AS plan,
      (SELECT email FROM users WHERE id = vp.user_id) AS email,
      vp.phone AS phone, vp.created_at AS created_at
    FROM vendor_profile vp WHERE vp.business_name != '') AS u`;
  const total = db.prepare(`SELECT COUNT(*) AS n FROM ${union} ${where}`).get(...params).n;
  const providers = db.prepare(`SELECT * FROM ${union} ${where} ORDER BY name COLLATE NOCASE LIMIT ? OFFSET ?`).all(...params, per, offset);
  return ok(res, { providers, ...pageMeta(total, page, per) });
});
/* v16: full vendor detail for the dashboard — everything about one
   provider: contact, services with packages / offers / sale items /
   features / payment modes, subscription, jobs & bookings, documents.
   A real profile resolves by vendor_id (or numeric profile id); a
   seeded directory listing gets the same shape with sample packages
   and no account, subscription or activity. */
router.get("/admin/providers/:id", requireAdmin, (req, res) => {
  const id = String(req.params.id || "");
  const p = db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ?").get(id)
    || (Number(id) ? db.prepare("SELECT * FROM vendor_profile WHERE id = ?").get(Number(id)) : null);
  if (p) {
    const shaped = shapeVendorRow(null, p);
    const u = db.prepare("SELECT * FROM users WHERE id = ?").get(p.user_id);
    const sub = db.prepare("SELECT * FROM vendor_subscriptions WHERE vendor_id = ? ORDER BY id DESC LIMIT 1").get(p.vendor_id);
    const planPrices = Object.fromEntries(db.prepare("SELECT plan, monthly, yearly FROM plan_config").all().map((pl) => [pl.plan, pl]));
    const price = sub ? planPrices[sub.plan] : null;
    let docs = [];
    try { docs = JSON.parse(p.docs || "[]"); if (!Array.isArray(docs)) docs = []; } catch { docs = []; }
    const offers = db.prepare("SELECT * FROM offers WHERE vendor_id = ? ORDER BY id DESC LIMIT 10").all(p.vendor_id);
    const bookings = db.prepare("SELECT * FROM bookings WHERE vendor_id = ? ORDER BY id DESC LIMIT 10").all(p.vendor_id);
    const chats = db.prepare("SELECT COUNT(*) AS n FROM chats WHERE vendor_id = ?").get(p.vendor_id).n;
    return ok(res, { vendor: {
      ...shaped, source: "profile", profileId: p.id,
      contactName: p.contact_name || "", cnicUrl: p.cnic_url || "", docs,
      createdAt: p.created_at,
      user: u ? auth.publicUser(u) : null,
      subscription: sub ? { plan: sub.plan, billing: sub.billing, status: sub.status, amount: price ? (sub.billing === "yearly" ? price.yearly : price.monthly) : 0, since: sub.created_at } : null,
      stats: { offers: db.prepare("SELECT COUNT(*) AS n FROM offers WHERE vendor_id = ?").get(p.vendor_id).n, bookings: db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE vendor_id = ?").get(p.vendor_id).n, chats },
      offers: offers.map((o) => ({ id: o.id, eventId: o.event_id, vendorName: o.vendor_name, category: o.category, price: o.price_amount, status: o.status, paymentStatus: o.payment_status, dateText: o.date_text, createdAt: o.created_at })),
      bookings: bookings.map((b) => ({ id: b.id, eventId: b.event_id, vendorName: b.vendor_name, category: b.category, city: b.city, createdAt: b.created_at })),
    }});
  }
  const v = db.prepare("SELECT * FROM vendors WHERE id = ?").get(id);
  if (!v) return fail(res, "Vendor not found.", 404);
  const shaped = shapeVendorRow(v, null);
  return ok(res, { vendor: { ...shaped, source: "directory", contactName: "", cnicUrl: "", docs: [], createdAt: null, user: null, subscription: null, stats: { offers: 0, bookings: 0, chats: 0 }, offers: [], bookings: [] } });
});
// Detailed Earnings tab: totals + splits by plan, service category and city.
router.get("/admin/earnings", requireAdmin, (req, res) => {
  const f = filterParams(req);
  return ok(res, { earnings: adminEarnings(f) });
});
router.put("/admin/users/:id/role", requireAdmin, (req, res) => {
  const role = (req.body || {}).role;
  if (!["host", "guest", "provider"].includes(role)) return fail(res, "Invalid role.");
  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, req.params.id);
  return ok(res, { user: auth.publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id)) });
});
/* v12: Super Admin resets a user's sign-in. Login is OTP-only now, so
   there is no temporary password: the server issues a real one-time
   6-digit sign-in code (returned ONCE, to the admin only — the admin
   shares it with the user outside the app). The code is stored only as
   a SHA-256 hash, works once and expires in 15 minutes; any older
   unused code for that user is invalidated. All of the user's other
   sessions are signed out; if the admin resets their own sign-in the
   current session is kept so the dashboard does not log them out. */
router.post("/admin/users/:id/reset-password", requireAdmin, (req, res) => {
  const target = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!target) return fail(res, "User not found.", 404);
  const code = issueOtpCode(target.id, target.email, "signin");
  const cur = req.cookies && req.cookies.gt_session;
  if (cur && target.id === req.user.id) db.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").run(target.id, cur);
  else db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
  notify(target.id, "password", "Your sign-in was reset by the Super Admin", "Sign in with the one-time code the admin shared with you. It works once and expires in 15 minutes.");
  return ok(res, { signInCode: code });
});
router.put("/admin/verify-vendor", requireAdmin, (req, res) => {
  const { vendorId, verified } = req.body || {};
  if (!vendorId) return fail(res, "Vendor id required.");
  const p = db.prepare("SELECT * FROM vendor_profile WHERE vendor_id = ?").get(vendorId);
  if (p) { db.prepare("UPDATE vendor_profile SET verified = ? WHERE id = ?").run(verified ? 1 : 0, p.id); return ok(res, {}); }
  db.prepare("UPDATE vendors SET verified = ? WHERE id = ?").run(verified ? 1 : 0, vendorId);
  return ok(res, {});
});
/* v15: data-safety — download / restore the live database. The DB file
   lives inside the deployment directory, so a redeploy can wipe it;
   the sibling backup (server/db.js) auto-restores on boot, and these
   endpoints let the Super Admin keep a local copy before a deploy and
   restore it afterwards if needed. Admin unlock required — never
   public. The download is the raw SQLite file; the restore takes the
   same file back as base64 JSON (the app's usual file pattern) and
   re-initialises the server on it. */
router.get("/admin/backup", requireAdmin, (req, res) => {
  try {
    if (!fs.existsSync(DB_PATH)) return fail(res, "No database file exists yet.", 404);
    res.download(DB_PATH, "gettogether-backup.db");
  } catch (e) { return fail(res, "Could not read the database file.", 500); }
});
router.get("/admin/backup-status", requireAdmin, (req, res) => {
  return ok(res, getBackupStatus());
});
router.post("/admin/restore", requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.dataBase64 || typeof b.dataBase64 !== "string") return fail(res, "Send the database file as base64 in dataBase64.");
  let buf;
  try { buf = Buffer.from(b.dataBase64, "base64"); } catch { return fail(res, "That file data is not valid base64."); }
  if (buf.length < 100 || buf.subarray(0, 16).toString("latin1") !== "SQLite format 3\0") return fail(res, "That file is not a SQLite database.");
  if (buf.length > 8 * 1024 * 1024) return fail(res, "That database file is too large — keep it under 8 MB.");
  try {
    const counts = replaceDb(buf);
    return ok(res, { restored: true, ...counts });
  } catch (e) { return fail(res, e.message || "Could not restore that database file.", 400); }
});
router.get("/admin/plan-config", requireAdmin, (req, res) => {
  const plans = db.prepare("SELECT * FROM plan_config ORDER BY id").all().map((p) => ({ plan: p.plan, monthly: p.monthly, yearly: p.yearly, serviceLimit: p.service_limit, jobLimit: p.job_limit }));
  return ok(res, { plans });
});
router.put("/admin/plan-config", requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!["basic", "pro", "premium"].includes(b.plan)) return fail(res, "Invalid plan.");
  db.prepare("UPDATE plan_config SET monthly=?, yearly=?, service_limit=?, job_limit=? WHERE plan=?")
    .run(Number(b.monthly) || 0, Number(b.yearly) || 0, Number(b.serviceLimit) || 0, Number(b.jobLimit) || 0, b.plan);
  return ok(res, {});
});
router.get("/admin/integrations", requireAdmin, (req, res) => {
  const rows = db.prepare("SELECT * FROM integration_settings ORDER BY id").all().map((r) => ({ key: r.key, status: r.status, config: r.config }));
  return ok(res, { integrations: rows });
});
router.put("/admin/integrations", requireAdmin, (req, res) => {
  const { key, status, config } = req.body || {};
  if (!key) return fail(res, "Integration key required.");
  /* Config may be a plain string (a single key) or an object (Firebase
     web config, SMTP settings). Objects must be JSON-encoded — String()
     on an object would store "[object Object]" and lose everything. */
  const cfgStr = typeof config === "string" ? config : JSON.stringify(config || {});
  const cur = db.prepare("SELECT * FROM integration_settings WHERE key = ?").get(key);
  if (cur) db.prepare("UPDATE integration_settings SET status=?, config=? WHERE id=?").run(status || "not_connected", cfgStr, cur.id);
  else db.prepare("INSERT INTO integration_settings (key, status, config) VALUES (?, ?, ?)").run(key, status || "not_connected", cfgStr);
  return ok(res, {});
});
router.get("/admin/subscriptions", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const { page, per, offset } = pageParams(req);
  const q = String(req.query.q || "").trim();
  const planPrices = Object.fromEntries(db.prepare("SELECT plan, monthly, yearly FROM plan_config").all().map((pl) => [pl.plan, pl]));
  const conds = [], params = [];
  const cities = countryCities(f.country);
  if (cities) { conds.push(`COALESCE(v.city, vp.city, '') IN (${cities.map(() => "?").join(",")})`); params.push(...cities); }
  if (f.city) { conds.push("COALESCE(v.city, vp.city, '') = ?"); params.push(f.city); }
  if (f.category) { conds.push("COALESCE(v.category, vp.category, '') = ?"); params.push(f.category); }
  if (q) { conds.push("(COALESCE(v.name, vp.business_name, s.vendor_id) LIKE ? OR s.plan LIKE ?)"); params.push(`%${q}%`, `%${q}%`); }
  const plan = String(req.query.plan || "").trim();
  if (plan) { conds.push("s.plan = ?"); params.push(plan); }
  const { fromMs: sbFrom, toMs: sbTo } = dateRange(req);
  if (sbFrom != null) { conds.push("s.created_at >= ?"); params.push(sbFrom); }
  if (sbTo != null) { conds.push("s.created_at < ?"); params.push(sbTo); }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const join = `FROM vendor_subscriptions s
    LEFT JOIN vendors v ON v.id = s.vendor_id
    LEFT JOIN vendor_profile vp ON vp.vendor_id = s.vendor_id`;
  const total = db.prepare(`SELECT COUNT(*) AS n ${join} ${where}`).get(...params).n;
  const rows = db.prepare(`SELECT s.*, COALESCE(v.name, vp.business_name, s.vendor_id) AS vendor_name,
      COALESCE(v.city, vp.city, '') AS city, COALESCE(v.category, vp.category, '') AS category ${join} ${where}
      ORDER BY s.id DESC LIMIT ? OFFSET ?`).all(...params, per, offset);
  const subscriptions = rows.map((s) => {
    const price = planPrices[s.plan];
    return { ...s, amount: price ? (s.billing === "yearly" ? price.yearly : price.monthly) : 0 };
  });
  return ok(res, { subscriptions, ...pageMeta(total, page, per) });
});
router.get("/admin/campaigns", requireAdmin, (req, res) => {
  const f = filterParams(req);
  const { page, per, offset } = pageParams(req);
  const q = String(req.query.q || "").trim();
  const conds = [], params = [];
  const cities = countryCities(f.country);
  if (cities) { conds.push(`city IN (${cities.map(() => "?").join(",")})`); params.push(...cities); }
  if (f.city) { conds.push("city = ?"); params.push(f.city); }
  if (f.category) { conds.push("category = ?"); params.push(f.category); }
  if (q) { conds.push("(headline LIKE ? OR vendor_name LIKE ? OR city LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const { fromMs: cpFrom, toMs: cpTo } = dateRange(req);
  if (cpFrom != null) { conds.push("created_at >= ?"); params.push(cpFrom); }
  if (cpTo != null) { conds.push("created_at < ?"); params.push(cpTo); }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const total = db.prepare(`SELECT COUNT(*) AS n FROM ad_campaigns ${where}`).get(...params).n;
  const campaigns = db.prepare(`SELECT * FROM ad_campaigns ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...params, per, offset);
  return ok(res, { campaigns, ...pageMeta(total, page, per) });
});

module.exports = router;
