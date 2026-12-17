const { fetchCompanySettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, to, message, wabaTemplateName, templateParams } = req.body || {};
    const cleanTo = String(to || "").replace(/[^0-9]/g, "");
    if (!cleanTo) return res.status(400).json({ ok: false, error: "Valid phone number with country code required." });

    const s = await fetchCompanySettings(companyId);
    const phoneId = String(s?.wp_phone_id || "").trim();
    const accessToken = String(s?.wp_access_token || "").trim();
    const apiVersion = String(s?.wp_api_version || "v26.0").trim();

    if (!phoneId || !accessToken) {
      return res.status(400).json({ ok: false, error: "WhatsApp Phone ID or Access Token not set in DB (Connect Panel)." });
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
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await metaRes.json();
    if (!metaRes.ok) return res.status(metaRes.status).json({ ok: false, error: data?.error?.message || "Meta API error" });
    return res.status(200).json({ ok: true, apiVersion, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
