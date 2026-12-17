const {
  getSupabaseEnv, sbGet, sbPost, sbPatch, fetchCompanySettings, fetchChannelById,
  createNotification, generateAiReply, sendWhatsAppMessage
} = require("./_db");
const { executeDueWorkflows } = require("./run-workflows");

module.exports = async function handler(req, res) {
  const qChannelId = req.query.channel_id || null;
  const qCompanyId = req.query.company_id || null;

  let ch = qChannelId ? await fetchChannelById(qChannelId) : null;
  const s = await fetchCompanySettings(ch?.company_id || qCompanyId);
  const verifyToken = String(ch?.config?.wp_verify_token || s?.wp_verify_token || "nexora_verify_123").trim();

  if (req.method === "GET") {
    if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === verifyToken) {
      return res.status(200).send(req.query["hub.challenge"]);
    }
    return res.status(403).send("Verification failed");
  }

  if (req.method === "POST") {
    try {
      let fromPhone = "", remoteJid = "", textBody = "", contactName = "", extId = "";
      if (req.body?.event && req.body?.data?.key) {
        if (req.body.data.key.fromMe) return res.status(200).json({ ok: true, ignored: "fromMe" });
        remoteJid = String(req.body.data.key.remoteJid || "");
        if (remoteJid.includes("@g.us")) return res.status(200).json({ ok: true, ignored: "group" });
        fromPhone = remoteJid.replace(/@.*/, "").replace(/[^0-9]/g, "");
        const m = req.body.data.message || {};
        textBody = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "[Media message]";
        contactName = req.body.data.pushName || `WhatsApp ${fromPhone}`;
        extId = req.body.data.key.id || "";
        if (!ch && req.body.instance) {
          const allWa = await sbGet("nexora_channels?channel_type=eq.whatsapp&provider=eq.evolution_api&active=eq.true");
          ch = allWa.find((c) => String(c.config?.evo_instance_name || "").toLowerCase() === String(req.body.instance).toLowerCase()) || null;
        }
      } else {
        const change = req.body?.entry?.[0]?.changes?.[0]?.value;
        const msg = change?.messages?.[0];
        if (!msg) return res.status(200).json({ ok: true, ignored: true });
        fromPhone = msg.from;
        remoteJid = `${fromPhone}@s.whatsapp.net`;
        textBody = msg.text?.body || `[${msg.type}]`;
        contactName = change?.contacts?.[0]?.profile?.name || `WhatsApp ${fromPhone}`;
        extId = msg.id || "";
        if (!ch && change?.metadata?.phone_number_id) {
          const allWa = await sbGet("nexora_channels?channel_type=eq.whatsapp&provider=eq.meta_cloud&active=eq.true");
          ch = allWa.find((c) => String(c.config?.wp_phone_id || "") === String(change.metadata.phone_number_id)) || null;
        }
      }
      if (!fromPhone && !remoteJid) return res.status(200).json({ ok: true, ignored: "no_phone" });

      const { supaUrl, supaKey } = getSupabaseEnv();
      const cid = ch?.company_id || s?.company_id || qCompanyId;
      if (supaUrl && supaKey && cid) {
        // Log incoming webhook event for Settings -> Webhooks & API
        await sbPost("nexora_webhook_logs", {
          company_id: cid, source: "whatsapp", event_type: req.body?.event || "messages.upsert",
          status: "ok", payload: { from: fromPhone, remote_jid: remoteJid, name: contactName, text: textBody.slice(0, 120) }
        });

        if (extId) {
          const dup = await sbGet(`nexora_messages?company_id=eq.${cid}&external_id=eq.${encodeURIComponent(extId)}&limit=1`);
          if (dup.length) return res.status(200).json({ ok: true, duplicate: true });
        }

        const last10 = fromPhone.slice(-10);
        let lead = (await sbGet(`nexora_leads?company_id=eq.${cid}&or=(phone.ilike.*${encodeURIComponent(last10 || "NONE")}*,remote_jid.eq.${encodeURIComponent(remoteJid)})&limit=1`))[0] || null;
        let inquiryId = null;

        if (lead?.id && remoteJid && lead.remote_jid !== remoteJid) {
          await sbPatch(`nexora_leads?id=eq.${lead.id}`, { remote_jid: remoteJid });
        }

        // Phase 2 Lead Gatekeeping: unknown contacts go to nexora_inquiries unless auto_create_lead_on_wa is enabled
        if (!lead) {
          if (s?.auto_create_lead_on_wa) {
            const st = (await sbGet(`nexora_stages?company_id=eq.${cid}&order=position.asc&limit=1`))[0];
            lead = await sbPost("nexora_leads", {
              company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
              name: contactName, phone: `+${fromPhone}`, remote_jid: remoteJid,
              source: ch?.label ? `WhatsApp (${ch.label})` : "WhatsApp",
              assigned_type: "ai", assigned_name: "AI Agent", lead_score: 60
            });
          } else {
            const existingInq = (await sbGet(
              `nexora_inquiries?company_id=eq.${cid}&status=eq.open&or=(phone.ilike.*${encodeURIComponent(last10 || "NONE")}*,remote_jid.eq.${encodeURIComponent(remoteJid)})&limit=1`
            ))[0] || null;
            if (existingInq) {
              inquiryId = existingInq.id;
              await sbPatch(`nexora_inquiries?id=eq.${inquiryId}`, {
                last_message: textBody, remote_jid: remoteJid, contact_name: contactName || existingInq.contact_name,
                unread_count: (existingInq.unread_count || 0) + 1, updated_at: new Date().toISOString()
              });
            } else {
              const created = await sbPost("nexora_inquiries", {
                company_id: cid, channel: "whatsapp", channel_id: ch?.id || null, channel_label: ch?.label || "WhatsApp",
                contact_name: contactName, phone: `+${fromPhone}`, remote_jid: remoteJid,
                last_message: textBody, status: "open", unread_count: 1
              });
              inquiryId = created?.id || null;
            }
          }
        }

        await sbPost("nexora_messages", {
          company_id: cid, lead_id: lead?.id || null, inquiry_id: inquiryId,
          channel: "whatsapp", channel_id: ch?.id || null, channel_label: ch?.label || "WhatsApp",
          direction: "inbound", recipient: `+${fromPhone}`, remote_jid: remoteJid,
          body: textBody, status: "received", external_id: extId
        });

        await createNotification(cid, {
          icon: "fa-whatsapp", color: "#25d366",
          text: `<b>${contactName}</b> (${lead ? "Lead" : "New Inquiry"}): "${textBody.slice(0, 65)}"`
        });

        if (lead?.id) {
          const wfs = await sbGet(`nexora_workflows?company_id=eq.${cid}&trigger_type=eq.on_message&active=eq.true`);
          for (const wf of wfs) {
            const run = await sbPost("nexora_workflow_runs", {
              company_id: cid, workflow_id: wf.id, lead_id: lead.id, lead_name: lead.name,
              workflow_name: wf.name, current_step: 0, status: "waiting",
              next_run_at: new Date().toISOString(), logs: [`Incoming WhatsApp (${ch?.label || "WA"}): "${textBody.slice(0, 60)}"`]
            });
            if (run?.id) await executeDueWorkflows({ runId: run.id, incomingChannelId: ch?.id || null, incomingText: textBody, incomingRemoteJid: remoteJid });
          }
        } else if (inquiryId) {
          // Politely reply to unverified inquiry with AI (with conversation memory)
          const ai = await generateAiReply({
            companyId: cid, channel: "whatsapp", lead: { name: contactName }, inquiryId, customerMessage: textBody
          });
          if (ai.ok && ai.reply) {
            const sent = await sendWhatsAppMessage({
              companyId: cid, channelId: ch?.id || null, to: fromPhone, remoteJid, message: ai.reply
            });
            await sbPost("nexora_messages", {
              company_id: cid, inquiry_id: inquiryId, channel: "whatsapp",
              channel_id: sent.channel_id || ch?.id || null, channel_label: sent.channel_label || "WhatsApp",
              direction: "outbound", recipient: `+${fromPhone}`, remote_jid: remoteJid,
              body: ai.reply, status: sent.ok ? "sent" : "logged", is_ai: true
            });
          }
        }
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(200).json({ ok: false, error: err.message });
    }
  }
  return res.status(405).end();
};
