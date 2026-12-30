const { sbGet, sbPost, createNotification, isBlockedContact, lookupSourceByUtmOrName, escapeHtml } = require("./_db");
const { safeEqStr } = require("./_auth");
const { triggerWorkflowsForEvent } = require("./trigger-workflow");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    if (process.env.EMAIL_WEBHOOK_SECRET) {
      const provided = String(req.headers?.["x-webhook-secret"] || req.query?.secret || "");
      if (!safeEqStr(provided, process.env.EMAIL_WEBHOOK_SECRET)) {
        return res.status(403).json({ ok: false, error: "Invalid webhook secret." });
      }
    }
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
      const emSrc = await lookupSourceByUtmOrName(cid, "email");
      lead = await sbPost("nexora_leads", {
        company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
        name: fromName, email: fromEmail, source: emSrc?.name || "Email", source_id: emSrc?.id || null,
        assigned_type: "ai", assigned_name: "AI Agent"
      });
    }
    if (lead?.id) {
      await sbPost("nexora_messages", { company_id: cid, lead_id: lead.id, channel: "email", channel_label: "Email", direction: "inbound", recipient: fromEmail, subject, body: textBody, status: "received" });
      await createNotification(cid, { icon: "fa-envelope", color: "#ea4335", text: `<b>${escapeHtml(fromName)}</b>: ${escapeHtml(subject)}` });
      await triggerWorkflowsForEvent({
        companyId: cid,
        triggerType: "email_received",
        productId: lead.product_id || null,
        sourceId: lead.source_id || null,
        campaignId: lead.campaign_id || null,
        leadId: lead.id,
        leadName: lead.name,
        incomingText: `${subject}: ${textBody}`
      });
    }
    return res.status(200).json({ ok: true });
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
