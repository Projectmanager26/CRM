const { sbGet, sbPost, sbPatch, normalizeContactKey } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, inquiryId } = req.body || {};
    if (!companyId || !inquiryId) return res.status(400).json({ ok: false, error: "companyId and inquiryId required." });
    const inq = (await sbGet(`nexora_inquiries?id=eq.${encodeURIComponent(inquiryId)}&limit=1`))[0];
    if (!inq) return res.status(404).json({ ok: false, error: "Inquiry not found." });

    const st = (await sbGet(`nexora_stages?company_id=eq.${encodeURIComponent(companyId)}&order=position.asc&limit=1`))[0];
    const waSrc = (await sbGet(`nexora_sources?company_id=eq.${encodeURIComponent(companyId)}&utm_value=eq.whatsapp&limit=1`))[0];

    const lead = await sbPost("nexora_leads", {
      company_id: companyId, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
      name: inq.contact_name || inq.phone || "New Lead", phone: inq.phone || null,
      email: inq.email || null, source: waSrc?.name || "WhatsApp", source_id: waSrc?.id || null,
      assigned_type: "ai", assigned_name: "AI Agent", ai_mode: "hybrid",
      last_inbound_wa_at: inq.updated_at || new Date().toISOString()
    });

    if (lead?.id) {
      await sbPatch(`nexora_messages?inquiry_id=eq.${encodeURIComponent(inquiryId)}`, { lead_id: lead.id });
      await sbPatch(`nexora_inquiries?id=eq.${encodeURIComponent(inquiryId)}`, { status: "converted", converted_lead_id: lead.id, updated_at: new Date().toISOString() });

      // Carry over isolated WhatsApp AI Memory seamlessly to the newly converted lead
      const phKey = normalizeContactKey("whatsapp", inq.phone);
      if (phKey) {
        await sbPatch(
          `nexora_ai_memories?company_id=eq.${encodeURIComponent(companyId)}&channel=eq.whatsapp&contact_key=eq.${encodeURIComponent(phKey)}`,
          { lead_id: lead.id }
        );
      }

      const wfs = await sbGet(`nexora_workflows?company_id=eq.${encodeURIComponent(companyId)}&trigger_type=eq.new_lead&active=eq.true`);
      for (const wf of wfs) {
        const run = await sbPost("nexora_workflow_runs", { company_id: companyId, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name, workflow_name: wf.name, current_step: 0, status: "waiting", next_run_at: new Date().toISOString(), logs: ["Converted from WABA Inquiry"] });
        if (run?.id) await executeDueWorkflows({ runId: run.id });
      }
    }
    return res.status(200).json({ ok: true, lead });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
