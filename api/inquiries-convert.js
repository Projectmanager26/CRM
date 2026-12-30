const { sbGet, sbPost, sbPatch, normalizeContactKey } = require("./_db");
const { requireAuth } = require("./_auth");
const { triggerWorkflowsForEvent } = require("./trigger-workflow");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  const sess = requireAuth(req, res); if (!sess) return;
  try {
    const { companyId, inquiryId } = req.body || {};
    const cid = companyId || sess.cid;
    if (!cid || !inquiryId) return res.status(400).json({ ok: false, error: "companyId and inquiryId required." });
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

      await triggerWorkflowsForEvent({
        companyId,
        triggerType: "new_lead",
        productId: lead.product_id || null,
        sourceId: lead.source_id || null,
        campaignId: lead.campaign_id || null,
        leadId: lead.id,
        leadName: lead.name,
        dealValue: Number(lead.deal_value || 0)
      });
    }
    return res.status(200).json({ ok: true, lead });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
