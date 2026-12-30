const crypto = require("crypto");
const {
  getSupabaseEnv, sbGet, sbPost, sbPatch, fetchCompanySettings, resolveWabaConfig,
  createNotification, generateAiReply, sendWhatsAppMessage, isBlockedContact, escapeHtml
} = require("./_db");
const { triggerWorkflowsForEvent } = require("./trigger-workflow");

module.exports = async function handler(req, res) {
  const qCompanyId = req.query.company_id || null;
  const cfg = await resolveWabaConfig(qCompanyId);
  const verifyToken = cfg?.verify_token || "nexora_verify_123";

  if (req.method === "GET") {
    if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === verifyToken) {
      return res.status(200).send(req.query["hub.challenge"]);
    }
    return res.status(403).send("Verification failed");
  }

  if (req.method === "POST") {
    try {
      // Optional Meta HMAC-SHA256 signature verification (enforced whenever META_APP_SECRET is configured)
      if (process.env.META_APP_SECRET) {
        const sig = String(req.headers?.["x-hub-signature-256"] || "");
        const expected = "sha256=" + crypto.createHmac("sha256", process.env.META_APP_SECRET).update(JSON.stringify(req.body || {})).digest("hex");
        const okSig = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
        if (!okSig) return res.status(403).json({ ok: false, error: "Invalid webhook signature." });
      }
      const change = req.body?.entry?.[0]?.changes?.[0]?.value;
      if (!change) return res.status(200).json({ ok: true, ignored: true });
      const cid = cfg?.company_id || qCompanyId;
      const { supaUrl, supaKey } = getSupabaseEnv();
      if (!supaUrl || !supaKey || !cid) return res.status(200).json({ ok: true });

      // 1. Handle Meta delivery/read/failed status updates
      if (Array.isArray(change.statuses) && change.statuses.length) {
        for (const st of change.statuses) {
          if (st.id && st.status) {
            await sbPatch(`nexora_messages?company_id=eq.${cid}&external_id=eq.${encodeURIComponent(st.id)}`, { status: st.status });
          }
        }
        return res.status(200).json({ ok: true, statuses: change.statuses.length });
      }

      // 2. Handle inbound WhatsApp message
      const msg = change.messages?.[0];
      if (!msg) return res.status(200).json({ ok: true, ignored: true });
      const fromPhone = String(msg.from || "").replace(/[^0-9]/g, "");
      const textBody = msg.text?.body || msg.button?.text || `[${msg.type || "media"}]`;
      const contactName = change.contacts?.[0]?.profile?.name || `WhatsApp +${fromPhone}`;
      const extId = msg.id || "";
      if (!fromPhone) return res.status(200).json({ ok: true });
      if (await isBlockedContact(cid, "whatsapp", fromPhone)) return res.status(200).json({ ok: true, blocked: true });

      if (extId) {
        const dup = await sbGet(`nexora_messages?company_id=eq.${cid}&external_id=eq.${encodeURIComponent(extId)}&limit=1`);
        if (dup.length) return res.status(200).json({ ok: true, duplicate: true });
      }

      const s = await fetchCompanySettings(cid);
      const last10 = fromPhone.slice(-10);
      let lead = (await sbGet(`nexora_leads?company_id=eq.${cid}&phone=ilike.*${encodeURIComponent(last10)}*&limit=1`))[0] || null;
      let inquiryId = null;
      const nowIso = new Date().toISOString();

      // Gatekeeping: new WhatsApp contacts stay in Inquiries (NOT pipeline) unless auto_create_lead_on_wa is explicitly enabled
      if (lead?.id) {
        await sbPatch(`nexora_leads?id=eq.${lead.id}`, { last_inbound_wa_at: nowIso });
      } else if (s?.auto_create_lead_on_wa === true) {
        const st = (await sbGet(`nexora_stages?company_id=eq.${cid}&order=position.asc&limit=1`))[0];
        const waSrc = (await sbGet(`nexora_sources?company_id=eq.${cid}&utm_value=eq.whatsapp&limit=1`))[0];
        lead = await sbPost("nexora_leads", {
          company_id: cid, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null,
          name: contactName, phone: `+${fromPhone}`, source: waSrc?.name || "WhatsApp",
          source_id: waSrc?.id || null, assigned_type: "ai", assigned_name: "AI Agent",
          ai_mode: "hybrid", last_inbound_wa_at: nowIso
        });
      } else {
        const existingInq = (await sbGet(`nexora_inquiries?company_id=eq.${cid}&status=eq.open&phone=ilike.*${encodeURIComponent(last10)}*&limit=1`))[0] || null;
        if (existingInq) {
          inquiryId = existingInq.id;
          await sbPatch(`nexora_inquiries?id=eq.${inquiryId}`, { last_message: textBody, contact_name: contactName, unread_count: (existingInq.unread_count || 0) + 1, updated_at: nowIso });
        } else {
          const created = await sbPost("nexora_inquiries", { company_id: cid, channel: "whatsapp", contact_name: contactName, phone: `+${fromPhone}`, last_message: textBody, status: "open", unread_count: 1 });
          inquiryId = created?.id || null;
        }
      }

      await sbPost("nexora_messages", {
        company_id: cid, lead_id: lead?.id || null, inquiry_id: inquiryId,
        channel: "whatsapp", channel_label: "Meta WABA", direction: "inbound",
        recipient: `+${fromPhone}`, body: textBody, status: "received", external_id: extId
      });

      await createNotification(cid, { icon: "fa-whatsapp", color: "#25d366", text: `<b>${escapeHtml(contactName)}</b>: "${escapeHtml(textBody.slice(0, 65))}"` });

      // Direct AI auto-reply using isolated per-contact WhatsApp memory (for BOTH leads & inquiries)
      const autoReplyOn = s?.ai_auto_reply !== false;
      const shouldAiReply = autoReplyOn && (lead?.id ? lead.ai_mode !== "human" : !!inquiryId);
      if (shouldAiReply) {
        const ai = await generateAiReply({
          companyId: cid,
          channel: "whatsapp",
          lead: lead?.id ? lead : { name: contactName, phone: `+${fromPhone}` },
          inquiryId,
          contactPhone: fromPhone,
          customerMessage: textBody,
          saveMemory: true
        });
        if (ai.ok && ai.reply) {
          const sent = await sendWhatsAppMessage({ companyId: cid, to: fromPhone, message: ai.reply });
          await sbPost("nexora_messages", {
            company_id: cid, lead_id: lead?.id || null, inquiry_id: inquiryId,
            channel: "whatsapp", channel_label: "Meta WABA", direction: "outbound",
            recipient: `+${fromPhone}`, body: ai.reply, status: sent.ok ? "sent" : "failed",
            external_id: sent.messageId || "", is_ai: true
          });
        }
      }

      // Trigger matching multi-trigger / graph workflows for leads
      if (lead?.id) {
        await triggerWorkflowsForEvent({
          companyId: cid,
          triggerType: "whatsapp_reply",
          productId: lead.product_id || null,
          sourceId: lead.source_id || null,
          campaignId: lead.campaign_id || null,
          leadId: lead.id,
          leadName: lead.name,
          incomingText: textBody
        });
      }

      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(200).json({ ok: false, error: err.message });
    }
  }
  return res.status(405).end();
};
