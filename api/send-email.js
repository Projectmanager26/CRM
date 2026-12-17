const nodemailer = require("nodemailer");
const { fetchCompanySettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, to, subject, body } = req.body || {};
    if (!to || !body) return res.status(400).json({ ok: false, error: "Recipient email and body required." });

    const s = await fetchCompanySettings(companyId);
    const provider = String(s?.mail_provider || "gmail_smtp").trim();
    const fromName = String(s?.mail_from_name || "NEXORA Team").trim();
    const webhookUrl = String(s?.mail_webhook_url || "").trim();

    if (provider === "webhook" && webhookUrl) {
      const r = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, subject: subject || "NEXORA CRM", body, fromName })
      });
      if (!r.ok) return res.status(502).json({ ok: false, error: `Webhook HTTP ${r.status}` });
      return res.status(200).json({ ok: true, provider: "webhook" });
    }

    const user = String(s?.gmail_user || "").trim();
    const pass = String(s?.gmail_app_password || "").trim();
    if (!user || !pass) return res.status(400).json({ ok: false, error: "Gmail credentials not set in DB (Connect Panel)." });

    const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    const info = await transporter.sendMail({
      from: fromName ? `"${fromName}" <${user}>` : user,
      to,
      subject: subject || "Follow-up from NEXORA CRM",
      text: body
    });
    return res.status(200).json({ ok: true, provider: "gmail_smtp", messageId: info.messageId });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
