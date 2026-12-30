const { generateAiReply, fetchCompanySettings, callLlmWithFallback } = require("./_db");
const { requireAuth } = require("./_auth");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  const sess = requireAuth(req, res); if (!sess) return;
  try {
    const { action, companyId, channel = "whatsapp", lead = {}, inquiryId = null, contactPhone = "", customerMessage = "", dynamicVars = {} } = req.body || {};
    const cid = companyId || sess.cid;
    if (action === "test") {
      const s = await fetchCompanySettings(cid);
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
    const out = await generateAiReply({ companyId: cid, channel, lead, inquiryId, contactPhone, customerMessage, dynamicVars, saveMemory: true });
    return res.status(out.status || (out.ok ? 200 : 500)).json(out);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
