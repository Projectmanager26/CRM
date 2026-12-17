/**
 * Vercel Serverless Function: /api/send-whatsapp
 * Sends WhatsApp messages via Meta Cloud API using dynamic credentials from Dashboard OR Vercel Env Vars.
 */
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const {
      to,
      message,
      wabaTemplateName,
      templateParams,
      phoneId: bodyPhoneId,
      accessToken: bodyToken
    } = req.body || {};

    const phoneId = (bodyPhoneId || process.env.WHATSAPP_PHONE_ID || "").trim();
    const accessToken = (bodyToken || process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
    const cleanTo = String(to || "").replace(/[^0-9]/g, "");

    if (!cleanTo) {
      return res.status(400).json({ ok: false, error: "Valid recipient phone number (with country code) is required." });
    }
    if (!phoneId || !accessToken) {
      return res.status(400).json({
        ok: false,
        error: "WhatsApp Phone Number ID or Access Token missing. Add them in Integrations Hub or Vercel Env Vars."
      });
    }

    const payload = wabaTemplateName
      ? {
          messaging_product: "whatsapp",
          to: cleanTo,
          type: "template",
          template: {
            name: wabaTemplateName,
            language: { code: "en" },
            components: Array.isArray(templateParams) && templateParams.length
              ? [{ type: "body", parameters: templateParams.map((t) => ({ type: "text", text: String(t) })) }]
              : undefined
          }
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: cleanTo,
          type: "text",
          text: { preview_url: true, body: String(message || "") }
        };

    const metaRes = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await metaRes.json();
    if (!metaRes.ok) {
      return res.status(metaRes.status).json({
        ok: false,
        error: (data && data.error && data.error.message) || "Meta WhatsApp API error",
        details: data
      });
    }

    return res.status(200).json({ ok: true, provider: "meta_cloud_api", data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Server error" });
  }
};
