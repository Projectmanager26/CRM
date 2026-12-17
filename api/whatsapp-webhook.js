/**
 * Vercel Serverless Function: /api/whatsapp-webhook
 * Paste https://YOUR-APP.vercel.app/api/whatsapp-webhook into Meta Developer Console -> WhatsApp -> Configuration.
 * Handles GET verification & POST incoming customer messages (logs into Supabase messages table).
 */
module.exports = async function handler(req, res) {
  const verifyToken = (process.env.WHATSAPP_VERIFY_TOKEN || "nexora_verify_123").trim();

  // 1. Meta Webhook Verification (GET)
  if (req.method === "GET") {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    if (mode === "subscribe" && token === verifyToken) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send("Verification failed");
  }

  // 2. Incoming WhatsApp Message (POST)
  if (req.method === "POST") {
    try {
      const entry = req.body?.entry?.[0];
      const change = entry?.changes?.[0]?.value;
      const msg = change?.messages?.[0];
      if (!msg) return res.status(200).json({ ok: true, ignored: true });

      const fromPhone = msg.from;
      const textBody = msg.text?.body || `[${msg.type} message]`;
      const contactName = change?.contacts?.[0]?.profile?.name || `WhatsApp ${fromPhone}`;

      const supaUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
      const supaKey = (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim();
      const orgId = process.env.ORG_ID || "default_org";

      if (supaUrl && supaKey) {
        const headers = {
          apikey: supaKey,
          Authorization: `Bearer ${supaKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation"
        };

        // Find matching lead by phone suffix
        const last10 = fromPhone.slice(-10);
        const leadSearch = await fetch(`${supaUrl}/rest/v1/leads?phone=ilike.*${encodeURIComponent(last10)}*&limit=1`, { headers });
        const found = await leadSearch.json();
        let lead = Array.isArray(found) && found[0] ? found[0] : null;

        // Auto-create lead if new WhatsApp contact
        if (!lead) {
          const stRes = await fetch(`${supaUrl}/rest/v1/pipeline_stages?order=position.asc&limit=1`, { headers });
          const stages = await stRes.json();
          const firstStage = Array.isArray(stages) && stages[0] ? stages[0] : null;

          const createRes = await fetch(`${supaUrl}/rest/v1/leads`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              org_id: orgId,
              pipeline_id: firstStage ? firstStage.pipeline_id : null,
              stage_id: firstStage ? firstStage.id : null,
              name: contactName,
              phone: `+${fromPhone}`,
              source: "WhatsApp",
              priority: "Medium",
              ai_mode: "hybrid"
            })
          });
          const created = await createRes.json();
          lead = Array.isArray(created) ? created[0] : created;
        }

        // Log inbound message
        if (lead && lead.id) {
          await fetch(`${supaUrl}/rest/v1/messages`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              org_id: orgId,
              lead_id: lead.id,
              channel: "whatsapp",
              direction: "inbound",
              recipient: `+${fromPhone}`,
              body: textBody,
              status: "received",
              is_ai: false
            })
          });
        }

        // Optional n8n forwarding
        if (process.env.N8N_WEBHOOK_URL) {
          fetch(process.env.N8N_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: "whatsapp_inbound", lead, fromPhone, textBody })
          }).catch(() => {});
        }
      }

      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(200).json({ ok: false, error: err.message });
    }
  }

  return res.status(405).end();
};
