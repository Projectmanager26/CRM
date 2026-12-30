const { getSupabaseEnv, sbGet, sbPost, sbPatch } = require("./_db");
const {
  ADMIN_ROLES, LOCK_WINDOW_MIN,
  safeEqStr, hashPassword, verifyHash, signToken, verifyToken,
  getBearer, getClientIp, checkLoginRateLimit, recordLoginAttempt, logAudit
} = require("./_auth");

const TOKEN_TTL_MS = 7 * 24 * 3600 * 1000;

function verifyUserPassword(userRow, plain) {
  if (userRow?.password_hash && String(userRow.password_hash).startsWith("scrypt$")) {
    return { ok: verifyHash(plain, userRow.password_hash), needsUpgrade: false };
  }
  if (userRow?.password && safeEqStr(plain, userRow.password)) {
    return { ok: true, needsUpgrade: true };
  }
  return { ok: false, needsUpgrade: false };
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

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  const { action } = req.body || {};

  try {
    const { supaUrl, supaKey } = getSupabaseEnv();
    if (!supaUrl || !supaKey) {
      return res.status(200).json({ ok: false, demoMode: true, error: "Supabase not configured (Demo Mode)." });
    }

    if (action === "status") {
      const users = await sbGet("nexora_users?select=id&limit=1");
      return res.status(200).json({ ok: true, hasUsers: users.length > 0, needsSetup: users.length === 0 });
    }

    if (action === "login") {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      const ip = getClientIp(req);
      if (!email || !password) return res.status(400).json({ ok: false, error: "Email and password are required." });

      const rl = await checkLoginRateLimit(email);
      if (rl.blocked) {
        return res.status(429).json({ ok: false, error: `Too many failed attempts. Try again in ${LOCK_WINDOW_MIN} minutes.` });
      }

      const rows = await sbGet(`nexora_users?email=ilike.${encodeURIComponent(email)}&limit=1`);
      const u = rows[0];
      if (!u) {
        await recordLoginAttempt(email, false, ip);
        return res.status(401).json({ ok: false, error: "Invalid email or password." });
      }
      if (u.active === false) {
        return res.status(403).json({ ok: false, error: "Account is deactivated. Contact an Admin." });
      }

      const check = verifyUserPassword(u, password);
      if (!check.ok) {
        await recordLoginAttempt(email, false, ip);
        return res.status(401).json({ ok: false, error: "Invalid email or password." });
      }

      const nowIso = new Date().toISOString();
      const patch = { last_login_at: nowIso };
      if (check.needsUpgrade) {
        patch.password_hash = hashPassword(password);
        patch.password = "";
        patch.password_updated_at = nowIso;
      }
      await sbPatch(`nexora_users?id=eq.${encodeURIComponent(u.id)}`, patch);
      await recordLoginAttempt(email, true, ip);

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
      await logAudit(cid, { uid: userObj.id, email: userObj.email }, "login", "user", userObj.id, { upgradedToHash: check.needsUpgrade }, req);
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
      if (!name || !email || password.length < 8) {
        return res.status(400).json({ ok: false, error: "Name, email, and password (min 8 chars) are required." });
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
      await logAudit(userObj.company_id, { uid: userObj.id, email: userObj.email }, "setup_admin", "user", userObj.id, {}, req);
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
        password_hash: hashPassword(newPassword), password: "", password_updated_at: new Date().toISOString()
      });
      if (!ok) return res.status(500).json({ ok: false, error: "Failed to update password." });
      await logAudit(u.company_id, sess, "change_password", "user", u.id, {}, req);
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
      if (!created?.id) return res.status(500).json({ ok: false, error: "Failed to create user." });
      await logAudit(companyId, sess, "admin_create_user", "user", created.id, { email, role }, req);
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
        password_hash: hashPassword(newPassword), password: "", password_updated_at: new Date().toISOString()
      });
      if (!ok) return res.status(500).json({ ok: false, error: "Failed to reset password." });
      await logAudit(target.company_id, sess, "admin_reset_password", "user", target.id, { targetEmail: target.email }, req);
      return res.status(200).json({ ok: true });
    }

    if (action === "audit_logs") {
      const sess = verifyToken(getBearer(req));
      if (!sess) return res.status(401).json({ ok: false, error: "Please sign in first." });
      if (!ADMIN_ROLES.has(sess.role)) return res.status(403).json({ ok: false, error: "Admin permission required." });
      const cid = req.body?.companyId || sess.cid;
      const rows = await sbGet(`nexora_audit_logs?company_id=eq.${encodeURIComponent(cid)}&order=created_at.desc&limit=100`);
      return res.status(200).json({ ok: true, logs: rows });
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
