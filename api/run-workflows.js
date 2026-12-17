const {
  getSupabaseEnv, sbGet, sbPost, sbPatch,
  fetchCompanySettings, sendWhatsAppMessage, sendEmailMessage, generateAiReply
} = require("./_db");

function resolveVars(text, lead, settings) {
  const map = {
    customer_name: lead?.name || "Customer",
    deal_value: String(lead?.deal_value || 0),
    assigned_to: lead?.assigned_name || "Team"
  };
  (settings?.dynamic_variables || []).forEach((v) => { if (v?.key) map[v.key] = v.value || ""; });
  return String(text || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m));
}

function addDelayMs(amount, unit) {
  const n = Math.max(1, Number(amount || 1));
  return n * (unit === "weeks" ? 7 * 86400000 : unit === "days" ? 86400000 : unit === "hours" ? 3600000 : 60000);
}

async function resolveServerAssignment(companyId, lead, settings) {
  const [rules, users] = await Promise.all([
    sbGet(`nexora_assignment_rules?company_id=eq.${companyId}&active=eq.true&order=priority_order.asc`),
    sbGet(`nexora_users?company_id=eq.${companyId}&active=eq.true`)
  ]);
  const matched = rules.find((r) => (!r.product_id || r.product_id === lead.product_id) && Number(lead.deal_value || 0) >= Number(r.min_deal_value || 0));
  if (!matched || matched.strategy === "ai_agent" || !users.length) {
    return { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai" };
  }
  if (matched.strategy === "specific_employee" && matched.target_user_id) {
    const emp = users.find((u) => u.id === matched.target_user_id);
    if (emp) return { assigned_type: "employee", assigned_user_id: emp.id, assigned_name: emp.name, ai_mode: "hybrid" };
  }
  const idx = Number(settings?.round_robin_index || 0) % users.length;
  await sbPatch(`nexora_settings?company_id=eq.${companyId}`, { round_robin_index: idx + 1 });
  return { assigned_type: "employee", assigned_user_id: users[idx].id, assigned_name: users[idx].name, ai_mode: "hybrid" };
}

async function executeDueWorkflows({ runId = null, incomingChannelId = null, incomingText = "", incomingRemoteJid = null } = {}) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return 0;

  const nowIso = new Date().toISOString();
  const query = runId
    ? `nexora_workflow_runs?id=eq.${encodeURIComponent(runId)}&limit=1`
    : `nexora_workflow_runs?status=eq.waiting&next_run_at=lte.${encodeURIComponent(nowIso)}&limit=25`;
  const runs = await sbGet(query);
  if (!runs.length) return 0;

  let processed = 0;
  for (const run of runs) {
    try {
      const wf = (await sbGet(`nexora_workflows?id=eq.${run.workflow_id}&limit=1`))[0];
      if (!wf || !wf.active) {
        await sbPatch(`nexora_workflow_runs?id=eq.${run.id}`, { status: "completed" });
        continue;
      }
      const lead = run.lead_id ? ((await sbGet(`nexora_leads?id=eq.${run.lead_id}&limit=1`))[0] || {}) : {};
      const settings = await fetchCompanySettings(run.company_id);
      const steps = Array.isArray(wf.steps) ? wf.steps : [];
      const logs = Array.isArray(run.logs) ? [...run.logs] : [];
      let idx = Number(run.current_step || 0);
      let newStatus = "completed";
      let nextRunAt = null;

      let latestInbound = incomingText;
      let latestChannelId = incomingChannelId;
      let latestRemoteJid = incomingRemoteJid || lead.remote_jid || null;
      if (!latestInbound && lead.id) {
        const recent = await sbGet(`nexora_messages?lead_id=eq.${lead.id}&direction=eq.inbound&order=created_at.desc&limit=1`);
        if (recent[0]) {
          latestInbound = recent[0].body || "";
          if (!latestChannelId) latestChannelId = recent[0].channel_id || null;
          if (!latestRemoteJid) latestRemoteJid = recent[0].remote_jid || null;
        }
      }

      while (idx < steps.length) {
        const step = steps[idx];
        if (step.type === "delay") {
          nextRunAt = new Date(Date.now() + addDelayMs(step.delay_value, step.delay_unit)).toISOString();
          logs.push(`Scheduled delay: ${step.delay_value} ${step.delay_unit}`);
          idx++;
          newStatus = "waiting";
          break;
        }
        if (step.type === "assign" && lead.id) {
          const a = await resolveServerAssignment(run.company_id, lead, settings);
          await sbPatch(`nexora_leads?id=eq.${lead.id}`, a);
          lead.assigned_name = a.assigned_name;
          logs.push(`Assigned to ${a.assigned_name}`);
        } else if (step.type === "whatsapp" && (lead.phone || latestRemoteJid)) {
          const msg = resolveVars(step.message, lead, settings);
          const out = await sendWhatsAppMessage({
            companyId: run.company_id,
            channelId: step.channel_id || latestChannelId || null,
            to: lead.phone,
            remoteJid: latestRemoteJid,
            message: msg
          });
          await sbPost("nexora_messages", {
            company_id: run.company_id, lead_id: lead.id || null, channel: "whatsapp",
            channel_id: out.channel_id || null, channel_label: out.channel_label || "",
            direction: "outbound", recipient: lead.phone || "", remote_jid: latestRemoteJid,
            body: msg, status: out.ok ? "sent" : "failed"
          });
          logs.push(out.ok ? `Sent WhatsApp: ${msg.slice(0, 50)}` : `WhatsApp error: ${out.error}`);
        } else if (step.type === "email" && lead.email) {
          const subj = resolveVars(step.subject || "Follow-up", lead, settings);
          const msg = resolveVars(step.message, lead, settings);
          const out = await sendEmailMessage({
            companyId: run.company_id,
            channelId: step.channel_id || latestChannelId || null,
            to: lead.email,
            subject: subj,
            body: msg
          });
          await sbPost("nexora_messages", {
            company_id: run.company_id, lead_id: lead.id || null, channel: "email",
            channel_id: out.channel_id || null, channel_label: out.channel_label || "",
            direction: "outbound", recipient: lead.email, subject: subj,
            thread_id: subj.replace(/^re:\s*/i, "").toLowerCase(),
            body: msg, status: out.ok ? "sent" : "failed"
          });
          logs.push(out.ok ? `Sent Email to ${lead.email}` : `Email error: ${out.error}`);
        } else if (step.type === "ai_reply" && lead.id) {
          const chType = step.channel || "whatsapp";
          if (lead.ai_mode === "human") {
            logs.push("AI Reply skipped (lead set to Human only)");
          } else {
            const varMap = {};
            (settings?.dynamic_variables || []).forEach((v) => { if (v?.key) varMap[v.key] = v.value || ""; });
            const ai = await generateAiReply({
              companyId: run.company_id, channel: chType, lead, customerMessage: latestInbound, dynamicVars: varMap
            });
            if (ai.ok && ai.reply) {
              let sendOut = { ok: false, channel_id: null, channel_label: "" };
              if (chType === "whatsapp" && (lead.phone || latestRemoteJid)) {
                sendOut = await sendWhatsAppMessage({
                  companyId: run.company_id, channelId: step.channel_id || latestChannelId || null,
                  to: lead.phone, remoteJid: latestRemoteJid, message: ai.reply
                });
              } else if (chType === "email" && lead.email) {
                sendOut = await sendEmailMessage({
                  companyId: run.company_id, channelId: step.channel_id || latestChannelId || null,
                  to: lead.email, subject: `Re: ${lead.name || "Your inquiry"}`, body: ai.reply
                });
              }
              await sbPost("nexora_messages", {
                company_id: run.company_id, lead_id: lead.id, channel: chType,
                channel_id: sendOut.channel_id || null, channel_label: sendOut.channel_label || "",
                direction: "outbound", recipient: chType === "whatsapp" ? (lead.phone || "") : (lead.email || ""),
                remote_jid: latestRemoteJid, body: ai.reply, status: sendOut.ok ? "sent" : "logged", is_ai: true
              });
              logs.push(`AI Reply (${chType}) ${sendOut.ok ? "sent" : "logged"}`);
            } else {
              logs.push(`AI skipped: ${ai.error || "no reply"}`);
            }
          }
        } else if (step.type === "move_stage" && step.stage_id && lead.id) {
          await sbPatch(`nexora_leads?id=eq.${lead.id}`, { stage_id: step.stage_id });
          logs.push("Moved stage");
        } else if (step.type === "webhook" && step.webhook_url) {
          await fetch(step.webhook_url, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workflow: wf.name, lead, step })
          }).catch(() => {});
          logs.push("Fired webhook");
        }
        idx++;
      }

      await sbPatch(`nexora_workflow_runs?id=eq.${run.id}`, {
        current_step: idx, status: newStatus, next_run_at: nextRunAt, logs
      });
      processed++;
    } catch (e) {
      console.error("Workflow run error:", e);
    }
  }
  return processed;
}

async function handler(req, res) {
  try {
    const processed = await executeDueWorkflows();
    return res.status(200).json({ ok: true, processed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}

handler.executeDueWorkflows = executeDueWorkflows;
module.exports = handler;
