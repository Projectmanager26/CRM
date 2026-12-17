const { sendEmailMessage } = require("./_db");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, channelId, to, subject, body } = req.body || {};
    const out = await sendEmailMessage({ companyId, channelId, to, subject, body });
    return res.status(out.status || (out.ok ? 200 : 500)).json(out);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
