/**
 * Vercel Serverless Function: /api/trigger-webhook
 * Forwards CRM events (new_lead, stage_change, ticket_created) to n8n or any external webhook cleanly.
 */
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { webhookUrl, event, payload } = req.body || {};
    const target = (webhookUrl || process.env.N8N_WEBHOOK_URL || "").trim();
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
