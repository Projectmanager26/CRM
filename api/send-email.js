/**
 * Vercel Serverless Function: /api/send-email
 * Sends personalized emails via Gmail SMTP (App Password) OR forwards to a custom Webhook / Google Apps Script URL.
 */
const nodemailer = require("nodemailer");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const {
      to,
      subject,
      body,
      provider,
      gmailUser: bodyUser,
      gmailPass: bodyPass,
      fromName,
      webhookUrl: bodyWebhook
    } = req.body || {};

    if (!to || !body) {
      return res.status(400).json({ ok: false, error: "Recipient email and message body are required." });
    }

    // Mode 1: Webhook / Google Apps Script / n8n bridge
    const webhookUrl = (bodyWebhook || "").trim();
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

    // Mode 2: Gmail SMTP (App Password)
    const user = (bodyUser || process.env.GMAIL_USER || "").trim();
    const pass = (bodyPass || process.env.GMAIL_APP_PASSWORD || "").trim();

    if (!user || !pass) {
      return res.status(400).json({
        ok: false,
        error: "Gmail address or App Password missing. Set them in Integrations Hub or Vercel Env Vars (GMAIL_USER, GMAIL_APP_PASSWORD)."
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
