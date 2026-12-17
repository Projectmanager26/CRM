const { fetchCompanySettings } = require("./_db");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, to, message } = req.body || {};
    const cleanTo = String(to || "").replace(/[^0-9]/g, "");
    if (!cleanTo) return res.status(400).json({ ok: false, error: "Valid phone number required." });
    const s = await fetchCompanySettings(companyId);
    const phoneId = String(s?.wp_phone_id || "").trim(), token = String(s?.wp_access_token || "").trim(), ver = String(s?.wp_api_version || "v26.0").trim();
    if (!phoneId || !token) return res.status(400).json({ ok: false, error: "WhatsApp keys not set in Settings -> WP, Gmail & AI Keys." });
    const r = await fetch(`https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(phoneId)}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: cleanTo, type: "text", text: { preview_url: true, body: String(message || "") } })
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ ok: false, error: data?.error?.message || "Meta API error" });
    return res.status(200).json({ ok: true, data });
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
