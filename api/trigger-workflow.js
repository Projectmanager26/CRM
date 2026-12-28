const { sbGet, sbPost } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

function triggerMatchesEvent(trig, evt) {
  const { triggerType, formId, sourceId, campaignId, stageName, stageType } = evt;
  const tType = trig.type || "";
  const cfg = trig.config || {};

  // Match aliases
  const msgTypes = ["on_message", "inbound_msg", "whatsapp_reply", "email_received"];
  const eventTypes = new Set([triggerType]);
  if (msgTypes.includes(triggerType)) { eventTypes.add("on_message"); eventTypes.add("inbound_msg"); }
  if (triggerType === "new_lead" && sourceId) eventTypes.add("source_assigned");
  if (triggerType === "new_lead" && campaignId) eventTypes.add("campaign_matched");
  if (triggerType === "stage_change" && stageType === "won") eventTypes.add("deal_won");
  if (triggerType === "stage_change" && stageType === "lost") eventTypes.add("deal_lost");

  if (!eventTypes.has(tType)) return false;

  if (tType === "form_submitted" && cfg.formId && formId && cfg.formId !== formId) return false;
  if (tType === "source_assigned" && cfg.sourceId && sourceId && cfg.sourceId !== sourceId) return false;
  if (tType === "campaign_matched" && cfg.campaignId && campaignId && cfg.campaignId !== campaignId) return false;
  const wantStage = cfg.stageName || cfg.stage_name || "";
  if (tType === "stage_change" && wantStage) {
    if (String(stageName || "").trim().toLowerCase() !== String(wantStage).trim().toLowerCase()) return false;
  }
  return true;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const {
      companyId, triggerType, productId = null, formId = null, sourceId = null, campaignId = null,
      formData = {}, leadId, leadName = "Lead", stageName = "", stageType = "", incomingText = ""
    } = req.body || {};
    if (!companyId || !triggerType) return res.status(400).json({ ok: false, error: "companyId and triggerType required." });

    const evt = { triggerType, productId, formId, sourceId, campaignId, stageName, stageType };
    const wfs = await sbGet(`nexora_workflows?company_id=eq.${encodeURIComponent(companyId)}&active=eq.true`);
    let triggered = 0;
    const runIds = [];

    for (const wf of wfs) {
      if (productId && wf.product_id && wf.product_id !== productId) continue;

      // Support MULTIPLE triggers stored in trigger_config.triggers (fallback to legacy single trigger_type + steps)
      const triggers = (Array.isArray(wf.trigger_config?.triggers) && wf.trigger_config.triggers.length)
        ? wf.trigger_config.triggers
        : [{ nodeId: "legacy", type: wf.trigger_type, config: wf.trigger_config || {}, steps: Array.isArray(wf.steps) ? wf.steps : [] }];

      for (const trig of triggers) {
        if (!triggerMatchesEvent(trig, evt)) continue;
        const branchSteps = Array.isArray(trig.steps) ? trig.steps : (Array.isArray(wf.steps) ? wf.steps : []);
        const run = await sbPost("nexora_workflow_runs", {
          company_id: companyId,
          workflow_id: wf.id,
          lead_id: leadId || null,
          lead_name: leadName,
          workflow_name: wf.name,
          trigger_key: `${trig.type}:${trig.nodeId || "main"}`,
          steps_snapshot: branchSteps,
          source_id: sourceId || null,
          campaign_id: campaignId || null,
          current_step: 0,
          status: "waiting",
          next_run_at: new Date().toISOString(),
          logs: [`Triggered by ${triggerType}${trig.config?.stageName ? ` (${trig.config.stageName})` : ""}`]
        });
        if (run?.id) {
          runIds.push(run.id);
          await executeDueWorkflows({ runId: run.id, incomingText, formData });
          triggered++;
        }
      }
    }
    return res.status(200).json({ ok: true, triggered, runIds });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
