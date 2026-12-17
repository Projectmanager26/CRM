const { getSupabaseEnv, fetchCompanySettings } = require("./_db");

module.exports = async function handler(req, res) {
  const companyId = req.query.company_id || null;
  const s = await fetchCompanySettings(companyId);
  const verifyToken = String(s?.wp_verify_token || "nexora_verify_123").trim();

  if (req.method === "GET") {
    if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === verifyToken) {
      return res.status(200).send(req.query["hub.challenge"]);
    }
    return res.status(403).send("Verification failed");
  }

  if (req.method === "POST") {
    try {
      const change = req.body?.entry?.[0]?.changes?.[0]?.value;
      const msg = change?.messages?.[0];
      if (!msg) return res.status(200).json({ ok: true, ignored: true });

      const fromPhone = msg.from;
      const textBody = msg.text?.body || `[${msg.type}]`;
      const contactName = change?.contacts?.[0]?.profile?.name || `WhatsApp ${fromPhone}`;
      const { supaUrl, supaKey } = getSupabaseEnv();
      const targetCompany = s?.company_id || companyId;

      if (supaUrl && supaKey && targetCompany) {
        const headers = { apikey: supaKey, Authorization: `Bearer ${supaKey}`, "Content-Type": "application/json", Prefer: "return=representation" };
        const last10 = fromPhone.slice(-10);
        const search = await fetch(`${supaUrl}/rest/v1/nexora_leads?company_id=eq.${targetCompany}&phone=ilike.*${encodeURIComponent(last10)}*&limit=1`, { headers });
        const found = await search.json();
        let lead = Array.isArray(found) && found[0] ? found[0] : null;

        if (!lead) {
          const stRes = await fetch(`${supaUrl}/rest/v1/nexora_stages?company_id=eq.${targetCompany}&order=position.asc&limit=1`, { headers });
          const stages = await stRes.json();
          const st = Array.isArray(stages) && stages[0] ? stages[0] : null;
          const createRes = await fetch(`${supaUrl}/rest/v1/nexora_leads`, {
            method: "POST", headers,
            body: JSON.stringify({
              company_id: targetCompany, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
              name: contactName, phone: `+${fromPhone}`, source: "WhatsApp", assigned_type: "ai", assigned_name: "AI Agent", ai_mode: "hybrid"
            })
          });
          const created = await createRes.json();
          lead = Array.isArray(created) ? created[0] : created;
        }

        if (lead?.id) {
          await fetch(`${supaUrl}/rest/v1/nexora_messages`, {
            method: "POST", headers,
            body: JSON.stringify({ company_id: targetCompany, lead_id: lead.id, channel: "whatsapp", direction: "inbound", recipient: `+${fromPhone}`, body: textBody, status: "received" })
          });
        }

        if (s?.n8n_webhook_url) {
          fetch(s.n8n_webhook_url, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: "whatsapp_inbound", company_id: targetCompany, lead, fromPhone, textBody })
          }).catch(() => {});
        }
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(200).json({ ok: false, error: err.message });
    }
  }
  return res.status(405).end();
};
