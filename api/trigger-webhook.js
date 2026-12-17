const { fetchCompanySettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, event, payload } = req.body || {};
    const s = await fetchCompanySettings(companyId);
    const target = String(s?.n8n_webhook_url || "").trim();
    if (!target) return res.status(200).json({ ok: true, skipped: true });
    const r = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, companyId, timestamp: new Date().toISOString(), payload })
    });
    return res.status(200).json({ ok: r.ok, status: r.status });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
