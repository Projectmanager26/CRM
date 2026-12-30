const crypto = require("crypto");
const { getSupabaseEnv, sbGet, sbPost, sbPatch } = require("./_db");

const ADMIN_ROLES = new Set(["super_admin", "company_admin", "Admin"]);
const TOKEN_TTL_MS = 7 * 24 * 3600 * 1000;

function getAuthSecret() {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim()) {
    return process.env.AUTH_SECRET.trim();
  }
  const { supaKey } = getSupabaseEnv();
  return crypto.createHash("sha256").update(`nexuscrm_auth_v10:${supaKey || "local-demo"}`).digest("hex");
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

function safeEqStr(a, b) {
  const ba = Buffer.from(String(a || ""), "utf8");
  const bb = Buffer.from(String(b || ""), "utf8");
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function verifyUserPassword(userRow, plain) {
  if (userRow?.password_hash && String(userRow.password_hash).startsWith("scrypt$")) {
    return { ok: verifyHash(plain, userRow.password_hash), needsUpgrade: false };
  }
  // One-time seamless migration for legacy plaintext rows
  if (userRow?.password && safeEqStr(plain, userRow.password)) {
    return { ok: true, needsUpgrade: true };
  }
  return { ok: false, needsUpgrade: false };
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
  const expected = crypto.createHmac("sha256", getAuthSecret()).update(body).digest("base64url");
  if (!safeEqStr(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!data?.uid || !data?.exp || Date.now() > Number(data.exp)) return null;
    return data;
  } catch {
    return null;
  }
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    company_id: u.company_id || null,
    name: u.name || "",
    email: u.email || "",
    role: u.role || "employee",
    department: u.department || "Sales",
    designation: u.designation || "",
    active: u.active !== false,
    isAdmin: ADMIN_ROLES.has(u.role)
  };
}

function getBearer(req) {
  const h = String(req.headers?.authorization || "");
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  const { action } = req.body || {};

  try {
    const { supaUrl, supaKey } = getSupabaseEnv();
    if (!supaUrl || !supaKey) {
      return res.status(200).json({ ok: false, demoMode: true, error: "Supabase not configured (Demo Mode)." });
    }

    if (action === "status") {
      const users = await sbGet("nexora_users?select=id,password_hash,password&limit=50");
      return res.status(200).json({
        ok: true,
        hasUsers: users.length > 0,
        needsSetup: users.length === 0
      });
    }

    if (action === "login") {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      if (!email || !password) return res.status(400).json({ ok: false, error: "Email and password are required." });

      const rows = await sbGet(`nexora_users?email=ilike.${encodeURIComponent(email)}&limit=1`);
      const u = rows[0];
      if (!u) return res.status(401).json({ ok: false, error: "Invalid email or password." });
      if (u.active === false) return res.status(403).json({ ok: false, error: "Account is deactivated. Contact an Admin." });

      const check = verifyUserPassword(u, password);
      if (!check.ok) return res.status(401).json({ ok: false, error: "Invalid email or password." });

      const nowIso = new Date().toISOString();
      const patch = { last_login_at: nowIso };
      if (check.needsUpgrade) {
        patch.password_hash = hashPassword(password);
        patch.password = "";
        patch.password_updated_at = nowIso;
      }
      await sbPatch(`nexora_users?id=eq.${encodeURIComponent(u.id)}`, patch);

      // Resolve default workspace for super_admin with null company_id
      let cid = u.company_id || null;
      if (!cid) {
        const comps = await sbGet("nexora_companies?select=id&order=created_at.asc&limit=1");
        cid = comps[0]?.id || null;
      }
      const userObj = publicUser({ ...u, company_id: cid });
      const token = signToken({
        uid: userObj.id, cid: userObj.company_id, email: userObj.email,
        name: userObj.name, role: userObj.role, isAdmin: userObj.isAdmin,
        exp: Date.now() + TOKEN_TTL_MS
      });
      return res.status(200).json({ ok: true, token, user: userObj, upgradedToHash: check.needsUpgrade });
    }

    if (action === "me") {
      const sess = verifyToken(getBearer(req));
      if (!sess) return res.status(401).json({ ok: false, error: "Session expired." });
      const rows = await sbGet(`nexora_users?id=eq.${encodeURIComponent(sess.uid)}&limit=1`);
      const u = rows[0];
      if (!u || u.active === false) return res.status(401).json({ ok: false, error: "Account unavailable." });
      let cid = u.company_id || sess.cid || null;
      if (!cid) {
        const comps = await sbGet("nexora_companies?select=id&order=created_at.asc&limit=1");
        cid = comps[0]?.id || null;
      }
      return res.status(200).json({ ok: true, user: publicUser({ ...u, company_id: cid }) });
    }

    if (action === "setup_admin") {
      const existing = await sbGet("nexora_users?select=id&limit=1");
      if (existing.length > 0) return res.status(403).json({ ok: false, error: "Workspace already has users. Please sign in." });
      const name = String(req.body?.name || "").trim();
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      if (!name || !email || password.length < 6) {
        return res.status(400).json({ ok: false, error: "Name, email, and password (min 6 chars) are required." });
      }
      let comp = (await sbGet("nexora_companies?select=id&order=created_at.asc&limit=1"))[0];
      if (!comp) comp = await sbPost("nexora_companies", { name: "NexusCRM Workspace", industry: "Universal", plan: "Pro" });
      const nowIso = new Date().toISOString();
      const created = await sbPost("nexora_users", {
        company_id: comp?.id || null, name, email, role: "company_admin", department: "Management",
        password: "", password_hash: hashPassword(password), password_updated_at: nowIso, last_login_at: nowIso, active: true
      });
      if (!created?.id) return res.status(500).json({ ok: false, error: "Could not create admin user." });
      const userObj = publicUser(created);
      const token = signToken({
        uid: userObj.id, cid: userObj.company_id, email: userObj.email,
        name: userObj.name, role: userObj.role, isAdmin: true,
        exp: Date.now() + TOKEN_TTL_MS
      });
      return res.status(200).json({ ok: true, token, user: userObj });
    }

    if (action === "change_password") {
      const sess = verifyToken(getBearer(req));
      if (!sess) return res.status(401).json({ ok: false, error: "Please sign in first." });
      const currentPassword = String(req.body?.currentPassword || "");
      const newPassword = String(req.body?.newPassword || "");
      if (!currentPassword || newPassword.length < 6) {
        return res.status(400).json({ ok: false, error: "Current password and new password (min 6 chars) are required." });
      }
      const u = (await sbGet(`nexora_users?id=eq.${encodeURIComponent(sess.uid)}&limit=1`))[0];
      if (!u) return res.status(404).json({ ok: false, error: "User not found." });
      const check = verifyUserPassword(u, currentPassword);
      if (!check.ok) return res.status(401).json({ ok: false, error: "Current password is incorrect." });
      const ok = await sbPatch(`nexora_users?id=eq.${encodeURIComponent(u.id)}`, {
        password_hash: hashPassword(newPassword),
        password: "",
        password_updated_at: new Date().toISOString()
      });
      if (!ok) return res.status(500).json({ ok: false, error: "Failed to update password." });
      return res.status(200).json({ ok: true });
    }

    if (action === "admin_create_user") {
      const sess = verifyToken(getBearer(req));
      if (!sess) return res.status(401).json({ ok: false, error: "Please sign in first." });
      if (!ADMIN_ROLES.has(sess.role)) return res.status(403).json({ ok: false, error: "Only Admins can create users." });

      const name = String(req.body?.name || "").trim();
      const email = String(req.body?.email || "").trim().toLowerCase();
      const role = String(req.body?.role || "Sales Rep").trim();
      const department = String(req.body?.department || "Sales").trim();
      const password = String(req.body?.password || "");
      const companyId = req.body?.companyId || sess.cid || null;
      if (!name || !email || password.length < 6) {
        return res.status(400).json({ ok: false, error: "Name, email, and initial password (min 6 chars) are required." });
      }
      const dup = await sbGet(`nexora_users?email=ilike.${encodeURIComponent(email)}&limit=1`);
      if (dup.length) return res.status(409).json({ ok: false, error: "A user with this email already exists." });

      const created = await sbPost("nexora_users", {
        company_id: companyId, name, email, role, department,
        password: "", password_hash: hashPassword(password),
        password_updated_at: new Date().toISOString(), active: true
      });
      if (!created?.id) return res.status(500).json({ ok: false, error: "Failed to create user (check Supabase logs)." });
      return res.status(200).json({ ok: true, user: publicUser(created) });
    }

    if (action === "admin_reset_password") {
      const sess = verifyToken(getBearer(req));
      if (!sess) return res.status(401).json({ ok: false, error: "Please sign in first." });
      if (!ADMIN_ROLES.has(sess.role)) return res.status(403).json({ ok: false, error: "Only Admins can reset user passwords." });

      const userId = String(req.body?.userId || "").trim();
      const newPassword = String(req.body?.newPassword || "");
      if (!userId || newPassword.length < 6) {
        return res.status(400).json({ ok: false, error: "User ID and new password (min 6 chars) are required." });
      }
      const target = (await sbGet(`nexora_users?id=eq.${encodeURIComponent(userId)}&limit=1`))[0];
      if (!target) return res.status(404).json({ ok: false, error: "User not found." });
      if (sess.role !== "super_admin" && target.company_id && sess.cid && target.company_id !== sess.cid) {
        return res.status(403).json({ ok: false, error: "Cannot reset password for another workspace." });
      }
      const ok = await sbPatch(`nexora_users?id=eq.${encodeURIComponent(userId)}`, {
        password_hash: hashPassword(newPassword),
        password: "",
        password_updated_at: new Date().toISOString()
      });
      if (!ok) return res.status(500).json({ ok: false, error: "Failed to reset password." });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: "Unknown auth action." });
  } catch (err) {
    console.error("[api/auth]", err);
    return res.status(500).json({ ok: false, error: err.message });
  }
};
module.exports.hashPassword = hashPassword;
module.exports.verifyHash = verifyHash;
module.exports.signToken = signToken;
module.exports.verifyToken = verifyToken;
