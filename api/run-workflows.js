const {
  getSupabaseEnv, sbGet, sbPost, sbPatch,
  fetchCompanySettings, sendWhatsAppMessage, sendEmailMessage, generateAiReply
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

      // Use per-trigger branch snapshot if stored, fallback to legacy wf.steps
      const steps = (Array.isArray(run.steps_snapshot) && run.steps_snapshot.length)
        ? run.steps_snapshot
        : (Array.isArray(wf.steps) ? wf.steps : []);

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
      let idx = Number(run.current_step || 0), newStatus = "completed", nextRunAt = null;

      while (idx < steps.length) {
        const step = steps[idx];
        if (step.type === "delay") {
          nextRunAt = new Date(Date.now() + addDelayMs(step.delay_value, step.delay_unit)).toISOString();
          logs.push(`Scheduled delay: ${step.delay_value} ${step.delay_unit} (due ${nextRunAt.slice(0, 16).replace("T", " ")} UTC)`);
          idx++; newStatus = "waiting"; break;
        }
        if (step.type === "whatsapp" && lead.phone) {
          const tpl = step.template_id ? (await sbGet(`nexora_templates?id=eq.${encodeURIComponent(step.template_id)}&limit=1`))[0] : null;
          const rawBody = tpl?.body || step.message || "";
          const vars = tpl?.variables || [];
          const msg = resolveNamedVars(rawBody, vars, ctx, fallbackVars);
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
        } else if (step.type === "email" && lead.email) {
          const tpl = step.template_id ? (await sbGet(`nexora_templates?id=eq.${encodeURIComponent(step.template_id)}&limit=1`))[0] : null;
          const vars = tpl?.variables || [];
          const subj = resolveNamedVars(tpl?.subject || step.subject || "Follow-up", vars, ctx, fallbackVars);
          const msg = resolveNamedVars(tpl?.body || step.message || "", vars, ctx, fallbackVars);
          const out = await sendEmailMessage({ companyId: run.company_id, to: lead.email, subject: subj, body: msg });
          await sbPost("nexora_messages", {
            company_id: run.company_id, lead_id: lead.id || null, channel: "email", channel_label: "Email",
            direction: "outbound", recipient: lead.email, subject: subj, body: msg, status: out.ok ? "sent" : "failed"
          });
          logs.push(out.ok ? `Sent Email to ${lead.email}` : `Email error: ${out.error}`);
        } else if (step.type === "ai_reply" && lead.id) {
          const chType = step.channel || "whatsapp";
          if (lead.ai_mode !== "human") {
            const ai = await generateAiReply({
              companyId: run.company_id, channel: chType, lead,
              contactPhone: lead.phone || "", customerMessage: incomingText, saveMemory: true
            });
            if (ai.ok && ai.reply) {
              const out = chType === "email" && lead.email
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
          } else {
            logs.push("Skipped AI Reply (lead is in human mode)");
          }
        } else if (step.type === "move_stage" && (step.stage_id || step.target_stage_id) && lead.id) {
          const sid = step.stage_id || step.target_stage_id;
          await sbPatch(`nexora_leads?id=eq.${lead.id}`, { stage_id: sid });
          logs.push("Moved deal stage");
        } else if (step.type === "assign_lead" && step.rule_id && lead.id) {
          const rule = (await sbGet(`nexora_assignment_rules?id=eq.${encodeURIComponent(step.rule_id)}&limit=1`))[0];
          const users = rule?.config?.userIds || (rule?.config?.userId ? [rule.config.userId] : []);
          if (users.length) {
            const ptr = Number(rule.pointer || 0) % users.length;
            const userId = users[ptr];
            await sbPatch(`nexora_assignment_rules?id=eq.${rule.id}`, { pointer: (ptr + 1) % users.length });
            const u = (await sbGet(`nexora_users?id=eq.${encodeURIComponent(userId)}&limit=1`))[0];
            await sbPatch(`nexora_leads?id=eq.${lead.id}`, { owner_id: userId, assigned_name: u?.name || "Rep", assigned_type: "human" });
            logs.push(`Assigned to ${u?.name || userId}`);
          }
        } else if (step.type === "condition" || step.type === "field_equals") {
          const fld = String(step.field || "").trim();
          const op = String(step.operator || ((fld === "message" || fld === "keyword") ? "contains" : "equals")).trim().toLowerCase();
          const wantRaw = String(step.value ?? "").trim();
          const want = wantRaw.toLowerCase();
          let actual = "";
          if (fld === "source" || fld === "source_id") actual = String(lead.source_id || lead.source || "");
          else if (fld === "campaign" || fld === "campaign_id") actual = String(lead.campaign_id || "");
          else if (fld === "message" || fld === "keyword") actual = String(incomingText || "");
          else actual = String(lead[fld] ?? "");
          const actLow = actual.trim().toLowerCase();
          let ok = false;
          if (op === "contains") ok = actLow.includes(want);
          else if (op === "not_equals") ok = actLow !== want;
          else if (op === "gt") ok = Number(actual) > Number(wantRaw);
          else if (op === "lt") ok = Number(actual) < Number(wantRaw);
          else ok = actLow === want;
          logs.push(`Condition (${fld} ${op} "${wantRaw}"): ${ok ? "TRUE" : "FALSE"}`);
          if (!ok && step.stop_on_false !== false) { newStatus = "completed"; break; }
        } else if (step.type === "webhook" && step.webhook_url) {
          await fetch(step.webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workflow: wf.name, lead, step }) }).catch(() => {});
          logs.push("Fired webhook");
        }
        idx++;
      }

      if (idx >= steps.length && newStatus === "completed") {
        logs.push("Completed all steps");
      }

      await sbPatch(`nexora_workflow_runs?id=eq.${run.id}`, {
        current_step: idx, status: newStatus, next_run_at: nextRunAt, logs, updated_at: new Date().toISOString()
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
  try {
    const processed = await executeDueWorkflows({ runId: req.query?.run_id || req.body?.runId || null });
    return res.status(200).json({ ok: true, processed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
handler.executeDueWorkflows = executeDueWorkflows;
module.exports = handler;
