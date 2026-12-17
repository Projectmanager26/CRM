const { sbGet, sbPost, sbPatch } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, inquiryId, productId = null, dealValue = 0 } = req.body || {};
    if (!companyId || !inquiryId) return res.status(400).json({ ok: false, error: "companyId and inquiryId required." });

    const inq = (await sbGet(`nexora_inquiries?id=eq.${encodeURIComponent(inquiryId)}&limit=1`))[0];
    if (!inq) return res.status(404).json({ ok: false, error: "Inquiry not found." });

    const st = (await sbGet(`nexora_stages?company_id=eq.${encodeURIComponent(companyId)}&order=position.asc&limit=1`))[0];
    const lead = await sbPost("nexora_leads", {
      company_id: companyId,
      pipeline_id: st?.pipeline_id || null,
      stage_id: st?.id || null,
      product_id: productId || null,
      name: inq.contact_name || inq.phone || inq.email || "New Lead",
      phone: inq.phone || null,
      remote_jid: inq.remote_jid || null,
      email: inq.email || null,
      deal_value: Number(dealValue) || 0,
      source: inq.channel === "email" ? "Email Inquiry" : "WhatsApp Inquiry",
      assigned_type: "ai",
      assigned_name: "AI Agent",
      ai_mode: "hybrid",
      lead_score: 65
    });

    if (lead?.id) {
      await sbPatch(`nexora_messages?inquiry_id=eq.${encodeURIComponent(inquiryId)}`, { lead_id: lead.id });
      await sbPatch(`nexora_inquiries?id=eq.${encodeURIComponent(inquiryId)}`, {
        status: "converted", converted_lead_id: lead.id, updated_at: new Date().toISOString()
      });
      const wfs = await sbGet(`nexora_workflows?company_id=eq.${encodeURIComponent(companyId)}&trigger_type=eq.new_lead&active=eq.true`);
      for (const wf of wfs) {
        const run = await sbPost("nexora_workflow_runs", {
          company_id: companyId, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name,
          workflow_name: wf.name, current_step: 0, status: "waiting",
          next_run_at: new Date().toISOString(), logs: ["Converted from Inquiry"]
        });
        if (run?.id) await executeDueWorkflows({ runId: run.id, incomingRemoteJid: inq.remote_jid });
      }
    }
    return res.status(200).json({ ok: true, lead });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
