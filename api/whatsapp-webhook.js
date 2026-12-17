const { getSupabaseEnv, sbHeaders, fetchCompanySettings } = require("./_db");

module.exports = async function handler(req, res) {
  const companyId = req.query.company_id || null;
  const s = await fetchCompanySettings(companyId);
  const verifyToken = String(s?.wp_verify_token || "nexora_verify_123").trim();

  // Meta Webhook Verification (GET)
  if (req.method === "GET") {
    if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === verifyToken) {
      return res.status(200).send(req.query["hub.challenge"]);
    }
    return res.status(403).send("Verification failed");
  }

  // Incoming Message (POST) — Supports Meta Cloud API + Evolution API
  if (req.method === "POST") {
    try {
      let fromPhone = "";
      let textBody = "";
      let contactName = "";

      // Check Evolution API payload (messages.upsert)
      if (req.body?.event && req.body?.data?.key) {
        if (req.body.data.key.fromMe) return res.status(200).json({ ok: true, ignored: "fromMe" });
        const jid = String(req.body.data.key.remoteJid || "");
        if (jid.includes("@g.us")) return res.status(200).json({ ok: true, ignored: "group" });
        fromPhone = jid.replace(/@.*/, "").replace(/[^0-9]/g, "");
        const m = req.body.data.message || {};
        textBody = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || "[Media message]";
        contactName = req.body.data.pushName || `WhatsApp ${fromPhone}`;
      } else {
        // Meta Cloud API payload
        const change = req.body?.entry?.[0]?.changes?.[0]?.value;
        const msg = change?.messages?.[0];
        if (!msg) return res.status(200).json({ ok: true, ignored: true });
        fromPhone = msg.from;
        textBody = msg.text?.body || `[${msg.type}]`;
        contactName = change?.contacts?.[0]?.profile?.name || `WhatsApp ${fromPhone}`;
      }

      if (!fromPhone) return res.status(200).json({ ok: true, ignored: "no_phone" });

      const { supaUrl, supaKey } = getSupabaseEnv();
      const cid = s?.company_id || companyId;
      if (supaUrl && supaKey && cid) {
        let lead = (await (await fetch(`${supaUrl}/rest/v1/nexora_leads?company_id=eq.${cid}&phone=ilike.*${encodeURIComponent(fromPhone.slice(-10))}*&limit=1`, { headers: sbHeaders() })).json())?.[0] || null;
        if (!lead) {
          const st = (await (await fetch(`${supaUrl}/rest/v1/nexora_stages?company_id=eq.${cid}&order=position.asc&limit=1`, { headers: sbHeaders() })).json())?.[0];
          lead = (await (await fetch(`${supaUrl}/rest/v1/nexora_leads`, { method: "POST", headers: sbHeaders(), body: JSON.stringify({ company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null, name: contactName, phone: `+${fromPhone}`, source: "WhatsApp", assigned_type: "ai", assigned_name: "AI Agent" }) })).json())?.[0];
        }
        if (lead?.id) {
          await fetch(`${supaUrl}/rest/v1/nexora_messages`, { method: "POST", headers: sbHeaders(), body: JSON.stringify({ company_id: cid, lead_id: lead.id, channel: "whatsapp", direction: "inbound", recipient: `+${fromPhone}`, body: textBody, status: "received" }) });
          const wfs = await (await fetch(`${supaUrl}/rest/v1/nexora_workflows?company_id=eq.${cid}&trigger_type=eq.on_message&active=eq.true`, { headers: sbHeaders() })).json();
          for (const wf of (Array.isArray(wfs) ? wfs : [])) {
            await fetch(`${supaUrl}/rest/v1/nexora_workflow_runs`, { method: "POST", headers: sbHeaders(), body: JSON.stringify({ company_id: cid, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name, workflow_name: wf.name, current_step: 0, status: "waiting", next_run_at: new Date().toISOString(), logs: [`Incoming WhatsApp: "${textBody.slice(0, 60)}"`] }) });
          }
        }
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(200).json({ ok: false, error: err.message });
    }
  }
  return res.status(405).end();
};
