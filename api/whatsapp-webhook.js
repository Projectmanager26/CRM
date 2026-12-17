const { getSupabaseEnv, sbHeaders, fetchCompanySettings } = require("./_db");
module.exports = async function handler(req, res) {
  const companyId = req.query.company_id || null;
  const s = await fetchCompanySettings(companyId);
  const verifyToken = String(s?.wp_verify_token || "nexora_verify_123").trim();
  if (req.method === "GET") {
    if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === verifyToken) return res.status(200).send(req.query["hub.challenge"]);
    return res.status(403).send("Verification failed");
  }
  if (req.method === "POST") {
    try {
      const change = req.body?.entry?.[0]?.changes?.[0]?.value;
      const msg = change?.messages?.[0];
      if (!msg) return res.status(200).json({ ok: true, ignored: true });
      const fromPhone = msg.from, textBody = msg.text?.body || `[${msg.type}]`, contactName = change?.contacts?.[0]?.profile?.name || `WhatsApp ${fromPhone}`;
      const { supaUrl, supaKey } = getSupabaseEnv();
      const cid = s?.company_id || companyId;
      if (supaUrl && supaKey && cid) {
        const search = await fetch(`${supaUrl}/rest/v1/nexora_leads?company_id=eq.${cid}&phone=ilike.*${encodeURIComponent(fromPhone.slice(-10))}*&limit=1`, { headers: sbHeaders() });
        let lead = (await search.json())?.[0] || null;
        if (!lead) {
          const st = (await (await fetch(`${supaUrl}/rest/v1/nexora_stages?company_id=eq.${cid}&order=position.asc&limit=1`, { headers: sbHeaders() })).json())?.[0];
          const cr = await fetch(`${supaUrl}/rest/v1/nexora_leads`, { method: "POST", headers: sbHeaders(), body: JSON.stringify({ company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null, name: contactName, phone: `+${fromPhone}`, source: "WhatsApp", assigned_type: "ai", assigned_name: "AI Agent" }) });
          lead = (await cr.json())?.[0];
        }
        if (lead?.id) {
          await fetch(`${supaUrl}/rest/v1/nexora_messages`, { method: "POST", headers: sbHeaders(), body: JSON.stringify({ company_id: cid, lead_id: lead.id, channel: "whatsapp", direction: "inbound", recipient: `+${fromPhone}`, body: textBody, status: "received" }) });
          // Queue any active "on_message" workflows automatically!
          const wfs = await (await fetch(`${supaUrl}/rest/v1/nexora_workflows?company_id=eq.${cid}&trigger_type=eq.on_message&active=eq.true`, { headers: sbHeaders() })).json();
          for (const wf of (Array.isArray(wfs) ? wfs : [])) {
            await fetch(`${supaUrl}/rest/v1/nexora_workflow_runs`, { method: "POST", headers: sbHeaders(), body: JSON.stringify({ company_id: cid, workflow_id: wf.id, lead_id: lead.id, current_step: 0, status: "waiting", next_run_at: new Date().toISOString(), logs: [`Triggered by incoming WhatsApp: "${textBody.slice(0, 60)}"`] }) });
          }
        }
      }
      return res.status(200).json({ ok: true });
    } catch (err) { return res.status(200).json({ ok: false, error: err.message }); }
  }
  return res.status(405).end();
};
