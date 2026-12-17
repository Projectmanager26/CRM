const { ImapFlow } = require("imapflow");
const { sbGet, sbPost, sbPatch, fetchChannels, createNotification } = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

function extractTextFromSource(rawBuf) {
  const raw = rawBuf ? rawBuf.toString("utf8") : "";
  if (!raw) return "";
  const idx = raw.search(/\r?\n\r?\n/);
  let body = idx !== -1 ? raw.slice(idx).trim() : raw;
  body = body.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return body.slice(0, 1500) || "[Email body]";
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const companyId = req.body?.companyId || req.query.company_id || null;
    const targetChannelId = req.body?.channelId || req.query.channel_id || null;
    if (!companyId) return res.status(400).json({ ok: false, error: "companyId required." });

    let channels = await fetchChannels(companyId, "email");
    if (targetChannelId) channels = channels.filter((c) => c.id === targetChannelId);
    const imapChannels = channels.filter((c) => c.provider === "gmail_smtp" && c.config?.gmail_user && c.config?.gmail_app_password);
    if (!imapChannels.length) return res.status(200).json({ ok: true, synced: 0, message: "No active Gmail accounts configured." });

    let totalSynced = 0;
    const errors = [];
    for (const ch of imapChannels) {
      const user = String(ch.config.gmail_user).trim();
      const pass = String(ch.config.gmail_app_password).trim();
      const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false });
      try {
        await client.connect();
        const lock = await client.getMailboxLock("INBOX");
        try {
          const total = client.mailbox.exists || 0;
          if (total > 0) {
            const start = Math.max(1, total - 11);
            for await (const msg of client.fetch(`${start}:*`, { envelope: true, uid: true, source: true })) {
              const fromObj = msg.envelope?.from?.[0];
              const fromEmail = String(fromObj?.address || "").trim().toLowerCase();
              if (!fromEmail || fromEmail === user.toLowerCase()) continue;
              const extId = `gmail:${ch.id}:${msg.envelope?.messageId || msg.uid}`;
              const dup = await sbGet(`nexora_messages?company_id=eq.${companyId}&external_id=eq.${encodeURIComponent(extId)}&limit=1`);
              if (dup.length) continue;
              const fromName = fromObj?.name || fromEmail.split("@")[0];
              const subject = msg.envelope?.subject || "(No Subject)";
              const textBody = extractTextFromSource(msg.source);
              let lead = (await sbGet(`nexora_leads?company_id=eq.${companyId}&email=ilike.${encodeURIComponent(fromEmail)}&limit=1`))[0] || null;
              if (!lead) {
                const st = (await sbGet(`nexora_stages?company_id=eq.${companyId}&order=position.asc&limit=1`))[0];
                lead = await sbPost("nexora_leads", {
                  company_id: companyId, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
                  name: fromName, email: fromEmail, source: `Email (${ch.label})`,
                  assigned_type: "ai", assigned_name: "AI Agent", lead_score: 55
                });
              }
              if (lead?.id) {
                await sbPost("nexora_messages", {
                  company_id: companyId, lead_id: lead.id, channel: "email",
                  channel_id: ch.id, channel_label: ch.label, direction: "inbound",
                  recipient: fromEmail, subject, thread_id: subject.replace(/^re:\s*/i, "").toLowerCase(),
                  body: textBody, status: "received", external_id: extId
                });
                await createNotification(companyId, { icon: "fa-envelope", color: "#ea4335", text: `<b>${fromName}</b> (${ch.label}): ${subject}` });
                totalSynced++;
                const wfs = await sbGet(`nexora_workflows?company_id=eq.${companyId}&trigger_type=eq.on_message&active=eq.true`);
                for (const wf of wfs) {
                  const run = await sbPost("nexora_workflow_runs", {
                    company_id: companyId, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name,
                    workflow_name: wf.name, current_step: 0, status: "waiting",
                    next_run_at: new Date().toISOString(), logs: [`Incoming Email (${ch.label}): "${subject.slice(0, 60)}"`]
                  });
                  if (run?.id) await executeDueWorkflows({ runId: run.id, incomingChannelId: ch.id, incomingText: `${subject}: ${textBody}` });
                }
              }
            }
          }
        } finally { lock.release(); }
        await client.logout();
        await sbPatch(`nexora_channels?id=eq.${ch.id}`, { last_synced_at: new Date().toISOString() });
      } catch (e) {
        errors.push(`${ch.label}: ${e.message}`);
        try { await client.logout(); } catch {}
      }
    }
    return res.status(200).json({ ok: true, synced: totalSynced, errors });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
