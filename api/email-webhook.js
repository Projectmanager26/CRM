const { sbGet, sbPost, fetchChannelById, createNotification } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const channelId = req.query.channel_id || req.body?.channel_id || null;
    const ch = channelId ? await fetchChannelById(channelId) : null;
    const cid = ch?.company_id || req.query.company_id || req.body?.company_id || null;
    const fromEmail = String(req.body?.from || req.body?.email || "").trim().toLowerCase();
    const fromName = String(req.body?.name || fromEmail.split("@")[0] || "Email Lead").trim();
    const subject = String(req.body?.subject || "(No Subject)").trim();
    const textBody = String(req.body?.body || req.body?.text || "").trim();
    const extId = String(req.body?.message_id || "").trim();
    if (!cid || !fromEmail || !textBody) return res.status(400).json({ ok: false, error: "company_id (or channel_id), from, and body are required." });

    await sbPost("nexora_webhook_logs", {
      company_id: cid, source: "email", event_type: "email.inbound", status: "ok",
      payload: { from: fromEmail, subject, preview: textBody.slice(0, 120) }
    });

    let lead = (await sbGet(`nexora_leads?company_id=eq.${cid}&email=ilike.${encodeURIComponent(fromEmail)}&limit=1`))[0] || null;
    if (!lead) {
      const st = (await sbGet(`nexora_stages?company_id=eq.${cid}&order=position.asc&limit=1`))[0];
      lead = await sbPost("nexora_leads", {
        company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
        name: fromName, email: fromEmail, source: `Email (${ch?.label || "Webhook"})`,
        assigned_type: "ai", assigned_name: "AI Agent", lead_score: 55
      });
    }
    if (lead?.id) {
      await sbPost("nexora_messages", {
        company_id: cid, lead_id: lead.id, channel: "email",
        channel_id: ch?.id || null, channel_label: ch?.label || "Email",
        direction: "inbound", recipient: fromEmail, subject, thread_id: subject.replace(/^re:\s*/i, "").toLowerCase(),
        body: textBody, status: "received", external_id: extId
      });
      await createNotification(cid, { icon: "fa-envelope", color: "#ea4335", text: `<b>${fromName}</b> (${ch?.label || "Email"}): ${subject}` });
      const wfs = await sbGet(`nexora_workflows?company_id=eq.${cid}&trigger_type=eq.on_message&active=eq.true`);
      for (const wf of wfs) {
        const run = await sbPost("nexora_workflow_runs", {
          company_id: cid, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name,
          workflow_name: wf.name, current_step: 0, status: "waiting",
          next_run_at: new Date().toISOString(), logs: [`Incoming Email: "${subject.slice(0, 60)}"`]
        });
        if (run?.id) await executeDueWorkflows({ runId: run.id, incomingChannelId: ch?.id || null, incomingText: `${subject}: ${textBody}` });
      }
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
