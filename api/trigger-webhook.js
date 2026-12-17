/**
 * Vercel Serverless Function: /api/trigger-webhook
 * Reads n8n_webhook_url dynamically from Supabase DB (workspace_settings) and dispatches CRM events.
 */
const { fetchDbSettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { event, payload } = req.body || {};
    const dbSettings = await fetchDbSettings();
    const target = String(dbSettings?.n8n_webhook_url || "").trim();
    if (!target) return res.status(200).json({ ok: true, skipped: true });

    const r = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, timestamp: new Date().toISOString(), payload })
    });
    return res.status(200).json({ ok: r.ok, status: r.status });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
