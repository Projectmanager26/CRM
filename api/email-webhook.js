const { sbGet, sbPost, createNotification, isBlockedContact } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const cid = req.query.company_id || req.body?.company_id || null;
    const fromEmail = String(req.body?.from || req.body?.email || "").trim().toLowerCase();
    const fromName = String(req.body?.name || fromEmail.split("@")[0] || "Email Lead").trim();
    const subject = String(req.body?.subject || "(No Subject)").trim();
    const textBody = String(req.body?.body || req.body?.text || "").trim();
    if (!cid || !fromEmail || !textBody) return res.status(400).json({ ok: false, error: "company_id, from, and body required." });
    if (await isBlockedContact(cid, "email", fromEmail)) return res.status(200).json({ ok: true, blocked: true });

    let lead = (await sbGet(`nexora_leads?company_id=eq.${cid}&email=ilike.${encodeURIComponent(fromEmail)}&limit=1`))[0] || null;
    if (!lead) {
      const st = (await sbGet(`nexora_stages?company_id=eq.${cid}&order=position.asc&limit=1`))[0];
      lead = await sbPost("nexora_leads", { company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null, name: fromName, email: fromEmail, source: "Email", assigned_type: "ai", assigned_name: "AI Agent" });
    }
    if (lead?.id) {
      await sbPost("nexora_messages", { company_id: cid, lead_id: lead.id, channel: "email", channel_label: "Email", direction: "inbound", recipient: fromEmail, subject, body: textBody, status: "received" });
      await createNotification(cid, { icon: "fa-envelope", color: "#ea4335", text: `<b>${fromName}</b>: ${subject}` });
      const allWfs = await sbGet(`nexora_workflows?company_id=eq.${cid}&active=eq.true`);
      const wfs = allWfs.filter((w) => ["on_message", "inbound_msg", "email_received"].includes(w.trigger_type));
      for (const wf of wfs) {
        const run = await sbPost("nexora_workflow_runs", { company_id: cid, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name, workflow_name: wf.name, current_step: 0, status: "waiting", next_run_at: new Date().toISOString(), logs: [`Email: ${subject}`] });
        if (run?.id) await executeDueWorkflows({ runId: run.id, incomingText: `${subject}: ${textBody}` });
      }
    }
    return res.status(200).json({ ok: true });
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
