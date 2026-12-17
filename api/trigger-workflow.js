const { sbGet, sbPost } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, triggerType, leadId, leadName = "Lead", stageName = "", channelId = null, incomingText = "" } = req.body || {};
    if (!companyId || !triggerType) return res.status(400).json({ ok: false, error: "companyId and triggerType required." });

    const wfs = await sbGet(`nexora_workflows?company_id=eq.${encodeURIComponent(companyId)}&trigger_type=eq.${encodeURIComponent(triggerType)}&active=eq.true`);
    let triggered = 0;
    for (const wf of wfs) {
      if (triggerType === "stage_change" && wf.trigger_config?.stage_name) {
        if (String(stageName || "").toLowerCase() !== String(wf.trigger_config.stage_name).toLowerCase()) continue;
      }
      const run = await sbPost("nexora_workflow_runs", {
        company_id: companyId, workflow_id: wf.id, lead_id: leadId || null,
        lead_name: leadName, workflow_name: wf.name, current_step: 0,
        status: "waiting", next_run_at: new Date().toISOString(),
        logs: [`Triggered by ${triggerType}`]
      });
      if (run?.id) {
        await executeDueWorkflows({ runId: run.id, incomingChannelId: channelId, incomingText });
        triggered++;
      }
    }
    return res.status(200).json({ ok: true, triggered });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
