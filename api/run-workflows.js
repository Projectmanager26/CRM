/**
 * Vercel Serverless + Cron Function: /api/run-workflows
 * Automatically processes scheduled workflow runs whose delay (minutes/hours/days/weeks) has elapsed.
 */
const { getSupabaseEnv, sbHeaders, fetchCompanySettings } = require("./_db");
const nodemailer = require("nodemailer");

function resolveVars(text, lead, settings) {
  const map = { customer_name: lead?.name || "Customer", deal_value: String(lead?.deal_value || 0), assigned_to: lead?.assigned_name || "Team" };
  (settings?.dynamic_variables || []).forEach((v) => { if (v?.key) map[v.key] = v.value || ""; });
  return String(text || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m));
}

function addDelayMs(amount, unit) {
  const n = Math.max(1, Number(amount || 1));
  const mult = unit === "weeks" ? 7 * 86400000 : unit === "days" ? 86400000 : unit === "hours" ? 3600000 : 60000;
  return n * mult;
}

module.exports = async function handler(req, res) {
  try {
    const { supaUrl, supaKey } = getSupabaseEnv();
    if (!supaUrl || !supaKey) return res.status(200).json({ ok: true, processed: 0, note: "Demo mode" });

    const nowIso = new Date().toISOString();
    const runsRes = await fetch(`${supaUrl}/rest/v1/nexora_workflow_runs?status=eq.waiting&next_run_at=lte.${encodeURIComponent(nowIso)}&limit=25`, { headers: sbHeaders() });
    const runs = await runsRes.json();
    if (!Array.isArray(runs) || !runs.length) return res.status(200).json({ ok: true, processed: 0 });

    let processed = 0;
    for (const run of runs) {
      try {
        const wfRes = await fetch(`${supaUrl}/rest/v1/nexora_workflows?id=eq.${run.workflow_id}&limit=1`, { headers: sbHeaders() });
        const wfs = await wfRes.json();
        const wf = wfs?.[0];
        if (!wf || !wf.active) {
          await fetch(`${supaUrl}/rest/v1/nexora_workflow_runs?id=eq.${run.id}`, { method: "PATCH", headers: sbHeaders(), body: JSON.stringify({ status: "completed" }) });
          continue;
        }

        const leadRes = await fetch(`${supaUrl}/rest/v1/nexora_leads?id=eq.${run.lead_id}&limit=1`, { headers: sbHeaders() });
        const lead = (await leadRes.json())?.[0] || {};
        const settings = await fetchCompanySettings(run.company_id);
        const steps = Array.isArray(wf.steps) ? wf.steps : [];
        const logs = Array.isArray(run.logs) ? [...run.logs] : [];

        let idx = Number(run.current_step || 0);
        let newStatus = "completed";
        let nextRunAt = null;

        while (idx < steps.length) {
          const step = steps[idx];
          if (step.type === "delay") {
            const ms = addDelayMs(step.delay_value, step.delay_unit);
            nextRunAt = new Date(Date.now() + ms).toISOString();
            logs.push(`[${new Date().toISOString()}] Scheduled delay: ${step.delay_value} ${step.delay_unit}`);
            idx++;
            newStatus = "waiting";
            break;
          }
          if (step.type === "whatsapp" && lead.phone && settings?.wp_phone_id && settings?.wp_access_token) {
            const msg = resolveVars(step.message, lead, settings);
            await fetch(`https://graph.facebook.com/${settings.wp_api_version || "v26.0"}/${settings.wp_phone_id}/messages`, {
              method: "POST",
              headers: { Authorization: `Bearer ${settings.wp_access_token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ messaging_product: "whatsapp", to: String(lead.phone).replace(/[^0-9]/g, ""), type: "text", text: { body: msg } })
            });
            logs.push(`[${new Date().toISOString()}] Sent WhatsApp: ${msg.slice(0, 50)}`);
          } else if (step.type === "email" && lead.email && settings?.gmail_user && settings?.gmail_app_password) {
            const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: settings.gmail_user, pass: settings.gmail_app_password } });
            await transporter.sendMail({ from: settings.gmail_user, to: lead.email, subject: resolveVars(step.subject || "Follow-up", lead, settings), text: resolveVars(step.message, lead, settings) });
            logs.push(`[${new Date().toISOString()}] Sent Email to ${lead.email}`);
          } else if (step.type === "move_stage" && step.stage_id && lead.id) {
            await fetch(`${supaUrl}/rest/v1/nexora_leads?id=eq.${lead.id}`, { method: "PATCH", headers: sbHeaders(), body: JSON.stringify({ stage_id: step.stage_id }) });
            logs.push(`[${new Date().toISOString()}] Moved lead to stage ${step.stage_id}`);
          } else if (step.type === "webhook" && step.webhook_url) {
            await fetch(step.webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workflow: wf.name, lead, step }) });
            logs.push(`[${new Date().toISOString()}] Fired webhook`);
          } else {
            logs.push(`[${new Date().toISOString()}] Executed ${step.type}`);
          }
          idx++;
        }

        await fetch(`${supaUrl}/rest/v1/nexora_workflow_runs?id=eq.${run.id}`, {
          method: "PATCH",
          headers: sbHeaders(),
          body: JSON.stringify({ current_step: idx, status: newStatus, next_run_at: nextRunAt, logs })
        });
        processed++;
      } catch (e) {
        console.error("Run error", e);
      }
    }
    return res.status(200).json({ ok: true, processed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
