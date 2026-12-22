const { sendWhatsAppMessage } = require("./_db");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, to, message, template = null } = req.body || {};
    const out = await sendWhatsAppMessage({ companyId, to, message, template });
    return res.status(out.status || (out.ok ? 200 : 500)).json(out);
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
