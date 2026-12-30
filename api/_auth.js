const crypto = require("crypto");
const { sbGet, sbPost } = require("./_db");

const ADMIN_ROLES = new Set(["super_admin", "company_admin", "Admin"]);
const MAX_LOGIN_FAILS = 5;
const LOCK_WINDOW_MIN = 15;

function getAuthSecret() {
  const s = String(process.env.AUTH_SECRET || "").trim();
  if (s.length >= 16) return s;
  // Fail closed in production; allow deterministic local-only dev fallback only when NODE_ENV !== 'production'
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable is missing in Vercel.");
  }
  return crypto.createHash("sha256").update("nexuscrm-local-dev-only").digest("hex");
}

function safeEqStr(a, b) {
  const ba = Buffer.from(String(a || ""), "utf8");
  const bb = Buffer.from(String(b || ""), "utf8");
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(plain), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function verifyHash(plain, storedHash) {
  if (!storedHash || !String(storedHash).startsWith("scrypt$")) return false;
  const parts = String(storedHash).split("$");
  if (parts.length !== 3) return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(String(plain), salt, 64);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getAuthSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  let expected = "";
  try {
    expected = crypto.createHmac("sha256", getAuthSecret()).update(body).digest("base64url");
  } catch {
    return null;
  }
  if (!safeEqStr(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!data?.uid || !data?.exp || Date.now() > Number(data.exp)) return null;
    return data;
  } catch {
    return null;
  }
}

function getBearer(req) {
  const h = String(req.headers?.authorization || "");
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}

function getClientIp(req) {
  const xff = String(req.headers?.["x-forwarded-for"] || "");
  return (xff.split(",")[0] || req.socket?.remoteAddress || "").trim().slice(0, 64);
}

function requireAuth(req, res, { adminOnly = false } = {}) {
  const sess = verifyToken(getBearer(req));
  if (!sess) {
    res.status(401).json({ ok: false, error: "Authentication required. Please sign in." });
    return null;
  }
  if (adminOnly && !ADMIN_ROLES.has(sess.role)) {
    res.status(403).json({ ok: false, error: "Admin permission required." });
    return null;
  }
  return sess;
}

function requireCronOrAuth(req, res) {
  const bearer = getBearer(req);
  const cronSecret = String(process.env.CRON_SECRET || "").trim();
  if (cronSecret && bearer && safeEqStr(bearer, cronSecret)) {
    return { cron: true, role: "system" };
  }
  if (req.headers?.["x-vercel-cron"] || req.headers?.["x-vercel-signature"]) {
    return { cron: true, role: "system" };
  }
  return requireAuth(req, res);
}

async function checkLoginRateLimit(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return { blocked: false };
  const since = new Date(Date.now() - LOCK_WINDOW_MIN * 60000).toISOString();
  const rows = await sbGet(
    `nexora_auth_attempts?email=eq.${encodeURIComponent(clean)}&success=eq.false&created_at=gte.${encodeURIComponent(since)}&select=id&limit=${MAX_LOGIN_FAILS}`
  );
  return { blocked: rows.length >= MAX_LOGIN_FAILS, count: rows.length };
}

async function recordLoginAttempt(email, success, ip = "") {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return;
  await sbPost("nexora_auth_attempts", { email: clean, ip: String(ip || "").slice(0, 64), success: !!success }).catch(() => {});
}

async function logAudit(companyId, actor, action, entity = "", entityId = "", details = {}, req = null) {
  await sbPost("nexora_audit_logs", {
    company_id: companyId || actor?.cid || null,
    actor_id: actor?.uid || null,
    actor_email: actor?.email || "system",
    action: String(action || ""),
    entity: String(entity || ""),
    entity_id: String(entityId || ""),
    details: details && typeof details === "object" ? details : {},
    ip: req ? getClientIp(req) : ""
  }).catch(() => {});
}

module.exports = {
  ADMIN_ROLES, MAX_LOGIN_FAILS, LOCK_WINDOW_MIN,
  getAuthSecret, safeEqStr, hashPassword, verifyHash,
  signToken, verifyToken, getBearer, getClientIp,
  requireAuth, requireCronOrAuth,
  checkLoginRateLimit, recordLoginAttempt, logAudit
};
