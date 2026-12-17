const nodemailer = require("nodemailer");
const { fetchCompanySettings } = require("./_db");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, to, subject, body } = req.body || {};
    if (!to || !body) return res.status(400).json({ ok: false, error: "Recipient email and body required." });
    const s = await fetchCompanySettings(companyId);
    const provider = String(s?.mail_provider || "gmail_smtp").trim(), fromName = String(s?.mail_from_name || "NexusCRM").trim();
    if (provider === "webhook" && s?.mail_webhook_url) {
      const r = await fetch(s.mail_webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, subject: subject || "NexusCRM", body, fromName }) });
      return res.status(r.ok ? 200 : 502).json({ ok: r.ok });
    }
    const user = String(s?.gmail_user || "").trim(), pass = String(s?.gmail_app_password || "").trim();
    if (!user || !pass) return res.status(400).json({ ok: false, error: "Gmail credentials not set in Settings -> WP, Gmail & AI Keys." });
    const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    const info = await transporter.sendMail({ from: fromName ? `"${fromName}" <${user}>` : user, to, subject: subject || "NexusCRM Update", text: body });
    return res.status(200).json({ ok: true, messageId: info.messageId });
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
