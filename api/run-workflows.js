const {
  getSupabaseEnv, sbGet, sbPost, sbPatch,
  fetchCompanySettings, sendWhatsAppMessage, sendEmailMessage, generateAiReply, createNotification
} = require("./_db");

function resolveNamedVars(text, variables = [], ctx = {}, fallbackVars = {}) {
  return String(text || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, key) => {
    const v = Array.isArray(variables) ? variables.find((x) => x.key === key) : null;
    if (v) {
      if (!v.source || v.source === "static") return v.default || "";
      if (v.source.startsWith("form:")) {
        const [, formId, fieldId] = v.source.split(":");
        const val = ctx.formData?.[formId]?.[fieldId];
        return val != null && val !== "" ? String(val) : (v.default || "");
      }
      let cur = ctx;
      for (const p of v.source.split(".")) { cur = cur?.[p]; if (cur == null) break; }
      return cur != null && cur !== "" ? String(cur) : (v.default || "");
    }
    return Object.prototype.hasOwnProperty.call(fallbackVars, key) ? fallbackVars[key] : m;
  });
}

function addDelayMs(amount, unit) {
  const n = Math.max(1, Number(amount || 1));
  return n * (unit === "weeks" ? 7 * 86400000 : unit === "days" ? 86400000 : unit === "hours" ? 3600000 : 60000);
}

function evalCondition(step, lead, incomingText) {
  const fld = String(step.field || "source_id").trim();
  const op = String(step.operator || ((fld === "message" || fld === "keyword") ? "contains" : "equals")).trim().toLowerCase();
  const wantRaw = String(step.value ?? "").trim();
  const want = wantRaw.toLowerCase();
  let actual = "";
  if (fld === "source" || fld === "source_id") actual = String(lead.source_id || lead.source || "");
  else if (fld === "campaign" || fld === "campaign_id") actual = String(lead.campaign_id || "");
  else if (fld === "message" || fld === "keyword") actual = String(incomingText || "");
  else actual = String(lead[fld] ?? "");
  const actLow = actual.trim().toLowerCase();
  if (op === "contains") return { ok: actLow.includes(want), fld, op, wantRaw };
  if (op === "not_equals") return { ok: actLow !== want, fld, op, wantRaw };
  if (op === "gt") return { ok: Number(actual) > Number(wantRaw), fld, op, wantRaw };
  if (op === "lt") return { ok: Number(actual) < Number(wantRaw), fld, op, wantRaw };
  return { ok: actLow === want, fld, op, wantRaw };
}

function normalizeStepFromNode(node) {
  const c = node.config || {};
  if (node.subtype === "send_whatsapp") {
    return { type: "whatsapp", template_id: c.templateId || null, message: c.message || "" };
  }
  if (node.subtype === "send_email") {
    return { type: "email", template_id: c.templateId || null, subject: c.subject || "", message: c.message || "" };
  }
  if (node.subtype === "ai_reply") {
    return { type: "ai_reply", channel: c.channel || "whatsapp" };
  }
  if (node.subtype === "assign_lead") {
    return { type: "assign_lead", rule_id: c.ruleId || null };
  }
  if (node.subtype === "assign_user") {
    return { type: "assign_user", user_id: c.userId || null };
  }
  if (node.subtype === "move_stage") {
    return { type: "move_stage", stage_id: c.stageId || null };
  }
  if (node.subtype === "create_task") {
    return { type: "create_task", title: c.title || "Follow up" };
  }
  if (node.subtype === "wait") {
    return { type: "delay", delay_value: Number(c.amount || 1), delay_unit: c.unit || "hours" };
  }
  if (node.subtype === "field_equals") {
    return { type: "condition", field: c.field || "source_id", operator: c.operator || "", value: c.value || "" };
  }
  return { type: node.subtype || "unknown" };
}

async function runSingleStep(step, { run, wf, lead, ctx, fallbackVars, incomingText, logs }) {
  if (step.type === "whatsapp") {
    if (!lead?.phone) {
      logs.push("Skipped send_whatsapp: lead has no phone number");
      return { handled: true };
    }
    const tpl = step.template_id ? (await sbGet(`nexora_templates?id=eq.${encodeURIComponent(step.template_id)}&limit=1`))[0] : null;
    const rawBody = tpl?.body || step.message || "";
    if (!rawBody.trim() && !tpl?.meta_template_name) {
      logs.push("Skipped send_whatsapp: no template or custom message configured");
      return { handled: true };
    }
    const msg = resolveNamedVars(rawBody, tpl?.variables || [], ctx, fallbackVars);
    const metaName = step.meta_template_name || tpl?.meta_template_name || null;
    const templateObj = metaName
      ? { name: metaName, language: step.meta_language || tpl?.meta_language || "en_US", params: [lead.name || "Customer"] }
      : null;
    const out = await sendWhatsAppMessage({ companyId: run.company_id, to: lead.phone, message: msg, template: templateObj });
    await sbPost("nexora_messages", {
      company_id: run.company_id, lead_id: lead.id || null, channel: "whatsapp", channel_label: "Meta WABA",
      direction: "outbound", recipient: lead.phone, body: templateObj ? `[Template: ${templateObj.name}] ${msg}` : msg,
      status: out.ok ? "sent" : "failed", external_id: out.messageId || ""
    });
    logs.push(out.ok ? `Sent WABA message${metaName ? ` (${metaName})` : ""}` : `WABA error: ${out.error}`);
    return { handled: true };
  }

  if (step.type === "email") {
    if (!lead?.email) {
      logs.push("Skipped send_email: lead has no email address");
      return { handled: true };
    }
    const tpl = step.template_id ? (await sbGet(`nexora_templates?id=eq.${encodeURIComponent(step.template_id)}&limit=1`))[0] : null;
    const rawBody = tpl?.body || step.message || "";
    if (!rawBody.trim()) {
      logs.push("Skipped send_email: no template or custom message configured");
      return { handled: true };
    }
    const vars = tpl?.variables || [];
    const subj = resolveNamedVars(tpl?.subject || step.subject || `Follow-up — ${lead.name || "NexusCRM"}`, vars, ctx, fallbackVars);
    const msg = resolveNamedVars(rawBody, vars, ctx, fallbackVars);
    const out = await sendEmailMessage({ companyId: run.company_id, to: lead.email, subject: subj, body: msg });
    await sbPost("nexora_messages", {
      company_id: run.company_id, lead_id: lead.id || null, channel: "email", channel_label: "Email",
      direction: "outbound", recipient: lead.email, subject: subj, body: msg, status: out.ok ? "sent" : "failed"
    });
    logs.push(out.ok ? `Sent Email to ${lead.email}` : `Email error: ${out.error}`);
    return { handled: true };
  }

  if (step.type === "ai_reply") {
    if (!lead?.id) {
      logs.push("Skipped AI Reply: no linked lead");
      return { handled: true };
    }
    const chType = step.channel || "whatsapp";
    if (lead.ai_mode === "human") {
      logs.push("Skipped AI Reply (lead is in human mode)");
      return { handled: true };
    }
    if (chType === "email" && !lead.email) {
      logs.push("Skipped AI Reply (email): lead has no email address");
      return { handled: true };
    }
    if (chType !== "email" && !lead.phone) {
      logs.push("Skipped AI Reply (whatsapp): lead has no phone number");
      return { handled: true };
    }
    const ai = await generateAiReply({
      companyId: run.company_id, channel: chType, lead,
      contactPhone: lead.phone || "", customerMessage: incomingText, saveMemory: true
    });
    if (ai.ok && ai.reply) {
      const out = chType === "email"
        ? await sendEmailMessage({ companyId: run.company_id, to: lead.email, subject: `Re: ${lead.name}`, body: ai.reply })
        : await sendWhatsAppMessage({ companyId: run.company_id, to: lead.phone, message: ai.reply });
      await sbPost("nexora_messages", {
        company_id: run.company_id, lead_id: lead.id, channel: chType, direction: "outbound",
        recipient: chType === "email" ? lead.email : lead.phone, body: ai.reply,
        status: out.ok ? "sent" : "failed", is_ai: true
      });
      logs.push(`AI Reply (${chType}) ${out.ok ? "sent" : "failed: " + (out.error || "")}`);
    } else {
      logs.push(`AI Reply error: ${ai.error || "empty"}`);
    }
    return { handled: true };
  }

  if (step.type === "move_stage") {
    const sid = step.stage_id || step.target_stage_id;
    if (!sid || !lead?.id) {
      logs.push("Skipped move_stage: missing stage or lead");
      return { handled: true };
    }
    await sbPatch(`nexora_leads?id=eq.${lead.id}`, { stage_id: sid });
    const st = (await sbGet(`nexora_stages?id=eq.${encodeURIComponent(sid)}&limit=1`))[0];
    logs.push(`Moved deal to stage "${st?.name || sid}"`);
    return { handled: true };
  }

  if (step.type === "assign_lead") {
    if (!step.rule_id || !lead?.id) {
      logs.push("Skipped assign_lead: missing rule or lead");
      return { handled: true };
    }
    const rule = (await sbGet(`nexora_assignment_rules?id=eq.${encodeURIComponent(step.rule_id)}&limit=1`))[0];
    const users = rule?.config?.userIds || (rule?.config?.userId ? [rule.config.userId] : []);
    if (!users.length) {
      logs.push("Skipped assign_lead: rule has no users configured");
      return { handled: true };
    }
    const ptr = Number(rule.pointer || 0) % users.length;
    const userId = users[ptr];
    await sbPatch(`nexora_assignment_rules?id=eq.${rule.id}`, { pointer: (ptr + 1) % users.length });
    const u = (await sbGet(`nexora_users?id=eq.${encodeURIComponent(userId)}&limit=1`))[0];
    await sbPatch(`nexora_leads?id=eq.${lead.id}`, { owner_id: userId, assigned_name: u?.name || "Rep", assigned_type: "employee" });
    logs.push(`Assigned lead to ${u?.name || userId} via "${rule.name}"`);
    return { handled: true };
  }

  if (step.type === "assign_user") {
    if (!step.user_id || !lead?.id) {
      logs.push("Skipped assign_user: missing user or lead");
      return { handled: true };
    }
    const u = (await sbGet(`nexora_users?id=eq.${encodeURIComponent(step.user_id)}&limit=1`))[0];
    await sbPatch(`nexora_leads?id=eq.${lead.id}`, { owner_id: step.user_id, assigned_name: u?.name || "Rep", assigned_type: "employee" });
    logs.push(`Assigned lead to ${u?.name || step.user_id}`);
    return { handled: true };
  }

  if (step.type === "create_task") {
    const title = step.title || "Follow up";
    await sbPost("nexora_activities", {
      company_id: run.company_id, lead_id: lead?.id || null, type: "task",
      content: `Task: <b>${title}</b> (from workflow ${wf.name})`, created_by: "Workflow"
    });
    await createNotification(run.company_id, { icon: "fa-check", color: "#10b981", text: `Task: <b>${title}</b> — ${lead?.name || ""}` });
    logs.push(`Created task: "${title}"`);
    return { handled: true };
  }

  if (step.type === "webhook" && step.webhook_url) {
    await fetch(step.webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workflow: wf.name, lead, step }) }).catch(() => {});
    logs.push("Fired webhook");
    return { handled: true };
  }

  return { handled: false };
}

async function executeDueWorkflows({ runId = null, incomingText = "", formData = {} } = {}) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return 0;
  const nowIso = new Date().toISOString();
  const query = runId
    ? `nexora_workflow_runs?id=eq.${encodeURIComponent(runId)}&limit=1`
    : `nexora_workflow_runs?status=eq.waiting&next_run_at=lte.${encodeURIComponent(nowIso)}&order=next_run_at.asc&limit=30`;
  const runs = await sbGet(query);
  if (!runs.length) return 0;

  let processed = 0;
  for (const run of runs) {
    try {
      const wf = (await sbGet(`nexora_workflows?id=eq.${run.workflow_id}&limit=1`))[0];
      if (!wf || !wf.active) {
        await sbPatch(`nexora_workflow_runs?id=eq.${run.id}`, { status: "completed", updated_at: nowIso });
        continue;
      }

      const lead = run.lead_id ? ((await sbGet(`nexora_leads?id=eq.${run.lead_id}&limit=1`))[0] || {}) : {};
      const productId = lead?.product_id || wf.product_id || null;
      const product = productId ? ((await sbGet(`nexora_products?id=eq.${encodeURIComponent(productId)}&limit=1`))[0] || {}) : {};
      const settings = await fetchCompanySettings(run.company_id);

      const fallbackVars = {
        customer_name: lead?.name || run.lead_name || "Customer",
        first_name: (lead?.name || run.lead_name || "Customer").split(" ")[0],
        product_name: product?.name || lead?.product_name || "",
        deal_value: String(lead?.deal_value || 0),
        assigned_to: lead?.assigned_name || "Team"
      };
      (settings?.dynamic_variables || []).forEach((v) => { if (v?.key) fallbackVars[v.key] = v.value || ""; });

      const ctx = {
        contact: { name: lead?.name || "", email: lead?.email || "", phone: lead?.phone || "", company: lead?.company || "", country: lead?.country || "" },
        product: { name: product?.name || lead?.product_name || "", price: product?.price || 0 },
        deal: { title: lead?.name || "", value: lead?.deal_value || 0, source: lead?.source || "" },
        formData
      };

      const logs = Array.isArray(run.logs) ? [...run.logs] : [];
      const graph = (run.graph_snapshot && Array.isArray(run.graph_snapshot.nodes) && run.graph_snapshot.nodes.length)
        ? run.graph_snapshot
        : null;

      let stepCount = Number(run.current_step || 0);
      let newStatus = "completed";
      let nextRunAt = null;
      let outQueue = [];

      // ===== MODE 1: Graph-based execution (supports fan-out & IF/ELSE branching!) =====
      if (graph) {
        const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
        const edges = Array.isArray(graph.edges) ? graph.edges : [];
        const queue = Array.isArray(run.pending_queue) ? [...run.pending_queue] : [];
        let guard = 0;

        while (queue.length && guard++ < 60) {
          const item = queue.shift();
          const node = nodeMap.get(item?.nodeId);
          if (!node || node.type === "trigger") continue;
          const step = normalizeStepFromNode(node);

          if (step.type === "delay") {
            const downstream = edges
              .filter((e) => e.from === node.id && nodeMap.has(e.to))
              .sort((a, b) => (nodeMap.get(a.to)?.y || 0) - (nodeMap.get(b.to)?.y || 0))
              .map((e) => ({ nodeId: e.to, branch: e.branch || "" }));
            queue.push(...downstream);
            nextRunAt = new Date(Date.now() + addDelayMs(step.delay_value, step.delay_unit)).toISOString();
            logs.push(`Scheduled delay: ${step.delay_value} ${step.delay_unit} (due ${nextRunAt.slice(0, 16).replace("T", " ")} UTC)`);
            stepCount++;
            newStatus = "waiting";
            outQueue = queue;
            break;
          }

          if (step.type === "condition") {
            const { ok, fld, op, wantRaw } = evalCondition(step, lead, incomingText);
            logs.push(`Condition (${fld} ${op} "${wantRaw}"): ${ok ? "TRUE" : "FALSE"}`);
            const outs = edges.filter((e) => e.from === node.id && nodeMap.has(e.to));
            const hasLabels = outs.some((e) => e.branch === "true" || e.branch === "false");
            const nextEdges = hasLabels
              ? outs.filter((e) => e.branch === (ok ? "true" : "false"))
              : (ok ? outs : []);
            if (!nextEdges.length && !ok) logs.push("Branch stopped (condition FALSE)");
            nextEdges
              .sort((a, b) => (nodeMap.get(a.to)?.y || 0) - (nodeMap.get(b.to)?.y || 0))
              .forEach((e) => queue.push({ nodeId: e.to, branch: e.branch || "" }));
            stepCount++;
            continue;
          }

          await runSingleStep(step, { run, wf, lead, ctx, fallbackVars, incomingText, logs });
          stepCount++;
          edges
            .filter((e) => e.from === node.id && nodeMap.has(e.to))
            .sort((a, b) => (nodeMap.get(a.to)?.y || 0) - (nodeMap.get(b.to)?.y || 0))
            .forEach((e) => queue.push({ nodeId: e.to, branch: e.branch || "" }));
        }

        if (guard >= 60) logs.push("Safety limit reached (60 steps max)");
        if (newStatus === "completed") logs.push("Completed all connected branches");
      } else {
        // ===== MODE 2: Legacy flat steps_snapshot fallback =====
        const steps = (Array.isArray(run.steps_snapshot) && run.steps_snapshot.length)
          ? run.steps_snapshot
          : (Array.isArray(wf.steps) ? wf.steps : []);
        let idx = stepCount;
        while (idx < steps.length) {
          const step = steps[idx];
          if (step.type === "delay") {
            nextRunAt = new Date(Date.now() + addDelayMs(step.delay_value, step.delay_unit)).toISOString();
            logs.push(`Scheduled delay: ${step.delay_value} ${step.delay_unit} (due ${nextRunAt.slice(0, 16).replace("T", " ")} UTC)`);
            idx++; newStatus = "waiting"; break;
          }
          if (step.type === "condition" || step.type === "field_equals") {
            const { ok, fld, op, wantRaw } = evalCondition(step, lead, incomingText);
            logs.push(`Condition (${fld} ${op} "${wantRaw}"): ${ok ? "TRUE" : "FALSE"}`);
            if (!ok && step.stop_on_false !== false) { newStatus = "completed"; break; }
            idx++; continue;
          }
          await runSingleStep(step, { run, wf, lead, ctx, fallbackVars, incomingText, logs });
          idx++;
        }
        stepCount = idx;
        if (idx >= steps.length && newStatus === "completed") logs.push("Completed all steps");
      }

      await sbPatch(`nexora_workflow_runs?id=eq.${run.id}`, {
        current_step: stepCount, status: newStatus, next_run_at: nextRunAt,
        pending_queue: outQueue, logs, updated_at: new Date().toISOString()
      });
      processed++;
    } catch (e) {
      console.error("Workflow run error:", e);
      await sbPatch(`nexora_workflow_runs?id=eq.${run.id}`, {
        status: "failed", logs: [...(Array.isArray(run.logs) ? run.logs : []), `Error: ${e.message}`], updated_at: new Date().toISOString()
      }).catch(() => {});
    }
  }
  return processed;
}

async function handler(req, res) {
  const { requireCronOrAuth } = require("./_auth");
  const auth = requireCronOrAuth(req, res);
  if (!auth) return;
  try {
    const processed = await executeDueWorkflows({ runId: req.query?.run_id || req.body?.runId || null });
    return res.status(200).json({ ok: true, processed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
handler.executeDueWorkflows = executeDueWorkflows;
module.exports = handler;
