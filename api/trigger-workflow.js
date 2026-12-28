const { sbGet, sbPost } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const {
      companyId, triggerType, productId = null, formId = null, sourceId = null, campaignId = null,
      formData = {}, leadId, leadName = "Lead", stageName = "", stageType = "", incomingText = ""
    } = req.body || {};
    if (!companyId || !triggerType) return res.status(400).json({ ok: false, error: "companyId and triggerType required." });

    const matchTypes = new Set([triggerType]);
    if (["on_message", "inbound_msg", "whatsapp_reply", "email_received"].includes(triggerType)) {
      matchTypes.add("on_message");
      matchTypes.add("inbound_msg");
    }
    if (triggerType === "new_lead" && sourceId) matchTypes.add("source_assigned");
    if (triggerType === "new_lead" && campaignId) matchTypes.add("campaign_matched");
    if (triggerType === "stage_change" && stageType === "won") matchTypes.add("deal_won");
    if (triggerType === "stage_change" && stageType === "lost") matchTypes.add("deal_lost");

    const wfs = await sbGet(`nexora_workflows?company_id=eq.${encodeURIComponent(companyId)}&active=eq.true`);
    let triggered = 0;
    for (const wf of wfs) {
      if (!matchTypes.has(wf.trigger_type)) continue;
      if (productId && wf.product_id && wf.product_id !== productId) continue;
      if (wf.trigger_type === "form_submitted" && wf.trigger_config?.formId && formId && wf.trigger_config.formId !== formId) continue;
      if (wf.trigger_type === "source_assigned" && wf.trigger_config?.sourceId && wf.trigger_config.sourceId !== sourceId) continue;
      if (wf.trigger_type === "campaign_matched" && wf.trigger_config?.campaignId && wf.trigger_config.campaignId !== campaignId) continue;
      if (wf.trigger_type === "stage_change" && wf.trigger_config?.stage_name) {
        if (String(stageName || "").toLowerCase() !== String(wf.trigger_config.stage_name).toLowerCase()) continue;
      }
      const run = await sbPost("nexora_workflow_runs", {
        company_id: companyId, workflow_id: wf.id, lead_id: leadId || null,
        lead_name: leadName, workflow_name: wf.name, current_step: 0,
        status: "waiting", next_run_at: new Date().toISOString(),
        logs: [`Triggered by ${triggerType}`]
      });
      if (run?.id) {
        await executeDueWorkflows({ runId: run.id, incomingText, formData });
        triggered++;
      }
    }
    return res.status(200).json({ ok: true, triggered });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
