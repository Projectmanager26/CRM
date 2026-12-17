/**
 * Vercel Serverless Function: /api/send-whatsapp
 * Reads WhatsApp Phone ID, Access Token & Graph API Version dynamically from Supabase DB (workspace_settings).
 */
const { fetchDbSettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const { to, message, wabaTemplateName, templateParams } = req.body || {};
    const cleanTo = String(to || "").replace(/[^0-9]/g, "");
    if (!cleanTo) {
      return res.status(400).json({ ok: false, error: "Valid recipient phone number (with country code) is required." });
    }

    const dbSettings = await fetchDbSettings();
    const phoneId = String(dbSettings?.wp_phone_id || "").trim();
    const accessToken = String(dbSettings?.wp_access_token || "").trim();
    const apiVersion = String(dbSettings?.wp_api_version || "v27.0").trim();

    if (!phoneId || !accessToken) {
      return res.status(400).json({
        ok: false,
        error: "WhatsApp Phone Number ID or Access Token is not set in DB. Add them in CRM → Connect Panel."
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

    const metaRes = await fetch(`https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneId)}/messages`, {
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

    return res.status(200).json({ ok: true, provider: "meta_cloud_api", apiVersion, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Server error" });
  }
};
