const { sbGet, sbPost } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

function triggerMatchesEvent(trig, evt) {
  const { triggerType, formId, sourceId, campaignId, stageId, stageName, stageType, incomingText, dealValue, assignedUserId } = evt;
  const tType = trig.type || "";
  const cfg = trig.config || {};

  const msgTypes = ["on_message", "inbound_msg", "whatsapp_reply", "email_received"];
  const eventTypes = new Set([triggerType]);
  if (msgTypes.includes(triggerType)) { eventTypes.add("on_message"); eventTypes.add("inbound_msg"); }
  if (triggerType === "new_lead" && sourceId) eventTypes.add("source_assigned");
  if (triggerType === "new_lead" && campaignId) eventTypes.add("campaign_matched");
  if ((triggerType === "new_lead" || triggerType === "stage_change") && dealValue != null && Number(dealValue) > 0) {
    eventTypes.add("deal_value_threshold");
  }
  if (triggerType === "stage_change" && stageType === "won") eventTypes.add("deal_won");
  if (triggerType === "stage_change" && stageType === "lost") eventTypes.add("deal_lost");

  if (!eventTypes.has(tType)) return false;

  if (tType === "form_submitted" && cfg.formId && formId && cfg.formId !== formId) return false;
  if (tType === "source_assigned" && cfg.sourceId && sourceId && cfg.sourceId !== sourceId) return false;
  if (tType === "campaign_matched" && cfg.campaignId && campaignId && cfg.campaignId !== campaignId) return false;
  if (tType === "lead_assigned" && cfg.userId && assignedUserId && cfg.userId !== assignedUserId) return false;
  if (tType === "deal_value_threshold") {
    const minVal = Number(cfg.minValue || 0);
    if (Number(dealValue || 0) < minVal) return false;
  }
  if ((tType === "whatsapp_reply" || tType === "email_received" || tType === "on_message") && cfg.keyword) {
    const kw = String(cfg.keyword).trim().toLowerCase();
    if (kw && !String(incomingText || "").toLowerCase().includes(kw)) return false;
  }
  const wantStageId = cfg.stageId || "";
  const wantStage = cfg.stageName || cfg.stage_name || "";
  if (tType === "stage_change" && (wantStageId || wantStage)) {
    const idOk = wantStageId && stageId && wantStageId === stageId;
    const nameOk = wantStage && String(stageName || "").trim().toLowerCase() === String(wantStage).trim().toLowerCase();
    if (!idOk && !nameOk) return false;
  }
  return true;
}

function getStartQueue(graphData, triggerNodeId) {
  const nodes = Array.isArray(graphData?.nodes) ? graphData.nodes : [];
  const edges = Array.isArray(graphData?.edges) ? graphData.edges : [];
  if (!nodes.length || !triggerNodeId || triggerNodeId === "legacy") return [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return edges
    .filter((e) => e.from === triggerNodeId && nodeMap.has(e.to))
    .sort((a, b) => (nodeMap.get(a.to)?.y || 0) - (nodeMap.get(b.to)?.y || 0))
    .map((e) => ({ nodeId: e.to, branch: e.branch || "" }));
}

function buildTriggerList(wf) {
  // Prefer graph_data trigger nodes directly so multi-node fan-out ALWAYS matches what is on screen!
  const nodes = Array.isArray(wf.graph_data?.nodes) ? wf.graph_data.nodes : [];
  const graphTrigs = nodes.filter((n) => n.type === "trigger");
  if (graphTrigs.length) {
    return graphTrigs.map((tn) => ({
      nodeId: tn.id,
      type: tn.subtype || "new_lead",
      config: { ...(tn.config || {}) },
      steps: (Array.isArray(wf.trigger_config?.triggers) ? wf.trigger_config.triggers.find((x) => x.nodeId === tn.id)?.steps : null) || []
    }));
  }
  if (Array.isArray(wf.trigger_config?.triggers) && wf.trigger_config.triggers.length) {
    return wf.trigger_config.triggers;
  }
  return [{ nodeId: "legacy", type: wf.trigger_type, config: wf.trigger_config || {}, steps: Array.isArray(wf.steps) ? wf.steps : [] }];
}

async function triggerWorkflowsForEvent(evt = {}) {
  const {
    companyId, triggerType, productId = null, formId = null, sourceId = null, campaignId = null,
    formData = {}, leadId = null, leadName = "Lead", stageId = null, stageName = "", stageType = "",
    incomingText = "", dealValue = null, assignedUserId = null, assignedUserName = ""
  } = evt;
  if (!companyId || !triggerType) return { triggered: 0, runIds: [] };

  const normEvt = { triggerType, productId, formId, sourceId, campaignId, stageId, stageName, stageType, incomingText, dealValue, assignedUserId };
  const wfs = await sbGet(`nexora_workflows?company_id=eq.${encodeURIComponent(companyId)}&active=eq.true`);
  let triggered = 0;
  const runIds = [];

  for (const wf of wfs) {
    if (productId && wf.product_id && wf.product_id !== productId) continue;
    const triggers = buildTriggerList(wf);

    for (const trig of triggers) {
      if (!triggerMatchesEvent(trig, normEvt)) continue;
      const hasGraph = Array.isArray(wf.graph_data?.nodes) && wf.graph_data.nodes.length > 0 && trig.nodeId !== "legacy";
      const startQueue = hasGraph ? getStartQueue(wf.graph_data, trig.nodeId) : [];
      const branchSteps = Array.isArray(trig.steps) && trig.steps.length ? trig.steps : (Array.isArray(wf.steps) ? wf.steps : []);

      const detail = trig.type === "deal_value_threshold"
        ? ` (value ${dealValue} >= ${trig.config?.minValue || 0})`
        : trig.config?.stageName ? ` (${trig.config.stageName})`
        : trig.config?.keyword ? ` (keyword "${trig.config.keyword}")`
        : assignedUserName ? ` (-> ${assignedUserName})`
        : "";

      const run = await sbPost("nexora_workflow_runs", {
        company_id: companyId,
        workflow_id: wf.id,
        lead_id: leadId || null,
        lead_name: leadName,
        workflow_name: wf.name,
        trigger_key: `${trig.type}:${trig.nodeId || "main"}`,
        graph_snapshot: hasGraph ? wf.graph_data : null,
        pending_queue: startQueue,
        steps_snapshot: branchSteps,
        source_id: sourceId || null,
        campaign_id: campaignId || null,
        current_step: 0,
        status: "waiting",
        next_run_at: new Date().toISOString(),
        logs: [`Triggered by ${triggerType}${detail}${hasGraph ? ` (${startQueue.length} connected branch${startQueue.length === 1 ? "" : "es"})` : ""}`]
      });
      if (run?.id) {
        runIds.push(run.id);
        await executeDueWorkflows({ runId: run.id, incomingText, formData });
        triggered++;
      }
    }
  }
  return { triggered, runIds };
}

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, triggerType, formId } = req.body || {};
    if (!companyId || !triggerType) return res.status(400).json({ ok: false, error: "companyId and triggerType required." });
    const { requireAuth, verifyToken, getBearer } = require("./_auth");
    const sess = verifyToken(getBearer(req));
    if (!sess) {
      // Allow ONLY public form submissions when formId genuinely belongs to companyId
      if (triggerType !== "form_submitted" || !formId) {
        return res.status(401).json({ ok: false, error: "Authentication required." });
      }
      const fRows = await sbGet(`nexora_forms?id=eq.${encodeURIComponent(formId)}&company_id=eq.${encodeURIComponent(companyId)}&select=id&limit=1`);
      if (!fRows.length) return res.status(403).json({ ok: false, error: "Invalid form reference." });
    }
    const out = await triggerWorkflowsForEvent(req.body);
    return res.status(200).json({ ok: true, ...out });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
handler.triggerWorkflowsForEvent = triggerWorkflowsForEvent;
handler.triggerMatchesEvent = triggerMatchesEvent;
module.exports = handler;
