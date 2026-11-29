// Authentication: bcrypt password hashes + random session tokens stored
// in SQLite. Sessions live 30 days. The session cookie is httpOnly.
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { db } = require("./db");

const SESSION_DAYS = 30;

function hashPassword(pw) {
  return bcrypt.hashSync(pw, 10);
}
function checkPassword(pw, hash) {
  if (!hash) return false;
  try { return bcrypt.compareSync(pw, hash); } catch { return false; }
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 3600 * 1000;
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, expiresAt);
  return token;
}
function sessionUser(req) {
  const token = req.cookies && req.cookies.gt_session;
  if (!token) return null;
  const row = db.prepare("SELECT * FROM sessions WHERE token = ?").get(token);
  if (!row || row.expires_at < Date.now()) return null;
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(row.user_id);
  return user || null;
}
function destroySession(req, res) {
  const token = req.cookies && req.cookies.gt_session;
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  res.clearCookie("gt_session", { path: "/" });
}
function setSessionCookie(res, token) {
  res.cookie("gt_session", token, {
    httpOnly: true,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600 * 1000,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
// Admin unlock cookie: separate short-lived flag set after the dashboard
// ID + password check. Path "/" so /api/admin/* calls carry it too.
// Not a substitute for the account session.
function setAdminCookie(res) {
  res.cookie("gt_admin", "1", { httpOnly: true, path: "/", maxAge: 12 * 3600 * 1000, sameSite: "lax" });
}
function isAdmin(req) {
  return req.cookies && req.cookies.gt_admin === "1";
}
function publicUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, religion: u.religion, country: u.country, city: u.city, onboarded: u.onboarded === 1, voiceLang: u.voice_lang || "english" };
}

module.exports = { hashPassword, checkPassword, createSession, sessionUser, destroySession, setSessionCookie, setAdminCookie, isAdmin, publicUser };
