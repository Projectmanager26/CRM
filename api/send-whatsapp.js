const { sendWhatsAppMessage } = require("./_db");
const { requireAuth } = require("./_auth");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  const sess = requireAuth(req, res); if (!sess) return;
  try {
    const { companyId, to, message, template = null } = req.body || {};
    const out = await sendWhatsAppMessage({ companyId: companyId || sess.cid, to, message, template });
    return res.status(out.status || (out.ok ? 200 : 500)).json(out);
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
