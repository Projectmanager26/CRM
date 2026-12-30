const { resolveWabaConfig } = require("./_db");
const { requireAuth } = require("./_auth");

module.exports = async function handler(req, res) {
  const sess = requireAuth(req, res, { adminOnly: true }); if (!sess) return;
  try {
    const companyId = req.query.company_id || req.body?.companyId || sess.cid || null;
    const cfg = await resolveWabaConfig(companyId);
    if (cfg?._error) return res.status(500).json({ ok: false, error: cfg._error });
    if (!cfg || !cfg.phone_id || !cfg.access_token) {
      return res.status(400).json({ ok: false, error: "Phone Number ID or Access Token is empty in nexora_settings." });
    }
    const r = await fetch(`https://graph.facebook.com/${encodeURIComponent(cfg.api_version)}/${encodeURIComponent(cfg.phone_id)}?fields=display_phone_number,verified_name`, {
      headers: { Authorization: `Bearer ${cfg.access_token}` }
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status).json({ ok: false, error: data?.error?.message || "Meta rejected token or Phone ID", details: data });
    return res.status(200).json({
      ok: true,
      phone_id: cfg.phone_id,
      api_version: cfg.api_version,
      display_phone_number: data.display_phone_number || "",
      verified_name: data.verified_name || ""
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
