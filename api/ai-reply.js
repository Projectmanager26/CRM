const { generateAiReply, fetchCompanySettings, callLlmWithFallback } = require("./_db");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { action, companyId, channel = "whatsapp", lead = {}, inquiryId = null, contactPhone = "", customerMessage = "", dynamicVars = {} } = req.body || {};
    if (action === "test") {
      const s = await fetchCompanySettings(companyId);
      const t0 = Date.now();
      const out = await callLlmWithFallback({
        settings: s,
        sys: "Reply with exactly: OK",
        usr: "Ping",
        temperature: 0,
        maxOutputTokens: 16
      });
      return res.status(out.ok ? 200 : (out.status || 500)).json({ ...out, latencyMs: Date.now() - t0 });
    }
    const out = await generateAiReply({ companyId, channel, lead, inquiryId, contactPhone, customerMessage, dynamicVars, saveMemory: true });
    return res.status(out.status || (out.ok ? 200 : 500)).json(out);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
