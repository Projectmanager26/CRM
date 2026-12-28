const { ImapFlow } = require("imapflow");
const { sbGet, sbPost, fetchCompanySettings, createNotification, isBlockedContact } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

function extractText(rawBuf) {
  const raw = rawBuf ? rawBuf.toString("utf8") : "";
  const idx = raw.search(/\r?\n\r?\n/);
  let body = idx !== -1 ? raw.slice(idx).trim() : raw;
  return body.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500) || "[Email body]";
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const companyId = req.body?.companyId || req.query.company_id;
    if (!companyId) return res.status(400).json({ ok: false, error: "companyId required." });
    const s = await fetchCompanySettings(companyId);
    const user = String(s?.gmail_user || "").trim(), pass = String(s?.gmail_app_password || "").trim();
    if (!user || !pass) return res.status(400).json({ ok: false, error: "Gmail credentials missing in Settings -> Mail." });

    const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false });
    let synced = 0;
    try {
      await client.connect();
      const lock = await client.getMailboxLock("INBOX");
      try {
        const total = client.mailbox.exists || 0;
        if (total > 0) {
          for await (const msg of client.fetch(`${Math.max(1, total - 11)}:*`, { envelope: true, uid: true, source: true })) {
            const fromObj = msg.envelope?.from?.[0];
            const fromEmail = String(fromObj?.address || "").trim().toLowerCase();
            if (!fromEmail || fromEmail === user.toLowerCase()) continue;
            if (await isBlockedContact(companyId, 'email', fromEmail)) continue;
            const extId = `gmail:${msg.envelope?.messageId || msg.uid}`;
            const dup = await sbGet(`nexora_messages?company_id=eq.${companyId}&external_id=eq.${encodeURIComponent(extId)}&limit=1`);
            if (dup.length) continue;
            const fromName = fromObj?.name || fromEmail.split("@")[0];
            const subject = msg.envelope?.subject || "(No Subject)";
            const textBody = extractText(msg.source);
            let lead = (await sbGet(`nexora_leads?company_id=eq.${companyId}&email=ilike.${encodeURIComponent(fromEmail)}&limit=1`))[0] || null;
            if (!lead) {
              const st = (await sbGet(`nexora_stages?company_id=eq.${companyId}&order=position.asc&limit=1`))[0];
              lead = await sbPost("nexora_leads", { company_id: companyId, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null, name: fromName, email: fromEmail, source: "Gmail Sync", assigned_type: "ai", assigned_name: "AI Agent" });
            }
            if (lead?.id) {
              await sbPost("nexora_messages", { company_id: companyId, lead_id: lead.id, channel: "email", channel_label: user, direction: "inbound", recipient: fromEmail, subject, body: textBody, status: "received", external_id: extId });
              await createNotification(companyId, { icon: "fa-envelope", color: "#ea4335", text: `<b>${fromName}</b>: ${subject}` });
              const allWfs = await sbGet(`nexora_workflows?company_id=eq.${companyId}&active=eq.true`);
              for (const wf of allWfs.filter((w) => ["on_message", "inbound_msg", "email_received"].includes(w.trigger_type))) {
                const run = await sbPost("nexora_workflow_runs", { company_id: companyId, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name, workflow_name: wf.name, current_step: 0, status: "waiting", next_run_at: new Date().toISOString(), logs: [`Gmail Sync: ${subject}`] });
                if (run?.id) await executeDueWorkflows({ runId: run.id, incomingText: `${subject}: ${textBody}` });
              }
              synced++;
            }
          }
        }
      } finally { lock.release(); }
      await client.logout();
    } catch (e) { try { await client.logout(); } catch {} return res.status(500).json({ ok: false, error: e.message }); }
    return res.status(200).json({ ok: true, synced });
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
