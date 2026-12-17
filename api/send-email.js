/**
 * Vercel Serverless Function: /api/send-email
 * Reads Gmail SMTP or Mail Webhook settings dynamically from Supabase DB (workspace_settings).
 */
const nodemailer = require("nodemailer");
const { fetchDbSettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const { to, subject, body } = req.body || {};
    if (!to || !body) {
      return res.status(400).json({ ok: false, error: "Recipient email and message body are required." });
    }

    const dbSettings = await fetchDbSettings();
    const provider = String(dbSettings?.mail_provider || "gmail_smtp").trim();
    const fromName = String(dbSettings?.mail_from_name || "NEXORA Team").trim();
    const webhookUrl = String(dbSettings?.mail_webhook_url || "").trim();

    if (provider === "webhook" && webhookUrl) {
      const hookRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, subject: subject || "Message from NEXORA CRM", body, fromName })
      });
      if (!hookRes.ok) {
        return res.status(502).json({ ok: false, error: `Mail webhook returned HTTP ${hookRes.status}` });
      }
      return res.status(200).json({ ok: true, provider: "webhook" });
    }

    const user = String(dbSettings?.gmail_user || "").trim();
    const pass = String(dbSettings?.gmail_app_password || "").trim();

    if (!user || !pass) {
      return res.status(400).json({
        ok: false,
        error: "Gmail address or App Password is not set in DB. Add them in CRM → Connect Panel."
      });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass }
    });

    const info = await transporter.sendMail({
      from: fromName ? `"${fromName}" <${user}>` : user,
      to,
      subject: subject || "Follow-up from NEXORA CRM",
      text: body
    });

    return res.status(200).json({ ok: true, provider: "gmail_smtp", messageId: info.messageId });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Email delivery failed" });
  }
};
